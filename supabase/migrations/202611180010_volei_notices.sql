begin;

create table public.volei_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check(char_length(trim(title)) between 3 and 120),
  body text not null check(char_length(trim(body)) between 3 and 4000),
  audience text not null check(audience in ('all','minors')),
  mode text not null check(mode in ('inform','acknowledge','clearance')),
  status text not null check(status in ('draft','published','archived')),
  starts_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  ends_on date,
  document_url text check(document_url is null or (char_length(document_url)<=2000 and document_url ~ '^https://[^[:space:]]+$')),
  print_at_game boolean not null default false,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  check(ends_on is null or ends_on>=starts_on),
  check(mode<>'clearance' or audience='minors')
);
create table public.volei_notice_versions (
  notice_id uuid references public.volei_notices(id),
  revision integer not null,
  content jsonb not null,
  created_at timestamptz not null default now(),
  primary key(notice_id,revision)
);
create table public.volei_notice_acknowledgments (
  member_id uuid references public.volei_members(id) on delete cascade,
  notice_id uuid not null,
  revision integer not null,
  acknowledged_at timestamptz not null default now(),
  primary key(member_id,notice_id,revision),
  foreign key(notice_id,revision) references public.volei_notice_versions(notice_id,revision)
);
create table public.volei_guardian_reviews (
  member_id uuid primary key references public.volei_members(id) on delete cascade,
  guardian_presented boolean not null default false,
  declaration_received boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
create table public.volei_guardian_review_log (
  id bigint generated always as identity primary key,
  member_id uuid references public.volei_members(id) on delete cascade,
  guardian_presented boolean not null,
  declaration_received boolean not null,
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.volei_notices enable row level security;
alter table public.volei_notice_versions enable row level security;
alter table public.volei_notice_acknowledgments enable row level security;
alter table public.volei_guardian_reviews enable row level security;
alter table public.volei_guardian_review_log enable row level security;
revoke all on public.volei_notices,public.volei_notice_versions,public.volei_notice_acknowledgments,public.volei_guardian_reviews,public.volei_guardian_review_log from public,anon,authenticated;
grant select on public.volei_notices,public.volei_notice_versions,public.volei_notice_acknowledgments,public.volei_guardian_reviews,public.volei_guardian_review_log to authenticated;
create policy notice_owner on public.volei_notices for select to authenticated using(public.is_volei_admin());
create policy notice_version_owner on public.volei_notice_versions for select to authenticated using(public.is_volei_admin());
create policy notice_ack_owner on public.volei_notice_acknowledgments for select to authenticated using(public.is_volei_admin());
create policy guardian_owner on public.volei_guardian_reviews for select to authenticated using(public.is_volei_admin());
create policy guardian_log_owner on public.volei_guardian_review_log for select to authenticated using(public.is_volei_admin());

create function public.volei_public_notices() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'audience',audience,'mode',mode,'revision',revision,
    'document_url',document_url,'print_at_game',print_at_game) order by updated_at desc,id),'[]'::jsonb)
  from public.volei_notices where status='published' and starts_on<=(now() at time zone 'America/Sao_Paulo')::date
    and (ends_on is null or ends_on>=(now() at time zone 'America/Sao_Paulo')::date)
$$;
revoke all on function public.volei_public_notices() from public;
grant execute on function public.volei_public_notices() to anon,authenticated,service_role;

