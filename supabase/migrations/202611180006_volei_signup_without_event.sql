begin;

-- Both public forms use the same membership request. An optional event only
-- supplies the reference date for the class declaration; it never books a place.
create or replace function public.volei_register_participation_profile(
  p_event uuid,p_name text,p_phone text,p_secret_hash text,p_birth_date date,
  p_days smallint[],p_class_time time
) returns uuid language plpgsql security definer set search_path='' as $$
declare m public.volei_members; normalized_days smallint[]; event_date date;
begin
  perform public.volei_validate_class(p_days,p_class_time);
  if p_birth_date is null or p_birth_date < date '1900-01-01'
    or p_birth_date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Informe uma data de nascimento válida, sem data futura.';
  end if;
  if not public.volei_has_minimum_age(p_birth_date,(now() at time zone 'America/Sao_Paulo')::date) then
    raise exception 'Para participar, é necessário ter 14 anos completos na data do cadastro. Confira sua data de nascimento, especialmente o ano.';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 100
    or p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$'
    or p_secret_hash is null or p_secret_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Dados de inscrição inválidos.';
  end if;
  if p_event is null then
    event_date:=(now() at time zone 'America/Sao_Paulo')::date;
  else
    select date into event_date from public.volei_events where id=p_event for update;
    if not found then raise exception 'Jogo não encontrado.'; end if;
  end if;
  perform public.volei_validate_public_class(p_birth_date,event_date,p_class_time);
  select * into m from public.volei_members where phone=p_phone for update;
  if found then
    if m.device_secret_hash is distinct from p_secret_hash or m.birth_date is distinct from p_birth_date
      or public.volei_member_name_key(m.name) is distinct from public.volei_member_name_key(p_name) then
      raise exception 'Já existe um cadastro com este telefone. Use seu acesso original ou fale com o responsável.';
    end if;
    -- Repeated registration is read-only, even after the administrator approves.
    return m.id;
  end if;
  if exists(select 1 from public.volei_members where birth_date is null
    and public.volei_member_name_key(name)=public.volei_member_name_key(p_name)) then
    raise exception 'Já existe um cadastro com este nome que precisa ser completado. Fale com o responsável para recuperar seu acesso.';
  end if;
  normalized_days:=array(select distinct d from unnest(p_days) d order by d);
  insert into public.volei_members(name,phone,device_secret_hash,birth_date,
    requested_student_weekdays,requested_student_class_time,participation_reviewed_at)
  values(trim(p_name),p_phone,p_secret_hash,p_birth_date,
    case when cardinality(normalized_days)>0 then normalized_days else null end,p_class_time,now())
  returning * into m;
  return m.id;
end $$;
revoke all on function public.volei_register_participation_profile(uuid,text,text,text,date,smallint[],time) from public,anon,authenticated;
grant execute on function public.volei_register_participation_profile(uuid,text,text,text,date,smallint[],time) to service_role;


notify pgrst, 'reload schema';
commit;
