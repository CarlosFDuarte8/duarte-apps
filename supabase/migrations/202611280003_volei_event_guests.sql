begin;

alter table public.volei_events add column allow_guests boolean not null default true;

create function public.volei_assert_guests_allowed(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare allowed boolean;
begin
  select allow_guests into allowed from public.volei_events where id=p_event for update;
  if not found then raise exception 'Jogo não encontrado.'; end if;
  if not allowed then raise exception 'Este encontro não autoriza convidados.'; end if;
end $$;
revoke all on function public.volei_assert_guests_allowed(uuid) from public,anon,authenticated,service_role;

-- Protect every admission path, including older clients and direct writes.
-- Keep cancellation, profile updates and historical attendance corrections.
create function public.volei_guard_event_guests() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status not in ('confirmado','espera','reservado') then return new; end if;
  if tg_op='UPDATE' then
    if old.event_id=new.event_id and old.member_id=new.member_id and old.status=new.status then return new; end if;
    if old.status='ausente' and new.status='confirmado' and new.checked_in_at is not null
      and public.volei_has_permission('presence.manage')
      and exists(select 1 from public.volei_events where id=new.event_id and presence_closed_at is not null) then return new; end if;
  end if;
  perform public.volei_assert_guests_allowed(new.event_id);
  return new;
end $$;
revoke all on function public.volei_guard_event_guests() from public,anon,authenticated,service_role;
create trigger volei_event_guests_admission before insert or update of status,event_id,member_id
  on public.volei_guests for each row execute function public.volei_guard_event_guests();

-- Deny explicit release attempts even before departure/capacity checks.
do $$
declare signature text; definition text; marker text;
begin
  foreach signature in array array['public.volei_admin_add_guest(uuid,uuid,text)','public.volei_check_guest_release(uuid,uuid)','public.volei_admin_release_guest(uuid,uuid)'] loop
    select pg_get_functiondef(signature::regprocedure) into definition;
    marker:='if ev.presence_closed_at is not null then';
    if strpos(definition,marker)=0 then raise exception 'Guest authorization guard marker missing: %',signature; end if;
    execute replace(definition,marker,'perform public.volei_assert_guests_allowed(p_event); '||marker);
  end loop;
  select pg_get_functiondef('public.volei_respond(uuid,uuid,text,text,text)'::regprocedure) into definition;
  marker:='if p_status=''confirmado'' and m.membership_status<>''approved''';
  if strpos(definition,marker)=0 then raise exception 'Guest response guard marker missing'; end if;
  execute replace(definition,marker,'if p_status=''confirmado'' and p_guest_name is not null then perform public.volei_assert_guests_allowed(p_event); end if; '||marker);
end $$;

-- Replace the RPC signature with a defaulted argument so existing callers keep
-- working without an ambiguous PostgREST overload. No event data is removed.
drop function public.volei_create_events(date[],text,text,text,text,time,integer,boolean,uuid[]);
create function public.volei_create_events(
  p_dates date[],p_title text,p_start_time text,p_location text,p_notes text,
  p_registration_time time,p_max_teams integer,p_allow_minors boolean,p_member_ids uuid[] default '{}',p_allow_guests boolean default true
) returns jsonb language plpgsql security definer set search_path='' as $$
declare game_date date; game_id uuid; selected_member uuid; created integer:=0; skipped integer:=0; confirmed integer:=0;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Acesso restrito.'; end if;
  if p_dates is null or cardinality(p_dates) not between 1 and 31 or array_position(p_dates,null) is not null
    or p_title is null or char_length(trim(p_title)) not between 1 and 100
    or p_start_time is null or char_length(p_start_time)>20 or p_location is null or char_length(p_location)>120
    or p_notes is null or char_length(p_notes)>500 or p_registration_time is null
    or p_max_teams is null or p_max_teams not in (3,4) or p_allow_minors is null or p_allow_guests is null
    or p_member_ids is null or array_position(p_member_ids,null) is not null then raise exception 'Confira os dados dos encontros.'; end if;
  if (select count(distinct item) from unnest(p_member_ids) item)>p_max_teams*6 then
    raise exception 'A seleção de membros excede a capacidade do encontro.';
  end if;
  for game_date in select distinct item from unnest(p_dates) item order by item loop
    game_id:=null;
    insert into public.volei_events(date,title,start_time,location,notes,registration_deadline,max_teams,allow_minors,allow_guests)
      values(game_date,trim(p_title),p_start_time,p_location,p_notes,
        (game_date+p_registration_time) at time zone 'America/Sao_Paulo',p_max_teams,p_allow_minors,p_allow_guests)
      on conflict(date) do nothing returning id into game_id;
    if game_id is null then skipped:=skipped+1; continue; end if;
    for selected_member in select distinct item from unnest(p_member_ids) item order by item loop
      perform public.volei_respond(game_id,selected_member,'confirmado');
      if not exists(select 1 from public.volei_attendance a where a.event_id=game_id and a.member_id=selected_member and a.status='confirmado') then
        raise exception 'Não foi possível confirmar todos os membros selecionados. Confira os cadastros e as vagas.';
      end if;
      confirmed:=confirmed+1;
    end loop;
    created:=created+1;
  end loop;
  return jsonb_build_object('created',created,'skipped',skipped,'confirmed',confirmed);
end $$;
revoke all on function public.volei_create_events(date[],text,text,text,text,time,integer,boolean,uuid[],boolean) from public,anon,service_role;
grant execute on function public.volei_create_events(date[],text,text,text,text,time,integer,boolean,uuid[],boolean) to authenticated;

notify pgrst,'reload schema';
commit;