create function public.volei_save_notice(p_notice jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved public.volei_notices; selected_id uuid;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode publicar avisos.'; end if;
  selected_id:=nullif(p_notice->>'id','')::uuid;
  if selected_id is null then
    insert into public.volei_notices(title,body,audience,mode,status,starts_on,ends_on,document_url,print_at_game,updated_by)
      values(trim(p_notice->>'title'),trim(p_notice->>'body'),p_notice->>'audience',p_notice->>'mode',p_notice->>'status',
        (p_notice->>'starts_on')::date,nullif(p_notice->>'ends_on','')::date,nullif(p_notice->>'document_url',''),(p_notice->>'print_at_game')::boolean,auth.uid()) returning * into saved;
  else
    update public.volei_notices set title=trim(p_notice->>'title'),body=trim(p_notice->>'body'),audience=p_notice->>'audience',mode=p_notice->>'mode',status=p_notice->>'status',
      starts_on=(p_notice->>'starts_on')::date,ends_on=nullif(p_notice->>'ends_on','')::date,document_url=nullif(p_notice->>'document_url',''),print_at_game=(p_notice->>'print_at_game')::boolean,
      revision=revision+1,updated_at=now(),updated_by=auth.uid()
      where id=selected_id and revision=(p_notice->>'revision')::integer returning * into saved;
    if not found then raise exception 'Este aviso mudou em outro acesso. Atualize a página antes de salvar.'; end if;
  end if;
  insert into public.volei_notice_versions(notice_id,revision,content) values(saved.id,saved.revision,to_jsonb(saved));
  return saved.id;
end $$;
revoke all on function public.volei_save_notice(jsonb) from public,anon;
grant execute on function public.volei_save_notice(jsonb) to authenticated;

-- This is an organizational setting, not an automatic legal rule.
with seeded as (
  insert into public.volei_notices(title,body,audience,mode,status,print_at_game)
  values('Orientação aos participantes menores de 18 anos',
    'Ao chegar ao jogo, procure a organização para receber as orientações sobre a apresentação de um responsável e a declaração. As instruções serão atualizadas após a conversa com a direção.',
    'minors','inform','published',true) returning *
) insert into public.volei_notice_versions(notice_id,revision,content) select id,revision,to_jsonb(seeded) from seeded;

create function public.volei_notice_issue(p_member uuid,p_on_date date) returns text
language plpgsql stable security definer set search_path='' as $$
declare birth date; item jsonb; reviewed boolean;
begin
  select birth_date into birth from public.volei_members where id=p_member;
  select coalesce(guardian_presented and declaration_received,false) into reviewed from public.volei_guardian_reviews where member_id=p_member;
  for item in select value from jsonb_array_elements(public.volei_public_notices()) loop
    if item->>'audience'='minors' and birth is null and item->>'mode'<>'inform' then return 'Confira sua data de nascimento no cadastro para consultar as orientações antes de novas inscrições.'; end if;
    if item->>'audience'='minors' and (birth is null or birth<=(p_on_date-interval '18 years')::date) then continue; end if;
    if item->>'mode'='inform' then continue; end if;
    if item->>'mode'='clearance' and not coalesce(reviewed,false) then return 'Procure a organização: a apresentação do responsável e a declaração ainda precisam ser conferidas antes de novas inscrições.'; end if;
    if not exists(select 1 from public.volei_notice_acknowledgments where member_id=p_member and notice_id=(item->>'id')::uuid and revision=(item->>'revision')::integer) then
      return 'Leia os avisos e confirme sua ciência antes de se inscrever neste encontro.';
    end if;
  end loop;
  return null;
end $$;
revoke all on function public.volei_notice_issue(uuid,date) from public,anon,authenticated,service_role;
create function public.volei_notices_allow(p_member uuid,p_on_date date) returns boolean
language sql stable security definer set search_path='' as $$ select public.volei_notice_issue(p_member,p_on_date) is null $$;
revoke all on function public.volei_notices_allow(uuid,date) from public,anon,authenticated,service_role;
create function public.volei_assert_notices(p_member uuid,p_on_date date) returns void
language plpgsql stable security definer set search_path='' as $$
declare issue text;
begin
  issue:=public.volei_notice_issue(p_member,p_on_date);
  if issue is not null then raise exception '%',issue; end if;
end $$;
revoke all on function public.volei_assert_notices(uuid,date) from public,anon,authenticated,service_role;

create function public.volei_notice_context(p_member uuid,p_on_date date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare birth date; notices jsonb;
begin
  select birth_date into birth from public.volei_members where id=p_member;
  if not found then raise exception 'Cadastro não encontrado.'; end if;
  select coalesce(jsonb_agg(item||jsonb_build_object('acknowledged',exists(select 1 from public.volei_notice_acknowledgments where member_id=p_member and notice_id=(item->>'id')::uuid and revision=(item->>'revision')::integer))),'[]'::jsonb)
    into notices from jsonb_array_elements(public.volei_public_notices()) item
    where item->>'audience'='all' or (birth is not null and birth>(p_on_date-interval '18 years')::date);
  return jsonb_build_object('notices',notices,'issue',public.volei_notice_issue(p_member,p_on_date));
end $$;
revoke all on function public.volei_notice_context(uuid,date) from public,anon,authenticated;
grant execute on function public.volei_notice_context(uuid,date) to service_role;

create function public.volei_acknowledge_notice(p_notice uuid,p_revision integer,p_secret_hash text default null,p_token text default null) returns void
language plpgsql security definer set search_path='' as $$
declare person uuid;
begin
  if p_secret_hash ~ '^[a-f0-9]{64}$' then select id into person from public.volei_members where device_secret_hash=p_secret_hash;
  elsif p_token ~ '^[a-f0-9]{64}$' then select id into person from public.volei_members where token=p_token and phone is null;
  end if;
  if person is null then raise exception 'Abra seu acesso original para confirmar a leitura.'; end if;
  perform 1 from public.volei_notices where id=p_notice and revision=p_revision and status='published'
    and starts_on<=(now() at time zone 'America/Sao_Paulo')::date and (ends_on is null or ends_on>=(now() at time zone 'America/Sao_Paulo')::date) for share;
  if not found then raise exception 'O aviso foi atualizado ou encerrado. Atualize a página e leia a versão atual.'; end if;
  insert into public.volei_notice_acknowledgments(member_id,notice_id,revision) values(person,p_notice,p_revision) on conflict do nothing;
end $$;
revoke all on function public.volei_acknowledge_notice(uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.volei_acknowledge_notice(uuid,integer,text,text) to service_role;

create function public.volei_save_guardian_review(p_member uuid,p_guardian boolean,p_declaration boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode conferir os documentos.'; end if;
  perform 1 from public.volei_members where id=p_member and birth_date is not null and birth_date>((now() at time zone 'America/Sao_Paulo')::date-interval '18 years')::date for update;
  if not found or p_guardian is null or p_declaration is null then raise exception 'Confira o cadastro e o nascimento deste membro.'; end if;
  insert into public.volei_guardian_reviews(member_id,guardian_presented,declaration_received,updated_by) values(p_member,p_guardian,p_declaration,auth.uid())
    on conflict(member_id) do update set guardian_presented=p_guardian,declaration_received=p_declaration,updated_at=now(),updated_by=auth.uid();
  insert into public.volei_guardian_review_log(member_id,guardian_presented,declaration_received,actor_id) values(p_member,p_guardian,p_declaration,auth.uid());
end $$;
revoke all on function public.volei_save_guardian_review(uuid,boolean,boolean) from public,anon;
grant execute on function public.volei_save_guardian_review(uuid,boolean,boolean) to authenticated;

create function public.volei_reset_guardian_review() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.birth_date is distinct from new.birth_date then
    delete from public.volei_guardian_reviews where member_id=new.id;
  end if;
  return new;
end $$;
revoke all on function public.volei_reset_guardian_review() from public,anon,authenticated,service_role;
create trigger volei_reset_guardian_review after update of birth_date on public.volei_members for each row execute function public.volei_reset_guardian_review();

-- Enforce all entry points, preserving existing confirmations and historical roll calls.
create function public.volei_guard_notice_admission() returns trigger language plpgsql security definer set search_path='' as $$
declare ev public.volei_events;
begin
  if new.status<>'confirmado' then return new; end if;
  if tg_op='UPDATE' then
    if old.status='confirmado' and old.event_id=new.event_id and old.member_id=new.member_id then return new; end if;
  end if;
  select * into ev from public.volei_events where id=new.event_id;
  if ev.presence_closed_at is null and ev.date>=(now() at time zone 'America/Sao_Paulo')::date then perform public.volei_assert_notices(new.member_id,ev.date); end if;
  return new;
end $$;
revoke all on function public.volei_guard_notice_admission() from public,anon,authenticated,service_role;
create trigger volei_notice_admission before insert or update of status on public.volei_attendance for each row execute function public.volei_guard_notice_admission();

do $$
declare definition text; signature text; marker text;
begin
  select pg_get_functiondef('public.volei_respond(uuid,uuid,text,text,text)'::regprocedure) into definition;
  marker:='perform public.volei_sync_reservations(p_event);';
  if strpos(definition,marker)=0 then raise exception 'Registration guard marker missing'; end if;
  definition:=replace(definition,marker,'if p_status=''confirmado'' and p_guest_name is null and not exists(select 1 from public.volei_attendance where event_id=p_event and member_id=p_member and status=''confirmado'') then perform public.volei_assert_notices(p_member,ev.date); end if; '||marker);
  execute definition;
  foreach signature in array array['public.volei_fill_slots(uuid)','public.volei_admin_fill_slots(uuid)'] loop
    select pg_get_functiondef(signature::regprocedure) into definition;
    marker:='where a.event_id=p_event and a.status=''espera''';
    if strpos(definition,marker)=0 then raise exception 'Queue guard marker missing: %',signature; end if;
    execute replace(definition,marker,marker||' and public.volei_notices_allow(a.member_id,ev.date)');
  end loop;
end $$;

notify pgrst,'reload schema';
commit;
