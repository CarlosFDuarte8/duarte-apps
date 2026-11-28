begin;

-- Only a trusted server can check a full name. No IDs, dates, phones or status
-- of the matching people are exposed to the public invitation form.
create function public.volei_guest_member_names(p_secret_hash text,p_name text)
returns table(name text) language plpgsql security definer set search_path='' as $$
begin
  if p_secret_hash is null or not exists(select 1 from public.volei_members m
    where m.device_secret_hash=p_secret_hash and m.is_active and not m.blocked and m.membership_status='approved') then
    raise exception 'Acesso não reconhecido.';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 100 then raise exception 'Informe o nome completo.'; end if;
  return query select distinct m.name from public.volei_members m
    where public.volei_member_name_key(m.name)=public.volei_member_name_key(p_name)
      or exists(select 1 from public.volei_guest_member_links l where l.member_id=m.id and public.volei_member_name_key(l.guest_name)=public.volei_member_name_key(p_name)) order by m.name limit 5;
end $$;
revoke all on function public.volei_guest_member_names(text,text) from public,anon,authenticated;
grant execute on function public.volei_guest_member_names(text,text) to service_role;

-- This also protects old RPCs and direct writes. Existing invitations, their
-- roll call and cancellation remain usable after a guest becomes a member.
create function public.volei_guard_member_invitation() returns trigger
language plpgsql security definer set search_path='' as $$
declare existing_name text;
begin
  if new.status not in ('espera','confirmado') then return new; end if;
  if tg_op='UPDATE' then
    if old.status in ('espera','confirmado') and new.name=old.name and new.phone is not distinct from old.phone then return new; end if;
  end if;
  select m.name into existing_name from public.volei_members m
    where public.volei_member_name_key(m.name)=public.volei_member_name_key(new.name)
      or (new.phone is not null and m.phone=new.phone)
      or exists(select 1 from public.volei_guest_member_links l where l.member_id=m.id and public.volei_member_name_key(l.guest_name)=public.volei_member_name_key(new.name))
    order by m.name limit 1;
  if found then raise exception 'Já existe um cadastro de membro: %. Essa pessoa deve confirmar presença pelo próprio acesso. Se for um homônimo, fale com a organização.',existing_name; end if;
  return new;
end $$;
revoke all on function public.volei_guard_member_invitation() from public,anon,authenticated,service_role;
create trigger volei_guest_existing_member before insert or update of name,phone,status on public.volei_guests
  for each row execute function public.volei_guard_member_invitation();

