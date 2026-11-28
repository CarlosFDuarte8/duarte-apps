begin;

alter table public.volei_notices add column body_document jsonb;
alter table public.volei_notices drop constraint volei_notices_audience_check;
alter table public.volei_notices add constraint volei_notices_audience_check check(audience in ('all','minors','members','guests','selected'));
alter table public.volei_notices add constraint notice_private_no_print check(audience in ('all','minors') or not print_at_game);
alter table public.volei_notices add constraint notice_guest_inform check(audience<>'guests' or mode='inform');
alter table public.volei_notices add constraint notice_document_size check(body_document is null or (jsonb_typeof(body_document)='object' and octet_length(body_document::text)<=50000));

create table public.volei_notice_recipients (
  notice_id uuid not null references public.volei_notices(id) on delete cascade,
  member_id uuid references public.volei_members(id) on delete cascade,
  guest_id uuid references public.volei_guests(id) on delete cascade,
  check(num_nonnulls(member_id,guest_id)=1)
);
create unique index notice_member_recipient on public.volei_notice_recipients(notice_id,member_id) where member_id is not null;
create unique index notice_guest_recipient on public.volei_notice_recipients(notice_id,guest_id) where guest_id is not null;
create index notice_recipient_member on public.volei_notice_recipients(member_id,notice_id);
create index notice_recipient_guest on public.volei_notice_recipients(guest_id,notice_id);
alter table public.volei_notice_recipients enable row level security;
revoke all on public.volei_notice_recipients from public,anon,authenticated;
grant select on public.volei_notice_recipients to authenticated;
create policy notice_recipient_owner on public.volei_notice_recipients for select to authenticated using(public.is_volei_admin());

