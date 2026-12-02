-- Organization tools are private by default; public participation still uses
-- the device session and the existing admission/capacity guards.
create table public.volei_event_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  settings jsonb not null check (jsonb_typeof(settings)='object' and octet_length(settings::text)<12000),
  created_at timestamptz not null default now()
);
alter table public.volei_event_templates enable row level security;
create unique index volei_template_name_unique on public.volei_event_templates(lower(trim(name)));
revoke all on public.volei_event_templates from public,anon,authenticated;
grant select,insert,update,delete on public.volei_event_templates to authenticated;
create policy volei_templates_owner on public.volei_event_templates for all to authenticated
  using(public.is_volei_admin()) with check(public.is_volei_admin());

create table public.volei_event_audit (
  id bigint generated always as identity primary key,
  event_id uuid references public.volei_events(id) on delete set null,
  event_date date not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  action text not null,
  participant_name text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index volei_audit_event_date on public.volei_event_audit(event_id,created_at desc,id desc);
create index volei_audit_created on public.volei_event_audit(created_at desc,id desc);
alter table public.volei_event_audit enable row level security;
revoke all on public.volei_event_audit from public,anon,authenticated,service_role;
grant select on public.volei_event_audit to authenticated;
create policy volei_audit_owner on public.volei_event_audit for select to authenticated using(public.is_volei_admin());

create function public.volei_log_event_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare before_row jsonb; after_row jsonb; ev_id uuid; ev_date date; person text;
  actor text; operation text; detail jsonb;
begin
  if tg_op<>'INSERT' then before_row:=to_jsonb(old); end if;
  if tg_op<>'DELETE' then after_row:=to_jsonb(new); end if;
  if before_row=after_row then return null; end if;
  if tg_table_name='volei_events' then
    ev_id:=(coalesce(after_row,before_row)->>'id')::uuid;
    ev_date:=(coalesce(after_row,before_row)->>'date')::date;
    operation:='event.'||lower(tg_op);
    detail:=jsonb_build_object('before',before_row-'notes'-'directions_url','after',after_row-'notes'-'directions_url');
    if tg_op='DELETE' then ev_id:=null; end if;
  else
    ev_id:=(coalesce(after_row,before_row)->>'event_id')::uuid;
    select date into ev_date from public.volei_events where id=ev_id;
    -- Cascading event deletion is captured by the event's own audit entry.
    if ev_date is null then return null; end if;
    if tg_table_name='volei_court_sessions' then
      operation:='court.update';
      detail:=jsonb_build_object('version',after_row->'version','round',after_row->'state'->'round');
    else
      if tg_op='UPDATE' and before_row->'status'=after_row->'status'
        and before_row->'checked_in_at'=after_row->'checked_in_at' then return null; end if;
      if tg_table_name='volei_guests' then person:=coalesce(after_row,before_row)->>'name'; operation:='guest.';
      else select name into person from public.volei_members where id=(coalesce(after_row,before_row)->>'member_id')::uuid; operation:='attendance.'; end if;
      operation:=operation||case when tg_op='DELETE' then 'delete' when tg_op='UPDATE' and before_row->'status'=after_row->'status' then 'checkin' else 'status' end;
      detail:=jsonb_build_object('before',before_row->'status','after',after_row->'status','checked_in',after_row->>'checked_in_at' is not null);
    end if;
  end if;
  select m.name into actor from public.volei_staff_access s join public.volei_members m on m.id=s.member_id where s.user_id=auth.uid();
  actor:=coalesce(actor,case when auth.uid() is not null then 'Administrador' else 'Participante / sistema' end);
  insert into public.volei_event_audit(event_id,event_date,actor_id,actor_name,action,participant_name,details)
    values(ev_id,ev_date,auth.uid(),actor,operation,person,detail);
  return null;
end $$;
revoke all on function public.volei_log_event_change() from public,anon,authenticated,service_role;
create trigger volei_events_audit after insert or update or delete on public.volei_events for each row execute function public.volei_log_event_change();
create trigger volei_attendance_audit after insert or update or delete on public.volei_attendance for each row execute function public.volei_log_event_change();
create trigger volei_guests_audit after insert or update or delete on public.volei_guests for each row execute function public.volei_log_event_change();
create trigger volei_court_audit after insert or update on public.volei_court_sessions for each row execute function public.volei_log_event_change();

alter table public.volei_events add column reconfirm_requested_at timestamptz;
create table public.volei_event_responses (
  event_id uuid not null references public.volei_events(id) on delete cascade,
  member_id uuid not null references public.volei_members(id) on delete cascade,
  departure_time time,
  reconfirmed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key(event_id,member_id)
);
alter table public.volei_event_responses enable row level security;
revoke all on public.volei_event_responses from public,anon,authenticated;
grant select on public.volei_event_responses to authenticated;
grant all on public.volei_event_responses to service_role;
create policy volei_responses_owner on public.volei_event_responses for select to authenticated using(public.is_volei_admin());

create function public.volei_request_reconfirmation(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ev public.volei_events;
begin
  if not public.volei_has_permission('attendance.manage') then raise exception 'Acesso restrito.'; end if;
  select * into ev from public.volei_events where id=p_event for update;
  if not found then raise exception 'Encontro não encontrado.'; end if;
  if ev.date<>(now() at time zone 'America/Sao_Paulo')::date or ev.presence_closed_at is not null then raise exception 'Solicite a reconfirmação no dia do jogo, antes de concluir a chamada.'; end if;
  -- Idempotent: a second click never invalidates answers already collected.
  update public.volei_events set reconfirm_requested_at=coalesce(reconfirm_requested_at,now()) where id=p_event;
end $$;
revoke all on function public.volei_request_reconfirmation(uuid) from public,anon;
grant execute on function public.volei_request_reconfirmation(uuid) to authenticated;

create function public.volei_save_own_event_response(p_event uuid,p_secret_hash text,p_departure text,p_reconfirm boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare member uuid; ev public.volei_events;
begin
  select id into member from public.volei_members where device_secret_hash=p_secret_hash and is_active and not blocked and membership_status='approved';
  if member is null then raise exception 'Acesse pelo navegador do seu cadastro.'; end if;
  select * into ev from public.volei_events where id=p_event for update;
  if not found or ev.date<(now() at time zone 'America/Sao_Paulo')::date or ev.presence_closed_at is not null then raise exception 'Este encontro não aceita novas informações.'; end if;
  if not exists(select 1 from public.volei_attendance where event_id=p_event and member_id=member and status='confirmado') then raise exception 'Confirme sua vaga antes de informar sua participação.'; end if;
  if p_departure is not null and p_departure !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Informe um horário válido.'; end if;
  if p_reconfirm and (ev.reconfirm_requested_at is null or ev.date<>(now() at time zone 'America/Sao_Paulo')::date) then raise exception 'A reconfirmação ainda não foi solicitada para hoje.'; end if;
  insert into public.volei_event_responses(event_id,member_id,departure_time,reconfirmed_at)
    values(p_event,member,p_departure::time,case when p_reconfirm then now() end)
    on conflict(event_id,member_id) do update set departure_time=excluded.departure_time,
      reconfirmed_at=coalesce(excluded.reconfirmed_at,volei_event_responses.reconfirmed_at),updated_at=now();
end $$;
revoke all on function public.volei_save_own_event_response(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.volei_save_own_event_response(uuid,text,text,boolean) to service_role;

-- Re-entering a confirmation after cancelling requires a fresh reconfirmation.
create function public.volei_reset_reconfirmation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    delete from public.volei_event_responses where event_id=old.event_id and member_id=old.member_id;
    return old;
  end if;
  if old.status is distinct from new.status then
    delete from public.volei_event_responses where event_id=new.event_id and member_id=new.member_id;
  end if;
  return new;
end $$;
revoke all on function public.volei_reset_reconfirmation() from public,anon,authenticated,service_role;
create trigger volei_response_reset after update of status on public.volei_attendance for each row execute function public.volei_reset_reconfirmation();
create trigger volei_response_delete_reset after delete on public.volei_attendance for each row execute function public.volei_reset_reconfirmation();

-- Running match clocks must be paused before closing attendance (all callers).
create function public.volei_guard_running_match_close() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.presence_closed_at is null and new.presence_closed_at is not null and exists(
    select 1 from public.volei_court_sessions where event_id=new.id and state->'live'->>'startedAt' is not null
  ) then raise exception 'Pause o cronômetro da partida antes de concluir a chamada.'; end if;
  return new;
end $$;
revoke all on function public.volei_guard_running_match_close() from public,anon,authenticated,service_role;
create trigger volei_running_match_close before update of presence_closed_at on public.volei_events for each row execute function public.volei_guard_running_match_close();

create function public.volei_closure_summary(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare session public.volei_court_sessions;
begin
  if not public.volei_has_permission('presence.manage') then raise exception 'Acesso restrito.'; end if;
  if not exists(select 1 from public.volei_events where id=p_event) then raise exception 'Encontro não encontrado.'; end if;
  select * into session from public.volei_court_sessions where event_id=p_event;
  return jsonb_build_object('running',session.state->'live'->>'startedAt' is not null,'round',coalesce((session.state->>'round')::integer,0));
end $$;
revoke all on function public.volei_closure_summary(uuid) from public,anon;
grant execute on function public.volei_closure_summary(uuid) to authenticated;
notify pgrst,'reload schema';
