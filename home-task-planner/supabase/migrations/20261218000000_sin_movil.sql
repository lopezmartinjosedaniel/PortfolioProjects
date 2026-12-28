-- Hogarín · personas sin móvil: un admin del hogar añade a alguien que no usa la app (sin
-- usuario). Su reparto, sus tareas y su carga se ven y se gestionan desde el móvil del admin.
-- Si algún día quiere la app, una invitación de «Nuevo móvil» le liga a su usuario.

/** Quien llama es admin del hogar: quien lo creó o alguien de su lista de admins. */
create or replace function public.is_household_admin(p_household text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members m
    where m.household_id = p_household and m.user_id = auth.uid() and m.deleted_at is null
      and (m.id = public.household_owner(p_household)
        or exists (select 1 from public.household_settings s
                   where s.id = p_household
                     and coalesce(s.admin_member_ids, '[]')::jsonb ? m.id))
  )
$$;

/** Añade una persona sin móvil (sin usuario). Repetirlo no hace nada. Solo admins. */
create or replace function public.add_offline_member(p_household text, p_member jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Hace falta iniciar sesión' using errcode = '42501'; end if;
  if not public.is_household_admin(p_household) then
    raise exception 'Solo un admin del hogar añade personas sin móvil' using errcode = '42501';
  end if;
  if coalesce(trim(p_member ->> 'name'), '') = '' or p_member ->> 'id' is null then
    raise exception 'Falta el nombre' using errcode = '22023';
  end if;
  insert into public.members (id, household_id, name, color, default_reminder_minutes, user_id,
                              created_at, updated_at, deleted_at)
  values (p_member ->> 'id', p_household, trim(p_member ->> 'name'), p_member ->> 'color', null,
          null, p_member ->> 'created_at', p_member ->> 'updated_at', null)
  on conflict (id) do nothing;
  perform public.touch_household(p_household);
end $$;

revoke all on function public.is_household_admin(text) from public, anon;
revoke all on function public.add_offline_member(text, jsonb) from public, anon;
grant execute on function public.is_household_admin(text), public.add_offline_member(text, jsonb)
  to authenticated;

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
      and to_regprocedure('public.push_targets(text, uuid)') is not null),
    ('20261217000000_reparto.sql',
      to_regclass('public.plan_overrides') is not null
      and 'plan_overrides' = any (public.synced_tables())),
    ('20261218000000_sin_movil.sql',
      to_regprocedure('public.add_offline_member(text, jsonb)') is not null
      and to_regprocedure('public.is_household_admin(text)') is not null)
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
