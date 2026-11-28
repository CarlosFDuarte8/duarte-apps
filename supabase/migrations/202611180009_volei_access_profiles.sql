begin;

create table public.volei_access_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(trim(name)) between 2 and 60),
  permissions text[] not null default '{}'
    check(cardinality(permissions)>0 and permissions <@ array['attendance.manage','presence.manage','court.manage','guests.manage','gate.print','members.review','members.status']::text[]),
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index volei_access_profiles_name_key on public.volei_access_profiles(lower(trim(name)));
create table public.volei_staff_access (
  member_id uuid primary key references public.volei_members(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  profile_id uuid not null references public.volei_access_profiles(id),
  active boolean not null default true,
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.volei_access_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  target_id uuid not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.volei_access_profiles enable row level security;
alter table public.volei_staff_access enable row level security;
alter table public.volei_access_audit enable row level security;
revoke all on public.volei_access_profiles,public.volei_staff_access,public.volei_access_audit from public,anon,authenticated;
grant select on public.volei_access_profiles,public.volei_staff_access,public.volei_access_audit to authenticated;
create policy volei_profiles_owner on public.volei_access_profiles for select to authenticated using(public.is_volei_admin());
create policy volei_staff_owner on public.volei_staff_access for select to authenticated using(public.is_volei_admin());
create policy volei_access_audit_owner on public.volei_access_audit for select to authenticated using(public.is_volei_admin());

create function public.volei_has_permission(p_permission text) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(public.is_volei_admin(),false) or exists(
    select 1 from public.volei_staff_access a
    join public.volei_access_profiles p on p.id=a.profile_id
    join public.volei_members m on m.id=a.member_id
    where a.user_id=auth.uid() and a.active and p.active and m.is_active and not m.blocked
      and m.membership_status='approved' and (p_permission='portal' or p_permission=any(p.permissions))
  )
$$;
revoke all on function public.volei_has_permission(text) from public,anon;
grant execute on function public.volei_has_permission(text) to authenticated,service_role;

create function public.volei_access_context() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare context jsonb;
begin
  if coalesce(public.is_volei_admin(),false) then return jsonb_build_object('owner',true,'permissions','[]'::jsonb); end if;
  select jsonb_build_object('owner',false,'permissions',to_jsonb(p.permissions),'name',m.name,'profileName',p.name)
    into context from public.volei_staff_access a join public.volei_access_profiles p on p.id=a.profile_id
    join public.volei_members m on m.id=a.member_id
    where a.user_id=auth.uid() and a.active and p.active and m.is_active and not m.blocked and m.membership_status='approved';
  return context;
end $$;
revoke all on function public.volei_access_context() from public,anon;
grant execute on function public.volei_access_context() to authenticated;

create function public.volei_save_access_profile(p_id uuid,p_name text,p_permissions text[],p_active boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode gerenciar acessos.'; end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 60 or p_active is null
    or p_permissions is null or cardinality(p_permissions)=0
    or not(p_permissions <@ array['attendance.manage','presence.manage','court.manage','guests.manage','gate.print','members.review','members.status']::text[]) then
    raise exception 'Confira o nome e as permissões do perfil.';
  end if;
  p_permissions:=array(select distinct permission from unnest(p_permissions) permission order by permission);
  if p_id is null then
    insert into public.volei_access_profiles(name,permissions,active,created_by) values(trim(p_name),p_permissions,p_active,auth.uid()) returning id into saved;
  else
    update public.volei_access_profiles set name=trim(p_name),permissions=p_permissions,active=p_active,updated_at=now() where id=p_id returning id into saved;
    if not found then raise exception 'Perfil não encontrado.'; end if;
  end if;
  insert into public.volei_access_audit(actor_id,action,target_id,details)
    values(auth.uid(),'profile.saved',saved,jsonb_build_object('permissions',p_permissions,'active',p_active));
  return saved;
end $$;
revoke all on function public.volei_save_access_profile(uuid,text,text[],boolean) from public,anon;
grant execute on function public.volei_save_access_profile(uuid,text,text[],boolean) to authenticated;

-- Checks before provisioning an Auth account, and again when granting access.
create function public.volei_check_staff_assignment(p_member uuid,p_profile uuid,p_email text) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare account uuid;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode gerenciar acessos.'; end if;
  if not exists(select 1 from public.volei_members where id=p_member and is_active and not blocked and membership_status='approved') then
    raise exception 'Escolha um membro aprovado, ativo e liberado.';
  end if;
  if not exists(select 1 from public.volei_access_profiles where id=p_profile and active) then raise exception 'Escolha um perfil ativo.'; end if;
  if p_email is null or char_length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'Informe um e-mail válido para o acesso.'; end if;
  select id into account from auth.users where lower(email)=lower(trim(p_email));
  if account is not null then
    if exists(select 1 from public.volei_admins where user_id=account)
      or exists(select 1 from public.users where id=account and role='admin') then
      raise exception 'Esta conta já é administrativa. Use a conta pessoal do membro auxiliar.';
    end if;
    if exists(select 1 from public.volei_staff_access where user_id=account and member_id<>p_member) then raise exception 'Este e-mail já está vinculado a outro membro.'; end if;
  end if;
  return account;
end $$;
revoke all on function public.volei_check_staff_assignment(uuid,uuid,text) from public,anon;
grant execute on function public.volei_check_staff_assignment(uuid,uuid,text) to authenticated;

create function public.volei_save_staff_access(p_member uuid,p_profile uuid,p_email text) returns uuid
language plpgsql security definer set search_path='' as $$
declare account uuid;
begin
  account:=public.volei_check_staff_assignment(p_member,p_profile,p_email);
  if account is null then raise exception 'Crie a conta de acesso antes de vincular o membro.'; end if;
  insert into public.volei_staff_access(member_id,user_id,profile_id,granted_by)
    values(p_member,account,p_profile,auth.uid())
    on conflict(member_id) do update set user_id=excluded.user_id,profile_id=excluded.profile_id,active=true,granted_by=auth.uid(),updated_at=now();
  insert into public.volei_access_audit(actor_id,action,target_id,details)
    values(auth.uid(),'access.granted',p_member,jsonb_build_object('profile_id',p_profile,'user_id',account));
  return account;
end $$;
revoke all on function public.volei_save_staff_access(uuid,uuid,text) from public,anon;
grant execute on function public.volei_save_staff_access(uuid,uuid,text) to authenticated;

create function public.volei_revoke_staff_access(p_member uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode gerenciar acessos.'; end if;
  update public.volei_staff_access set active=false,updated_at=now() where member_id=p_member;
  if not found then raise exception 'Acesso não encontrado.'; end if;
  insert into public.volei_access_audit(actor_id,action,target_id) values(auth.uid(),'access.revoked',p_member);
end $$;
revoke all on function public.volei_revoke_staff_access(uuid) from public,anon;
grant execute on function public.volei_revoke_staff_access(uuid) to authenticated;

create function public.volei_list_staff_access() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Acesso restrito.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('member_id',a.member_id,'user_id',a.user_id,'profile_id',a.profile_id,'active',a.active,'email',u.email,'name',m.name,'profileName',p.name) order by m.name)
    from public.volei_staff_access a join auth.users u on u.id=a.user_id join public.volei_members m on m.id=a.member_id join public.volei_access_profiles p on p.id=a.profile_id),'[]'::jsonb);
end $$;
revoke all on function public.volei_list_staff_access() from public,anon;
grant execute on function public.volei_list_staff_access() to authenticated;

-- Explicit allowlist: never broaden is_volei_admin(), table RLS or other RPCs.
do $$
declare item record; definition text;
begin
  for item in select * from (values
    ('public.volei_respond(uuid,uuid,text,text,text)','(case when p_guest_name is null then public.volei_has_permission(''attendance.manage'') else public.volei_has_permission(''guests.manage'') end)'),
    ('public.volei_admin_add_guest(uuid,uuid,text)','public.volei_has_permission(''guests.manage'')'),
    ('public.volei_admin_release_guest(uuid,uuid)','public.volei_has_permission(''guests.manage'')'),
    ('public.volei_check_guest_release(uuid,uuid)','public.volei_has_permission(''guests.manage'')'),
    ('public.volei_save_court(uuid,integer,jsonb,text)','public.volei_has_permission(''court.manage'')'),
    ('public.volei_record_presence(uuid,uuid,boolean,boolean)','public.volei_has_permission(''presence.manage'')'),
    ('public.volei_close_presence(uuid)','public.volei_has_permission(''presence.manage'')'),
    ('public.volei_guard_final_presence()','public.volei_has_permission(''presence.manage'')'),
    ('public.volei_guard_arrived_cancel()','(public.volei_has_permission(''presence.manage'') or public.volei_has_permission(''court.manage''))'),
    ('public.volei_admin_cancel_registration(uuid,uuid,uuid)','(case when p_guest is null then public.volei_has_permission(''attendance.manage'') else public.volei_has_permission(''guests.manage'') end)')
  ) as operations(signature,permission_check)
  loop
    select pg_get_functiondef(item.signature::regprocedure) into definition;
    if strpos(definition,'public.is_volei_admin()')=0 then raise exception 'Authorization guard missing: %',item.signature; end if;
    definition:=replace(definition,'public.is_volei_admin()',item.permission_check);
    if item.signature='public.volei_respond(uuid,uuid,text,text,text)' then
      if strpos(definition,'if not is_admin and p_status=''ausente''')=0 then raise exception 'Attendance status guard missing'; end if;
      definition:=replace(definition,'if not is_admin and p_status=''ausente''','if not coalesce(public.is_volei_admin(),false) and p_status=''ausente''');
    end if;
    execute definition;
  end loop;
end $$;

-- Limited member actions cannot edit personal data, classes, points or privileges.
-- Correcting a finalized guest's attendance is not a new admission to the court.
create or replace function public.volei_guard_guest_release() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status<>'confirmado' then return new; end if;
  if tg_op='UPDATE' then
    if old.status='confirmado' and old.event_id=new.event_id and old.member_id=new.member_id then return new; end if;
    if old.status='ausente' and old.event_id=new.event_id and old.member_id=new.member_id
      and new.checked_in_at is not null and public.volei_has_permission('presence.manage')
      and exists(select 1 from public.volei_events where id=new.event_id and presence_closed_at is not null) then return new; end if;
  end if;
  perform public.volei_check_guest_release(new.event_id,new.id);
  return new;
end $$;

create function public.volei_manage_member_status(p_member uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_action in ('approve','reject') then
    if not public.volei_has_permission('members.review') then raise exception 'Você não tem permissão para aprovar membros.'; end if;
    update public.volei_members set membership_status=case when p_action='approve' then 'approved' else 'rejected' end,is_active=p_action='approve'
      where id=p_member and membership_status in ('pending','rejected');
  elsif p_action in ('activate','deactivate') then
    if not public.volei_has_permission('members.status') then raise exception 'Você não tem permissão para ativar ou inativar membros.'; end if;
    update public.volei_members set is_active=p_action='activate' where id=p_member and membership_status='approved';
  else raise exception 'Ação de membro inválida.';
  end if;
  if not found then raise exception 'O cadastro mudou ou não aceita esta ação. Atualize a lista.'; end if;
  insert into public.volei_access_audit(actor_id,action,target_id) values(auth.uid(),'member.'||p_action,p_member);
end $$;
revoke all on function public.volei_manage_member_status(uuid,text) from public,anon;
grant execute on function public.volei_manage_member_status(uuid,text) to authenticated;

-- Read-only DTOs. Delegates never receive phones, births, credentials or emergency contacts.
create function public.volei_management_members() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.volei_has_permission('portal') then raise exception 'Acesso restrito.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'token','','points',m.points,'is_active',m.is_active,'blocked',m.blocked,'blocked_reason','','membership_status',m.membership_status,
    'skill_level',case when public.volei_has_permission('court.manage') then m.skill_level else null end) order by m.name)
    from public.volei_members m
    where m.membership_status='approved' or public.volei_has_permission('members.review') or public.volei_has_permission('members.status')),'[]'::jsonb);
