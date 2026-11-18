begin;

-- The server uploads a verified/re-encoded image first. Persist its link in the
-- same transaction as the membership request; keep original approval/identity rules.
create function public.volei_register_membership_photo(
  p_event uuid,p_name text,p_phone text,p_secret_hash text,p_birth_date date,
  p_days smallint[],p_class_time time,p_photo_path text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare member_id uuid; photo_saved boolean;
begin
  if p_photo_path is null or p_photo_path !~ '^members/requests/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$' then
    raise exception 'Foto inválida. Escolha a imagem novamente.';
  end if;
  member_id:=public.volei_register_participation_profile(p_event,p_name,p_phone,p_secret_hash,p_birth_date,p_days,p_class_time);
  -- A retry must never replace a photo that is already linked to this identity.
  update public.volei_members set photo_path=p_photo_path where id=member_id and photo_path is null;
  select m.photo_path=p_photo_path into photo_saved from public.volei_members m where m.id=member_id;
  return jsonb_build_object('id',member_id,'photo_saved',photo_saved);
end $$;
revoke all on function public.volei_register_membership_photo(uuid,text,text,text,date,smallint[],time,text) from public,anon,authenticated;
grant execute on function public.volei_register_membership_photo(uuid,text,text,text,date,smallint[],time,text) to service_role;

notify pgrst, 'reload schema';
commit;
