begin;

-- Existing games retain their admission rules. New games choose explicitly.
alter table public.volei_events add column allow_minors boolean not null default true;

create function public.volei_event_age_allowed(p_allow_minors boolean,p_birth date,p_date date)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(p_allow_minors,false) or (p_birth is not null and p_birth<=(p_date-interval '18 years')::date)
$$;
revoke all on function public.volei_event_age_allowed(boolean,date,date) from public,anon,authenticated,service_role;

create function public.volei_assert_event_age(p_allow_minors boolean,p_birth date,p_date date)
returns void language plpgsql set search_path='' as $$
begin
  if public.volei_event_age_allowed(p_allow_minors,p_birth,p_date) then return; end if;
  if p_birth is null then raise exception 'Informe a data de nascimento do participante. Este encontro exige 18 anos completos.'; end if;
  raise exception 'Este encontro não autoriza confirmações de menores de 18 anos.';
end $$;
revoke all on function public.volei_assert_event_age(boolean,date,date) from public,anon,authenticated,service_role;

-- Enforce the choice on direct writes, legacy RPCs and administrative additions.
-- Existing admissions and attendance corrections remain intact.
create function public.volei_guard_event_age() returns trigger
language plpgsql security definer set search_path='' as $$
declare ev public.volei_events; birth date;
begin
  if new.status not in ('confirmado','espera','reservado') then return new; end if;
  if tg_op='UPDATE' then
    if old.event_id=new.event_id and old.member_id=new.member_id
      and (old.status=new.status or old.status='confirmado') then return new; end if;
    if old.status='ausente' and new.status='confirmado' and new.checked_in_at is not null
      and public.volei_has_permission('presence.manage')
      and exists(select 1 from public.volei_events where id=new.event_id and presence_closed_at is not null) then return new; end if;
  end if;
  select * into ev from public.volei_events where id=new.event_id for update;
  if tg_table_name='volei_attendance' then
    select birth_date into birth from public.volei_members where id=new.member_id;
  else
    birth:=new.birth_date;
    -- A name-only guest may wait for identification, but cannot be released.
    if birth is null and new.status='espera' then return new; end if;
  end if;
  perform public.volei_assert_event_age(ev.allow_minors,birth,ev.date);
  return new;
end $$;
revoke all on function public.volei_guard_event_age() from public,anon,authenticated,service_role;
create trigger volei_event_age_admission before insert or update of status,event_id,member_id
  on public.volei_attendance for each row execute function public.volei_guard_event_age();
create trigger volei_event_age_guest before insert or update of status,event_id,member_id
  on public.volei_guests for each row execute function public.volei_guard_event_age();

-- Skip ineligible waiters rather than aborting another member's cancellation.
-- Preserve all permission, notice, capacity, deadline and guest-release checks.
do $$
declare definition text; signature text; marker text;
begin
  foreach signature in array array['public.volei_fill_slots(uuid)','public.volei_admin_fill_slots(uuid)','public.volei_check_guest_release(uuid,uuid)'] loop
    select pg_get_functiondef(signature::regprocedure) into definition;
    marker:='where a.event_id=p_event and a.status=''espera''';
    if strpos(definition,marker)=0 then raise exception 'Event age queue guard marker missing: %',signature; end if;
    execute replace(definition,marker,marker||' and public.volei_event_age_allowed(ev.allow_minors,m.birth_date,ev.date)');
  end loop;
  select pg_get_functiondef('public.volei_respond(uuid,uuid,text,text,text)'::regprocedure) into definition;
  marker:='if p_status=''confirmado'' and m.membership_status<>''approved''';
  if strpos(definition,marker)=0 then raise exception 'Event age response guard marker missing'; end if;
  execute replace(definition,marker,'if p_status=''confirmado'' and p_guest_name is null and not exists(select 1 from public.volei_attendance where event_id=p_event and member_id=p_member and status=''confirmado'') then perform public.volei_assert_event_age(ev.allow_minors,m.birth_date,ev.date); end if; '||marker);
end $$;

-- Create the selected days and initial member confirmations in one transaction.
-- A retry skips existing dates and never changes their participants or settings.
create function public.volei_create_events(
  p_dates date[],p_title text,p_start_time text,p_location text,p_notes text,
  p_registration_time time,p_max_teams integer,p_allow_minors boolean,p_member_ids uuid[] default '{}'
) returns jsonb language plpgsql security definer set search_path='' as $$
declare game_date date; game_id uuid; selected_member uuid; created integer:=0; skipped integer:=0; confirmed integer:=0;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Acesso restrito.'; end if;
  if p_dates is null or cardinality(p_dates) not between 1 and 31 or array_position(p_dates,null) is not null
    or p_title is null or char_length(trim(p_title)) not between 1 and 100
    or p_start_time is null or char_length(p_start_time)>20 or p_location is null or char_length(p_location)>120
    or p_notes is null or char_length(p_notes)>500 or p_registration_time is null
    or p_max_teams is null or p_max_teams not in (3,4) or p_allow_minors is null
    or p_member_ids is null or array_position(p_member_ids,null) is not null then raise exception 'Confira os dados dos encontros.'; end if;
  if (select count(distinct item) from unnest(p_member_ids) item)>p_max_teams*6 then
    raise exception 'A seleção de membros excede a capacidade do encontro.';
  end if;
  for game_date in select distinct item from unnest(p_dates) item order by item loop
    game_id:=null;
    insert into public.volei_events(date,title,start_time,location,notes,registration_deadline,max_teams,allow_minors)
      values(game_date,trim(p_title),p_start_time,p_location,p_notes,
        (game_date+p_registration_time) at time zone 'America/Sao_Paulo',p_max_teams,p_allow_minors)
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
revoke all on function public.volei_create_events(date[],text,text,text,text,time,integer,boolean,uuid[]) from public,anon,service_role;
grant execute on function public.volei_create_events(date[],text,text,text,text,time,integer,boolean,uuid[]) to authenticated;

notify pgrst,'reload schema';
commit;
