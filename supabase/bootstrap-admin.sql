-- Cambia este valor por el UUID de la cuenta administradora en Authentication → Users.
do $$
declare
  admin_user_id uuid := '00000000-0000-0000-0000-000000000000';
begin
  if admin_user_id = '00000000-0000-0000-0000-000000000000'::uuid then
    raise exception 'Edita admin_user_id con el UUID de la cuenta autorizada.';
  end if;

  if not exists (select 1 from auth.users where id = admin_user_id) then
    raise exception 'No existe esa cuenta. Inicia sesión en Ice Run con Google primero.';
  end if;

  insert into public.ice_run_admins (user_id)
  values (admin_user_id)
  on conflict (user_id) do nothing;
end;
$$;