-- Identity links preserve invitations, sponsors, queue positions, court keys
-- and finalized attendance. They never grant access to a member's browser.
create table public.volei_guest_member_links (
  guest_id uuid primary key references public.volei_guests(id) on delete cascade,
  member_id uuid not null references public.volei_members(id) on delete cascade,
  guest_name text not null,
  guest_phone text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
create index volei_guest_member_links_member on public.volei_guest_member_links(member_id);
alter table public.volei_guest_member_links enable row level security;
revoke all on public.volei_guest_member_links from public,anon,authenticated;
grant select on public.volei_guest_member_links to authenticated;
grant select,insert,update,delete on public.volei_guest_member_links to service_role;
create policy guest_member_links_owner on public.volei_guest_member_links for select to authenticated using(public.is_volei_admin());

create function public.volei_link_guest_member(
  p_guest uuid,p_member uuid,p_name text,p_phone text,p_birth_date date,p_photo_path text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare source public.volei_guests; target public.volei_members; linked uuid; candidate record;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Acesso restrito ao administrador.'; end if;
  -- Lock the same event rows in the order used by invitation/block actions.
  perform 1 from public.volei_events e where exists(select 1 from public.volei_guests g
    where g.event_id=e.id and (g.id=p_guest or g.phone=(select phone from public.volei_guests where id=p_guest))) order by e.id for update;
  select * into source from public.volei_guests where id=p_guest for update;
  if not found then raise exception 'Convidado não encontrado.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(coalesce(source.phone,source.id::text),0));
  select l.member_id into linked from public.volei_guest_member_links l where l.guest_id=p_guest
    and l.guest_name=source.name and l.guest_phone is not distinct from source.phone;
  if found then
    if p_member is not null and p_member<>linked then raise exception 'Este convidado já está vinculado a outro membro.'; end if;
    return (select jsonb_build_object('memberId',id,'photoPath',photo_path) from public.volei_members where id=linked);
  end if;
  if exists(select 1 from public.volei_guest_blocks where phone=source.phone) then raise exception 'Revise o bloqueio do convidado antes de vinculá-lo a um membro.'; end if;
  if p_member is null then
    if p_name is null or char_length(trim(p_name)) not between 2 and 100 or p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Informe nome completo e celular com DDD.'; end if;
    if p_birth_date is null or p_birth_date<date '1900-01-01' or not public.volei_has_minimum_age(p_birth_date,(now() at time zone 'America/Sao_Paulo')::date) then raise exception 'Informe o nascimento: idade mínima de 14 anos completos.'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_phone,0));
    if exists(select 1 from public.volei_guest_blocks where phone=p_phone) then raise exception 'Revise o bloqueio deste telefone antes de promover o convidado.'; end if;
    if exists(select 1 from public.volei_members m where m.phone=p_phone or public.volei_member_name_key(m.name)=public.volei_member_name_key(p_name)
      or exists(select 1 from public.volei_guest_member_links l where l.member_id=m.id and public.volei_member_name_key(l.guest_name)=public.volei_member_name_key(p_name))) then
      raise exception 'Já existe um membro com este nome ou telefone. Use Mesclar com membro.';
    end if;
    insert into public.volei_members(name,phone,birth_date,membership_status,is_active,is_core,skill_level,
      photo_path,emergency_name,emergency_phone,emergency_relationship)
      values(trim(p_name),p_phone,p_birth_date,'approved',true,false,source.skill_level,
        p_photo_path,source.emergency_name,source.emergency_phone,source.emergency_relationship) returning * into target;
  else
    select * into target from public.volei_members where id=p_member for update;
    if not found then raise exception 'Membro não encontrado.'; end if;
    if target.blocked or not target.is_active or target.membership_status<>'approved' then raise exception 'Revise a aprovação, ativação ou bloqueio do membro antes de mesclar.'; end if;
    if exists(select 1 from public.volei_guests g join public.volei_events e on e.id=g.event_id
      join public.volei_attendance a on a.event_id=g.event_id and a.member_id=target.id
      where (g.id=p_guest or (source.phone is not null and g.phone=source.phone and public.volei_member_name_key(g.name)=public.volei_member_name_key(source.name)))
        and g.status in ('confirmado','espera') and a.status in ('confirmado','espera','reservado')
        and e.presence_closed_at is null and e.date>=(now() at time zone 'America/Sao_Paulo')::date) then
      raise exception 'Esta pessoa já está inscrita como membro e convidado no mesmo jogo. Remova a inscrição duplicada antes de mesclar.';
    end if;
    if exists(select 1 from public.volei_members where id<>target.id and phone=source.phone) then raise exception 'O telefone do convidado pertence a outro cadastro. Confira antes de mesclar.'; end if;
    update public.volei_members set phone=coalesce(phone,source.phone),birth_date=coalesce(birth_date,source.birth_date),
      skill_level=coalesce(skill_level,source.skill_level),photo_path=coalesce(photo_path,p_photo_path),
      emergency_name=case when emergency_name='' and emergency_phone='' and emergency_relationship='' then source.emergency_name else emergency_name end,
      emergency_phone=case when emergency_name='' and emergency_phone='' and emergency_relationship='' then source.emergency_phone else emergency_phone end,
      emergency_relationship=case when emergency_name='' and emergency_phone='' and emergency_relationship='' then source.emergency_relationship else emergency_relationship end
      where id=target.id returning * into target;
  end if;
  -- Same phone AND name identify repeated invitations. Names alone never merge
  -- two people automatically; a phone shared by a family is not enough either.
  for candidate in select g.* from public.volei_guests g where g.id=p_guest or (source.phone is not null and g.phone=source.phone
    and public.volei_member_name_key(g.name)=public.volei_member_name_key(source.name)) order by g.id for update
  loop
    if exists(select 1 from public.volei_guest_member_links l where l.guest_id=candidate.id and l.guest_name=candidate.name
      and l.guest_phone is not distinct from candidate.phone and l.member_id<>target.id) then raise exception 'Um dos convites já está vinculado a outro membro.'; end if;
    insert into public.volei_guest_member_links(guest_id,member_id,guest_name,guest_phone,created_by)
      values(candidate.id,target.id,candidate.name,candidate.phone,auth.uid())
      on conflict(guest_id) do update set member_id=excluded.member_id,guest_name=excluded.guest_name,guest_phone=excluded.guest_phone,created_at=now(),created_by=auth.uid();
  end loop;
  return jsonb_build_object('memberId',target.id,'photoPath',target.photo_path);
end $$;
revoke all on function public.volei_link_guest_member(uuid,uuid,text,text,date,text) from public,anon,service_role;
grant execute on function public.volei_link_guest_member(uuid,uuid,text,text,date,text) to authenticated;

-- A conversion does not silently move a guest through the member queue. The
-- organization resolves an existing invitation before a new member signup in
-- that same game; the same person can never occupy both kinds of places.
create function public.volei_guard_linked_guest_signup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status not in ('confirmado','espera','reservado') then return new; end if;
  if tg_op='UPDATE' then
    if old.status in ('confirmado','espera','reservado') and old.member_id=new.member_id and old.event_id=new.event_id then return new; end if;
  end if;
  if exists(select 1 from public.volei_guest_member_links l join public.volei_guests g on g.id=l.guest_id
    join public.volei_events e on e.id=g.event_id
    where l.member_id=new.member_id and g.event_id=new.event_id and g.name=l.guest_name and g.phone is not distinct from l.guest_phone
      and g.status in ('confirmado','espera') and e.presence_closed_at is null and e.date>=(now() at time zone 'America/Sao_Paulo')::date) then
    raise exception 'Você já está inscrito como convidado neste jogo. Peça à organização para ajustar o convite antes de confirmar como membro.';
  end if;
  return new;
end $$;
revoke all on function public.volei_guard_linked_guest_signup() from public,anon,authenticated,service_role;
create trigger volei_attendance_linked_guest before insert or update of status,member_id,event_id on public.volei_attendance
  for each row execute function public.volei_guard_linked_guest_signup();

notify pgrst,'reload schema';
commit;
