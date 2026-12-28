-- Lo mínimo de Supabase para probar las migraciones en un Postgres normal:
-- roles, esquema auth con auth.uid() y la publicación de Realtime.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin;
  end if;
end $$;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth, public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated;
create publication supabase_realtime;
-- Como en Supabase: todo lo nuevo de public nace con todos los permisos para la app; cada
-- migración tiene que quitarlos (la prueba «lo que la app puede tocar» lo vigila).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
-- Usuarios de Supabase Auth (solo el id), para probar que forget_me() borra el suyo.
create table if not exists auth.users (id uuid primary key);
