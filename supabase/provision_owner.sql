-- Convierte una cuenta YA registrada en OWNER. Ejecútalo solo en el SQL Editor de Supabase: el navegador no tiene ningún camino para hacerlo.
-- 1) Regístrate en la app y confirma el correo. 2) Sustituye el correo de abajo. 3) Ejecuta. 4) Activa el segundo factor en Ajustes.
do $$
declare v uuid;
begin
  select id into v from auth.users where email = 'TU_CORREO_AQUI' and email_confirmed_at is not null;
  if v is null then raise exception 'No existe una cuenta confirmada con ese correo'; end if;
  update public.user_roles set role = 'user' where role = 'owner' and user_id <> v;
  update public.user_roles set role = 'owner', granted_at = now() where user_id = v;
  insert into public.admin_audit_logs (actor, action, target) values (null, 'provision_owner', v);
end $$;
