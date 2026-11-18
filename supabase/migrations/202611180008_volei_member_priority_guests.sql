begin;

-- Registration and agenda refreshes never award a member's place to a guest.
create or replace function public.volei_fill_slots(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ev public.volei_events; free integer; candidate record;
begin
  select * into ev from public.volei_events where id=p_event for update;
  if not found or ev.closed or ev.presence_closed_at is not null
    or ev.date < (now() at time zone 'America/Sao_Paulo')::date then return; end if;
  select ev.max_teams*6 - (select count(*) from public.volei_attendance where event_id=p_event and status in ('confirmado','reservado'))
    - (select count(*) from public.volei_guests where event_id=p_event and status='confirmado') into free;
  for candidate in select a.member_id from public.volei_attendance a join public.volei_members m on m.id=a.member_id
    where a.event_id=p_event and a.status='espera' and m.is_active and not m.blocked and m.membership_status='approved'
      and public.volei_has_minimum_age(m.birth_date,(now() at time zone 'America/Sao_Paulo')::date) and m.participation_reviewed_at is not null
      and now()>=public.volei_registration_opens(ev.date,m.birth_date,m.student_weekdays,m.student_class_time)
    order by public.volei_member_priority(m.birth_date,m.student_weekdays,m.student_class_time,ev.date),a.registered_at,a.queue_order
  loop
    exit when free<=0;
    update public.volei_attendance set status='confirmado',updated_at=now() where event_id=p_event and member_id=candidate.member_id;
    free:=free-1;
  end loop;
end $$;

-- Administrative deadline exceptions apply to members, not automatic guest admission.
create or replace function public.volei_admin_fill_slots(p_event uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ev public.volei_events; free integer; candidate record;
begin
  select * into ev from public.volei_events where id=p_event for update;
  if not found or ev.presence_closed_at is not null then return; end if;
  select ev.max_teams*6-public.volei_occupied_slots(ev.id) into free;
  for candidate in select a.member_id from public.volei_attendance a join public.volei_members m on m.id=a.member_id
    where a.event_id=p_event and a.status='espera' and m.is_active and not m.blocked and m.membership_status='approved'
      and (m.birth_date is null or public.volei_has_minimum_age(m.birth_date,(now() at time zone 'America/Sao_Paulo')::date))
    order by public.volei_member_priority(m.birth_date,m.student_weekdays,m.student_class_time,ev.date),a.registered_at,a.queue_order
  loop
    exit when free<=0;
    update public.volei_attendance set status='confirmado',updated_at=now() where event_id=p_event and member_id=candidate.member_id;
    free:=free-1;
  end loop;
end $$;

-- Used by a trigger as well as the explicit admin action: old RPCs/direct writes
-- cannot bypass the time, member queue, departure credit or physical capacity.
create function public.volei_check_guest_release(p_event uuid,p_guest uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ev public.volei_events; departed integer; admitted integer;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'A liberação do convidado deve ser feita pelo administrador.'; end if;
  select * into ev from public.volei_events where id=p_event for update;
  if not found then raise exception 'Jogo não encontrado.'; end if;
  if ev.presence_closed_at is not null then raise exception 'A presença deste jogo já foi concluída.'; end if;
  if ev.date<>(now() at time zone 'America/Sao_Paulo')::date then raise exception 'Libere convidados somente no dia do jogo.'; end if;
  if ev.guests_open_at is not null and now()<ev.guests_open_at then raise exception 'O horário de liberação dos convidados ainda não chegou.'; end if;
  if exists(select 1 from public.volei_attendance a join public.volei_members m on m.id=a.member_id
    where a.event_id=p_event and a.status='espera' and m.is_active and not m.blocked and m.membership_status='approved'
      and (m.birth_date is null or public.volei_has_minimum_age(m.birth_date,(now() at time zone 'America/Sao_Paulo')::date))) then
    raise exception 'Há membros aguardando uma vaga. Os membros têm prioridade sobre convidados.';
  end if;
  select count(distinct a.member_id) into departed
    from public.volei_court_sessions s,
      lateral jsonb_array_elements(coalesce(s.state->'arrivals','[]'::jsonb)) person,
      public.volei_attendance a
    where s.event_id=p_event and a.event_id=p_event and person->>'key'='m:'||a.member_id::text
      and person->>'departedAt' is not null and a.status='confirmado' and a.checked_in_at is not null;
  select count(*) into admitted from public.volei_guests g
    where g.event_id=p_event and g.status='confirmado' and g.id<>p_guest
      and not exists(select 1 from public.volei_court_sessions s,
        lateral jsonb_array_elements(coalesce(s.state->'arrivals','[]'::jsonb)) person
        where s.event_id=p_event and person->>'key'='g:'||g.id::text and person->>'departedAt' is not null);
  if departed<=admitted then raise exception 'O convidado só pode jogar após a saída de um membro registrada na quadra.'; end if;
  if public.volei_occupied_slots(p_event)>=ev.max_teams*6 then raise exception 'Não há vaga livre na quadra para liberar o convidado.'; end if;
end $$;
revoke all on function public.volei_check_guest_release(uuid,uuid) from public,anon,authenticated,service_role;

create function public.volei_guard_guest_release() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status<>'confirmado' then return new; end if;
  if tg_op='UPDATE' then
    if old.status='confirmado' and old.event_id=new.event_id and old.member_id=new.member_id then return new; end if;
  end if;
  perform public.volei_check_guest_release(new.event_id,new.id);
  return new;
end $$;
revoke all on function public.volei_guard_guest_release() from public,anon,authenticated,service_role;
create trigger volei_guests_release_guard before insert or update of status,event_id,member_id
  on public.volei_guests for each row execute function public.volei_guard_guest_release();

create function public.volei_admin_release_guest(p_event uuid,p_guest uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ev public.volei_events; guest public.volei_guests; sponsor public.volei_members;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Acesso restrito.'; end if;
  select * into ev from public.volei_events where id=p_event for update;
  if not found then raise exception 'Jogo não encontrado.'; end if;
  if ev.presence_closed_at is not null then raise exception 'A presença deste jogo já foi concluída.'; end if;
  select * into guest from public.volei_guests where id=p_guest and event_id=p_event for update;
  if not found or guest.status not in ('espera','confirmado') then raise exception 'Convidado não está inscrito neste jogo.'; end if;
  select * into sponsor from public.volei_members where id=guest.member_id for share;
  if not found or not sponsor.is_active or sponsor.blocked or sponsor.membership_status<>'approved'
    or exists(select 1 from public.volei_guest_blocks b where b.phone=guest.phone) then raise exception 'Convidado ou responsável indisponível.'; end if;
  if exists(select 1 from public.volei_court_sessions s,
    lateral jsonb_array_elements(coalesce(s.state->'arrivals','[]'::jsonb)) person
    where s.event_id=p_event and person->>'key'='g:'||guest.id::text and person->>'departedAt' is not null) then
    raise exception 'Este convidado já saiu. Registre o retorno na quadra quando houver vaga.';
  end if;
  if guest.status='confirmado' then return; end if;
  -- The trigger enforces release conditions under the same event lock.
  update public.volei_guests set status='confirmado' where id=guest.id;
end $$;
revoke all on function public.volei_admin_release_guest(uuid,uuid) from public,anon;
grant execute on function public.volei_admin_release_guest(uuid,uuid) to authenticated;

-- Repair only premature guest confirmations in upcoming, unfinished games whose
-- court has no arrivals. Preserve signup order, invitations and played history.
do $$
declare affected uuid;
begin
  for affected in
    with repaired as (
      update public.volei_guests g set status='espera'
      from public.volei_events e
      where e.id=g.event_id and e.date>=(now() at time zone 'America/Sao_Paulo')::date
        and e.presence_closed_at is null and g.status='confirmado' and g.checked_in_at is null
        and not exists(select 1 from public.volei_court_sessions s where s.event_id=e.id
          and jsonb_array_length(coalesce(s.state->'arrivals','[]'::jsonb))>0)
      returning g.event_id
    ) select distinct event_id from repaired
  loop
    perform public.volei_admin_fill_slots(affected);
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
