-- Hogarín · avisos al momento (push). Cada móvil guarda aquí su token de Firebase Cloud
-- Messaging. Tras subir cambios, la app llama a la función «avisar» (supabase/functions), que
-- manda a los móviles de las demás personas un aviso sin contenido: «sincroniza ya».
create table if not exists public.push_tokens (
  token text primary key,
  household_id text not null references public.households (id),
  member_id text not null references public.members (id),
  user_id uuid not null,
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists push_tokens_household on public.push_tokens (household_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

/** Guarda el token de este móvil para «yo» en ese hogar (uno por móvil). */
create or replace function public.set_push_token(p_household text, p_token text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare v_member text;
begin
  if auth.uid() is null then raise exception 'Hace falta iniciar sesión' using errcode = '42501'; end if;
  select id into v_member from public.members
  where household_id = p_household and user_id = auth.uid() and deleted_at is null;
  if v_member is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) < 20 or length(p_token) > 4096 then
    raise exception 'Token no válido' using errcode = '22023';
  end if;
  -- Este usuario solo tiene un móvil: el token anterior deja de valer.
  delete from public.push_tokens where user_id = auth.uid() and token <> p_token;
  insert into public.push_tokens (token, household_id, member_id, user_id)
  values (p_token, p_household, v_member, auth.uid())
  on conflict (token) do update set household_id = excluded.household_id,
    member_id = excluded.member_id, user_id = excluded.user_id, updated_at = clock_timestamp();
end $$;
revoke all on function public.set_push_token(text, text) from public, anon;
grant execute on function public.set_push_token(text, text) to authenticated;

/**
 * Tokens a los que avisar cuando p_user sube cambios a p_household: los de las demás personas
 * que siguen en el hogar (y siguen ligadas a ese usuario). Solo para la función «avisar».
 */
create or replace function public.push_targets(p_household text, p_user uuid) returns setof text
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.members where household_id = p_household
                 and user_id = p_user and deleted_at is null) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  return query
    select t.token from public.push_tokens t
    join public.members m on m.id = t.member_id
    where t.household_id = p_household and m.deleted_at is null
      and m.user_id = t.user_id and t.user_id <> p_user;
end $$;

/** Borra tokens que Firebase dice que ya no existen (app desinstalada). */
create or replace function public.drop_push_tokens(p_tokens text[]) returns void
language sql volatile security definer set search_path = public as $$
  delete from public.push_tokens where token = any (p_tokens)
$$;
revoke all on function public.push_targets(text, uuid) from public, anon, authenticated;
revoke all on function public.drop_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.push_targets(text, uuid) to service_role;
grant execute on function public.drop_push_tokens(text[]) to service_role;

create or replace function public.schema_status() returns jsonb
language sql stable security definer set search_path = public as $$
  with col(t, c) as (
    select table_name::text, column_name::text from information_schema.columns
    where table_schema = 'public'
  ),
  checks(migration, ok) as (values
    ('20261207000000_hogarin.sql',
      to_regclass('public.households') is not null and to_regclass('public.sync_events') is not null),
    ('20261208000000_planificar.sql',
      exists (select 1 from col where t = 'tasks' and c = 'pinned_minutes')
      and exists (select 1 from col where t = 'completions' and c = 'prev_pinned_minutes')),
    ('20261209000000_personalizacion.sql',
      to_regclass('public.absences') is not null and to_regclass('public.profiles') is not null
      and to_regclass('public.household_settings') is not null
      and to_regclass('public.member_recovery') is not null
      and exists (select 1 from col where t = 'invites' and c = 'member_id')),
    ('20261210000000_orden_habitaciones.sql',
      exists (select 1 from information_schema.columns where table_schema = 'public'
        and table_name = 'rooms' and column_name = 'sort_order' and data_type = 'bigint')),
    ('20261211000000_peticiones.sql',
      to_regclass('public.task_requests') is not null
      and exists (select 1 from col where t = 'tasks' and c = 'open_to_all')
      and 'task_requests' = any (public.synced_tables())),
    ('20261212000000_estado_servidor.sql', true),
    ('20261213000000_versiones.sql',
      pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%v_row ? column_name%'),
    ('20261214000000_puntuales.sql',
      exists (select 1 from col where t = 'tasks' and c = 'one_off')),
    ('20261215000000_admins.sql',
      exists (select 1 from col where t = 'household_settings' and c = 'admin_member_ids')
      and exists (select 1 from pg_trigger where tgname = 'household_settings_admins')),
    ('20261216000000_avisos_push.sql',
      to_regclass('public.push_tokens') is not null
      and to_regprocedure('public.push_targets(text, uuid)') is not null)
  )
  select jsonb_build_object(
    -- Versión mínima de la app: las anteriores no entienden lo que hay en el servidor
    -- (0.8.0: pendientes del hogar y peticiones; 0.10.0: tareas puntuales, que una versión
    -- anterior repetiría cada día). Subirla cuando una migración lo necesite.
    'min_app', '0.10.0',
    'known', (select jsonb_agg(migration order by migration) from checks),
    'missing', coalesce((select jsonb_agg(migration order by migration) from checks where not ok),
      '[]'::jsonb))
$$;