-- Authoring and display use a restricted document tree, never arbitrary HTML.
create function public.volei_notice_plain(p_node jsonb,p_depth integer default 0) returns text
language plpgsql immutable set search_path='' as $$
declare kind text:=p_node->>'type'; child jsonb; mark jsonb; result text:=''; part text; total integer:=0;
begin
  if p_depth>10 or jsonb_typeof(p_node)<>'object' or kind is null or kind not in ('doc','paragraph','heading','text','hardBreak','bulletList','orderedList','listItem','blockquote') then raise exception 'Formato de texto inválido.'; end if;
  if kind='text' then
    if jsonb_typeof(p_node->'text')<>'string' or char_length(p_node->>'text')>4000 then raise exception 'Texto inválido.'; end if;
    if p_node ? 'marks' then
      if jsonb_typeof(p_node->'marks')<>'array' or jsonb_array_length(p_node->'marks')>4 then raise exception 'Formatação inválida.'; end if;
      for mark in select value from jsonb_array_elements(p_node->'marks') loop
        if coalesce(mark->>'type','') not in ('bold','italic','underline','link') then raise exception 'Formatação inválida.'; end if;
        if mark->>'type'='link' and (coalesce(mark#>>'{attrs,href}','') !~ '^(https://[^/@[:space:]]+|/volei([/?#]|$))' or mark#>>'{attrs,href}' ~ '[[:space:]\\]' or char_length(mark#>>'{attrs,href}')>2000) then raise exception 'Use links HTTPS ou da área de vôlei.'; end if;
      end loop;
    end if;
    return p_node->>'text';
  end if;
  if kind='hardBreak' then return E'\n'; end if;
  if kind='heading' and coalesce(p_node#>>'{attrs,level}','') not in ('2','3') then raise exception 'Título inválido.'; end if;
  if p_node ? 'content' and jsonb_typeof(p_node->'content')<>'array' then raise exception 'Conteúdo inválido.'; end if;
  for child in select value from jsonb_array_elements(coalesce(p_node->'content','[]')) loop
    total:=total+1;
    if total>500 then raise exception 'Aviso muito extenso.'; end if;
    part:=public.volei_notice_plain(child,p_depth+1);
    result:=result||case when result<>'' and kind not in ('paragraph','heading') then E'\n' else '' end||part;
    if char_length(result)>4000 then raise exception 'O aviso deve ter até 4.000 caracteres.'; end if;
  end loop;
  return result;
end $$;
revoke all on function public.volei_notice_plain(jsonb,integer) from public,anon,authenticated,service_role;

create function public.volei_notice_dto(n public.volei_notices) returns jsonb
language sql immutable set search_path='' as $$
  select jsonb_build_object('id',n.id,'title',n.title,'body',n.body,'body_document',n.body_document,'audience',n.audience,'mode',n.mode,'revision',n.revision,'document_url',n.document_url,'print_at_game',n.print_at_game)
$$;
revoke all on function public.volei_notice_dto(public.volei_notices) from public,anon,authenticated,service_role;

create function public.volei_notice_matches_member(n public.volei_notices,p_member uuid,p_on_date date) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.volei_members m where m.id=p_member and (
    n.audience in ('all','members') or (n.audience='minors' and m.birth_date>(p_on_date-interval '18 years')::date)
    or (n.audience='selected' and exists(select 1 from public.volei_notice_recipients r where r.notice_id=n.id and r.member_id=m.id))))
$$;
revoke all on function public.volei_notice_matches_member(public.volei_notices,uuid,date) from public,anon,authenticated,service_role;

create or replace function public.volei_public_notices() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(public.volei_notice_dto(n) order by n.updated_at desc,n.id),'[]'::jsonb)
  from public.volei_notices n where n.audience in ('all','minors') and n.status='published'
    and n.starts_on<=(now() at time zone 'America/Sao_Paulo')::date and (n.ends_on is null or n.ends_on>=(now() at time zone 'America/Sao_Paulo')::date)
$$;

create or replace function public.volei_save_notice(p_notice jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved public.volei_notices; selected_id uuid; document jsonb; plain text; members jsonb; guests jsonb;
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode publicar avisos.'; end if;
  selected_id:=nullif(p_notice->>'id','')::uuid;
  document:=nullif(p_notice->'body_document','null'::jsonb);
  plain:=trim(p_notice->>'body');
  if document is not null then
    if document->>'type'<>'doc' or octet_length(document::text)>50000 then raise exception 'Formato de texto inválido.'; end if;
    plain:=trim(public.volei_notice_plain(document));
  end if;
  members:=coalesce(p_notice->'member_ids','[]'); guests:=coalesce(p_notice->'guest_ids','[]');
  if jsonb_typeof(members)<>'array' or jsonb_typeof(guests)<>'array' then raise exception 'Confira os destinatários.'; end if;
  if jsonb_array_length(members)+jsonb_array_length(guests)>200 then raise exception 'Selecione até 200 pessoas.'; end if;
  if p_notice->>'audience'='selected' then
    if jsonb_array_length(members)+jsonb_array_length(guests)=0 then raise exception 'Selecione pelo menos uma pessoa.'; end if;
    if exists(select 1 from jsonb_array_elements_text(members) v where not exists(select 1 from public.volei_members where id=v::uuid))
      or exists(select 1 from jsonb_array_elements_text(guests) v where not exists(select 1 from public.volei_guests where id=v::uuid)) then raise exception 'Um destinatário não está mais disponível. Atualize a página.'; end if;
    if jsonb_array_length(guests)>0 and p_notice->>'mode'<>'inform' then raise exception 'Avisos para convidados são informativos.'; end if;
  else members:='[]'; guests:='[]'; end if;
  if selected_id is null then
    insert into public.volei_notices(title,body,body_document,audience,mode,status,starts_on,ends_on,document_url,print_at_game,updated_by)
      values(trim(p_notice->>'title'),plain,document,p_notice->>'audience',p_notice->>'mode',p_notice->>'status',
        (p_notice->>'starts_on')::date,nullif(p_notice->>'ends_on','')::date,nullif(p_notice->>'document_url',''),
        p_notice->>'audience' in ('all','minors') and coalesce((p_notice->>'print_at_game')::boolean,false),auth.uid()) returning * into saved;
  else
    update public.volei_notices set title=trim(p_notice->>'title'),body=plain,body_document=document,audience=p_notice->>'audience',mode=p_notice->>'mode',status=p_notice->>'status',
      starts_on=(p_notice->>'starts_on')::date,ends_on=nullif(p_notice->>'ends_on','')::date,document_url=nullif(p_notice->>'document_url',''),
      print_at_game=p_notice->>'audience' in ('all','minors') and coalesce((p_notice->>'print_at_game')::boolean,false),revision=revision+1,updated_at=now(),updated_by=auth.uid()
      where id=selected_id and revision=(p_notice->>'revision')::integer returning * into saved;
    if not found then raise exception 'Este aviso mudou em outro acesso. Atualize a página antes de salvar.'; end if;
  end if;
  delete from public.volei_notice_recipients where notice_id=saved.id;
  insert into public.volei_notice_recipients(notice_id,member_id) select saved.id,v::uuid from (select distinct value v from jsonb_array_elements_text(members)) ids;
  insert into public.volei_notice_recipients(notice_id,guest_id) select saved.id,v::uuid from (select distinct value v from jsonb_array_elements_text(guests)) ids;
  insert into public.volei_notice_versions(notice_id,revision,content) values(saved.id,saved.revision,to_jsonb(saved)||jsonb_build_object('member_ids',members,'guest_ids',guests));
  return saved.id;
end $$;

create or replace function public.volei_notice_issue(p_member uuid,p_on_date date) returns text
language plpgsql stable security definer set search_path='' as $$
declare birth date; item public.volei_notices; reviewed boolean;
begin
  select birth_date into birth from public.volei_members where id=p_member;
  select coalesce(guardian_presented and declaration_received,false) into reviewed from public.volei_guardian_reviews where member_id=p_member;
  for item in select n.* from public.volei_notices n where n.status='published'
    and n.starts_on<=(now() at time zone 'America/Sao_Paulo')::date and (n.ends_on is null or n.ends_on>=(now() at time zone 'America/Sao_Paulo')::date)
    and (public.volei_notice_matches_member(n,p_member,p_on_date) or (n.audience='minors' and birth is null)) order by n.updated_at desc,n.id loop
    if item.mode='inform' then continue; end if;
    if item.audience='minors' and birth is null then return 'Confira sua data de nascimento no cadastro para consultar as orientações antes de novas inscrições.'; end if;
    if item.mode='clearance' and not coalesce(reviewed,false) then return 'Procure a organização: a apresentação do responsável e a declaração ainda precisam ser conferidas antes de novas inscrições.'; end if;
    if not exists(select 1 from public.volei_notice_acknowledgments where member_id=p_member and notice_id=item.id and revision=item.revision) then
      return 'Leia os avisos e confirme sua ciência antes de se inscrever neste encontro.';
    end if;
  end loop;
  return null;
end $$;

create or replace function public.volei_notice_context(p_member uuid,p_on_date date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare notices jsonb;
begin
  if not exists(select 1 from public.volei_members where id=p_member) then raise exception 'Cadastro não encontrado.'; end if;
  select coalesce(jsonb_agg(public.volei_notice_dto(n)||jsonb_build_object('acknowledged',exists(select 1 from public.volei_notice_acknowledgments a where a.member_id=p_member and a.notice_id=n.id and a.revision=n.revision)) order by n.updated_at desc,n.id),'[]'::jsonb)
    into notices from public.volei_notices n where n.status='published'
      and n.starts_on<=(now() at time zone 'America/Sao_Paulo')::date and (n.ends_on is null or n.ends_on>=(now() at time zone 'America/Sao_Paulo')::date)
      and public.volei_notice_matches_member(n,p_member,p_on_date);
  return jsonb_build_object('notices',notices,'issue',public.volei_notice_issue(p_member,p_on_date));
end $$;

create or replace function public.volei_acknowledge_notice(p_notice uuid,p_revision integer,p_secret_hash text default null,p_token text default null) returns void
language plpgsql security definer set search_path='' as $$
declare person uuid;
begin
  if p_secret_hash ~ '^[a-f0-9]{64}$' then select id into person from public.volei_members where device_secret_hash=p_secret_hash;
  elsif p_token ~ '^[a-f0-9]{64}$' then select id into person from public.volei_members where token=p_token and phone is null;
  end if;
  if person is null then raise exception 'Abra seu acesso original para confirmar a leitura.'; end if;
  perform 1 from public.volei_notices n where n.id=p_notice and n.revision=p_revision and n.status='published'
    and n.starts_on<=(now() at time zone 'America/Sao_Paulo')::date and (n.ends_on is null or n.ends_on>=(now() at time zone 'America/Sao_Paulo')::date)
    and public.volei_notice_matches_member(n,person,(now() at time zone 'America/Sao_Paulo')::date) for share;
  if not found then raise exception 'O aviso foi atualizado, encerrado ou não está disponível para seu acesso. Atualize a página e leia a versão atual.'; end if;
  insert into public.volei_notice_acknowledgments(member_id,notice_id,revision) values(person,p_notice,p_revision) on conflict do nothing;
end $$;

-- The personal guest token identifies the recipient, never the sponsor's device or a client-supplied ID.
-- Reading notices remains available after an encounter; profile editing keeps its existing expiry rules.
create function public.volei_guest_notice_context(p_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare guest public.volei_guests; game_date date; notices jsonb;
begin
  if p_token !~ '^[a-f0-9]{64}$' then return null; end if;
  select * into guest from public.volei_guests where profile_token=p_token;
  if not found then return null; end if;
  select date into game_date from public.volei_events where id=guest.event_id;
  select coalesce(jsonb_agg(public.volei_notice_dto(n) order by n.updated_at desc,n.id),'[]'::jsonb)
    into notices from public.volei_notices n where n.status='published'
      and n.starts_on<=(now() at time zone 'America/Sao_Paulo')::date and (n.ends_on is null or n.ends_on>=(now() at time zone 'America/Sao_Paulo')::date)
      and (n.audience in ('all','guests') or (n.audience='minors' and guest.birth_date>(game_date-interval '18 years')::date)
        or (n.audience='selected' and exists(select 1 from public.volei_notice_recipients r where r.notice_id=n.id and r.guest_id=guest.id)));
  return jsonb_build_object('name',guest.name,'notices',notices,'issue',null);
end $$;
revoke all on function public.volei_guest_notice_context(text) from public,anon,authenticated;
grant execute on function public.volei_guest_notice_context(text) to service_role;

create function public.volei_notice_recipient_options() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(public.is_volei_admin(),false) then raise exception 'Somente o administrador principal pode consultar os destinatários.'; end if;
  return (select coalesce(jsonb_agg(item order by priority,sort_date desc,name),'[]'::jsonb) from (
    select jsonb_build_object('id',id,'name',name,'kind','member','detail',case when is_active then 'Cadastro ativo' else 'Cadastro inativo' end) item,0 priority,null::date sort_date,name from public.volei_members
    union all
    select jsonb_build_object('id',g.id,'name',g.name,'kind','guest','detail',to_char(e.date,'DD/MM/YYYY')||' · convidado de '||m.name),1,e.date,g.name
      from public.volei_guests g join public.volei_events e on e.id=g.event_id join public.volei_members m on m.id=g.member_id
  ) options);
end $$;
revoke all on function public.volei_notice_recipient_options() from public,anon;
grant execute on function public.volei_notice_recipient_options() to authenticated;

notify pgrst,'reload schema';
commit;