end $$;
revoke all on function public.volei_management_members() from public,anon;
grant execute on function public.volei_management_members() to authenticated;

create function public.volei_management_events(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not (public.volei_has_permission('attendance.manage') or public.volei_has_permission('presence.manage')
    or public.volei_has_permission('court.manage') or public.volei_has_permission('guests.manage') or public.volei_has_permission('gate.print')) then raise exception 'Acesso restrito.'; end if;
  if p_from is null or p_to is null or p_to<p_from or p_to-p_from>366 then raise exception 'Período inválido.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('event',to_jsonb(e),'confirmed',
    (select count(*) from public.volei_attendance where event_id=e.id and status='confirmado')+(select count(*) from public.volei_guests where event_id=e.id and status='confirmado'),
    'waiting',(select count(*) from public.volei_attendance where event_id=e.id and status='espera'),
    'guestsWaiting',(select count(*) from public.volei_guests where event_id=e.id and status='espera'),'reserved',0) order by e.date)
    from public.volei_events e where e.date between p_from and p_to),'[]'::jsonb);
end $$;
revoke all on function public.volei_management_events(date,date) from public,anon;
grant execute on function public.volei_management_events(date,date) to authenticated;

create function public.volei_management_event(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare ev public.volei_events; can_court boolean;
begin
  if not (public.volei_has_permission('attendance.manage') or public.volei_has_permission('presence.manage')
    or public.volei_has_permission('court.manage') or public.volei_has_permission('guests.manage') or public.volei_has_permission('gate.print')) then raise exception 'Acesso restrito.'; end if;
  select * into ev from public.volei_events where id=p_event;
  if not found then return null; end if;
  can_court:=public.volei_has_permission('court.manage') or public.volei_has_permission('presence.manage');
  return jsonb_build_object('event',to_jsonb(ev),
    'attendance',coalesce((select jsonb_agg(jsonb_build_object('member_id',a.member_id,'status',a.status,'checked_in_at',a.checked_in_at,'registered_at',a.registered_at,'confirmed_at',a.confirmed_at)) from public.volei_attendance a where a.event_id=p_event),'[]'::jsonb),
    'guests',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'member_id',g.member_id,'name',g.name,'status',g.status,'checked_in_at',g.checked_in_at,'registered_at',g.registered_at,'confirmed_at',g.confirmed_at,
      'blocked',exists(select 1 from public.volei_guest_blocks b where b.phone=g.phone),
      'skill_level',case when public.volei_has_permission('court.manage') then g.skill_level else null end)) from public.volei_guests g where g.event_id=p_event),'[]'::jsonb),
    'court',case when can_court then (select jsonb_build_object('version',version,'state',state) from public.volei_court_sessions where event_id=p_event) else null end);
end $$;
revoke all on function public.volei_management_event(uuid) from public,anon;
grant execute on function public.volei_management_event(uuid) to authenticated;

insert into public.volei_access_profiles(name,permissions) values
  ('Gestão da quadra',array['attendance.manage','presence.manage','court.manage','guests.manage','gate.print']),
  ('Portaria',array['gate.print']),
  ('Aprovação de membros',array['members.review','members.status']);

notify pgrst, 'reload schema';
commit;
