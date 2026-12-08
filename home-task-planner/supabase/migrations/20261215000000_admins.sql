-- Hogarín · admins del hogar. Quien creó el hogar (la persona más antigua) es siempre admin y
-- elige a otros admins. La lista va en household_settings como JSON (["id de persona", ...]).
alter table public.household_settings add column if not exists admin_member_ids text default '[]';

/** La persona que creó el hogar: la más antigua que sigue en él. */
create or replace function public.household_owner(p_household text) returns text
language sql stable security definer set search_path = public as $$
  select id from public.members
  where household_id = p_household and deleted_at is null
  order by created_at, id limit 1
$$;

-- Solo quien creó el hogar puede cambiar la lista de admins. Si otra persona la sube
-- (por ejemplo con un ajuste distinto), se queda la que había. Sin sesión (SQL Editor) se permite.
create or replace function public.household_settings_admins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if exists (select 1 from public.members
             where id = public.household_owner(new.household_id) and user_id = auth.uid()) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.admin_member_ids := old.admin_member_ids;
  else
    new.admin_member_ids := '[]';
  end if;
  return new;
end $$;
revoke all on function public.household_settings_admins() from public, anon, authenticated;
revoke all on function public.household_owner(text) from public, anon;

drop trigger if exists household_settings_admins on public.household_settings;
create trigger household_settings_admins before insert or update on public.household_settings
  for each row execute function public.household_settings_admins();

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
      and exists (select 1 from pg_trigger where tgname = 'household_settings_admins'))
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
