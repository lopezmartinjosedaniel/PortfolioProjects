-- Hogarín 0.99 · Lo que no se ve y cómo repartimos (lienzo de UX 34, QE1 A, QE3 A y QE4 B).
--
-- · extra_work: lo hecho que no era una tarea («Pedir cita del pediatra · 15 min»). Cuenta en
--   la carga del reparto y en el resumen como «Lo que no se ve». Se sincroniza como las demás
--   tablas del hogar: sin acceso directo, solo con sync_pull y sync_push.
-- · household_settings.load_shares: el porcentaje acordado de cada persona en el reparto, en
--   JSON ({id de persona: porcentaje}); null = a partes iguales. Lo puede cambiar cualquiera
--   del hogar (QE4 B); la app avisa al resto.
--
-- Pasa por lo mismo que las demás tablas: tamaño de fila (guard_row, máximo 50 000 registros
-- por hogar), fechas de cambio sin futuro (clamp_dates), persona del mismo hogar
-- (same_household_refs), día AAAA-MM-DD y borrado con el hogar (household_tables). Las
-- versiones anteriores de la app ignoran la tabla y no envían la columna (sync_push solo cambia
-- las columnas que llegan, desde 20261213), así que no la borran.

create table if not exists public.extra_work (
  id text primary key,
  household_id text not null references public.households (id),
  member_id text not null references public.members (id),
  title text not null,
  minutes integer not null,
  category text,
  done_on text not null,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create index if not exists extra_work_sync on public.extra_work (household_id, server_updated_at);
-- Como las demás desde seguridad_9: sin acceso directo; solo sync_pull y sync_push.
alter table public.extra_work enable row level security;
revoke all on public.extra_work from public, anon, authenticated;

alter table public.extra_work drop constraint if exists extra_work_fields;
alter table public.extra_work add constraint extra_work_fields check (
  char_length(title) between 1 and 80
  and minutes between 1 and 600
  and (category is null or category ~ '^[a-z_]{1,24}$'));
alter table public.extra_work drop constraint if exists extra_work_done_on_day;
alter table public.extra_work add constraint extra_work_done_on_day
  check (done_on ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');

alter table public.household_settings add column if not exists load_shares text;
alter table public.household_settings drop constraint if exists household_settings_load_shares_size;
alter table public.household_settings add constraint household_settings_load_shares_size
  check (load_shares is null or length(load_shares) <= 2000);

/** Tablas que suben y bajan con sync_push / sync_pull, en orden de dependencias. */
create or replace function public.synced_tables() returns text[]
language sql immutable as $$
  select array['households', 'members', 'rooms', 'tasks', 'completions', 'completion_members',
    'task_reminders', 'routines', 'routine_tasks', 'absences', 'profiles', 'household_settings',
    'task_requests', 'plan_overrides', 'expenses', 'task_steps', 'task_skips', 'appliances',
    'extra_work']
$$;

/** Tablas del hogar en orden de borrado: primero las que apuntan a otras. */
create or replace function public.household_tables() returns text[]
language sql immutable set search_path = public, pg_temp as $$
  select array['extra_work', 'appliances', 'completion_members', 'task_requests', 'plan_overrides',
    'task_steps', 'task_skips', 'task_reminders', 'routine_tasks', 'routines', 'push_tokens',
    'member_recovery', 'feedback', 'expenses', 'completions', 'absences', 'profiles',
    'household_settings', 'invites', 'sync_events', 'tasks', 'rooms', 'members']
$$;

drop trigger if exists extra_work_limits on public.extra_work;
create trigger extra_work_limits before insert or update on public.extra_work
  for each row execute function public.guard_row(50000);

drop trigger if exists extra_work_clamp_dates on public.extra_work;
create trigger extra_work_clamp_dates before insert or update on public.extra_work
  for each row execute function public.clamp_dates();

drop trigger if exists extra_work_same_household on public.extra_work;
create trigger extra_work_same_household before insert or update on public.extra_work
  for each row execute function public.same_household_refs('member_id', 'members');

create or replace function public.schema_status() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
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
      and to_regprocedure('public.is_household_admin(text)') is not null),
    ('20261219000000_encadenadas.sql',
      exists (select 1 from col where t = 'tasks' and c = 'after_task_id')
      and exists (select 1 from col where t = 'tasks' and c = 'after_days')),
    ('20261220000000_gastos.sql',
      exists (select 1 from col where t = 'completions' and c = 'cost_cents')
      and exists (select 1 from col where t = 'completions' and c = 'paid_by')),
    ('20261221000000_dias_concretos.sql',
      exists (select 1 from col where t = 'tasks' and c = 'recurrence')),
    ('20261222000000_gastos_hogar.sql',
      to_regclass('public.expenses') is not null
      and 'expenses' = any (public.synced_tables())
      and exists (select 1 from col where t = 'household_settings' and c = 'expense_shares')),
    ('20261223000000_pasos.sql',
      to_regclass('public.task_steps') is not null
      and 'task_steps' = any (public.synced_tables())),
    ('20261224000000_sugerencias.sql',
      to_regclass('public.feedback') is not null
      and to_regprocedure('public.send_feedback(text, text, text, text, text, jsonb)') is not null),
    ('20261225000000_eliminadas.sql',
      to_regclass('public.task_skips') is not null
      and 'task_skips' = any (public.synced_tables())),
    ('20261226000000_momento.sql',
      exists (select 1 from col where t = 'tasks' and c = 'day_part')),
    ('20261227000000_toda_la_casa.sql',
      exists (select 1 from col where t = 'tasks' and c = 'whole_house')),
    ('20261228000000_seguridad.sql',
      pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.58%'
      and pg_get_functiondef('public.create_invite(text, text)'::regprocedure) like '%seguridad 0.58%'),
    ('20261229000000_limites.sql',
      to_regclass('public.push_log') is not null
      and exists (select 1 from pg_trigger where tgname = 'tasks_limits')),
    ('20261230000000_nota.sql',
      exists (select 1 from col where t = 'tasks' and c = 'note')),
    ('20261231000000_lote.sql',
      pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%lote 0.64%'),
    ('20270101000000_datos.sql',
      to_regprocedure('public.forget_me()') is not null
      and to_regprocedure('public.delete_household(text)') is not null
      and to_regprocedure('public.purge_expired()') is not null),
    ('20270102000000_avisos.sql', to_regprocedure('public.current_notice()') is not null),
    ('20270103000000_creador.sql', exists (select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'tasks' and column_name = 'created_by')),
    ('20270104000000_uso.sql', to_regprocedure('public.usage_summary(integer)') is not null),
    ('20270105000000_embudo.sql',
      pg_get_functiondef('public.usage_funnel(text[], integer)'::regprocedure) like '%safeupdate%'),
    ('20270106000000_restaurar.sql',
      to_regprocedure('public.restore_household(jsonb, jsonb, text, jsonb)') is not null
      and pg_get_functiondef('public.create_invite(text, text)'::regprocedure) like '%restaurar 0.71%'),
    ('20270107000000_limites_uso.sql',
      to_regclass('public.usage_quota') is not null
      and exists (select 1 from pg_trigger where tgname = 'households_creation_limit')),
    ('20270108000000_grupo.sql',
      exists (select 1 from col where t = 'household_settings' and c = 'group_link')
      and exists (select 1 from pg_constraint where conname = 'household_settings_group_link')),
    ('20270109000000_la_hago_yo.sql',
      to_regclass('public.household_activity') is not null
      and pg_get_constraintdef((select oid from pg_constraint where conname = 'task_requests_status_check'))
        like '%taken%'
      and pg_get_functiondef('public.purge_expired()'::regprocedure) like '%sin uso 0.83%'),
    ('20270110000000_reparto_auto.sql',
      exists (select 1 from col where t = 'tasks' and c = 'by_hand')
      and exists (select 1 from col where t = 'tasks' and c = 'category')),
    ('20270111000000_revision_reparto.sql',
      exists (select 1 from col where t = 'tasks' and c = 'auto_on')
      and exists (select 1 from col where t = 'household_settings' and c = 'auto_rebalanced_on')),
    ('20270112000000_seguridad_6.sql',
      to_regclass('public.household_tombstones') is not null
      and to_regprocedure('public.purge_household(text, text)') is not null
      and pg_get_functiondef('public.restore_household(jsonb, jsonb, text, jsonb)'::regprocedure)
        like '%household_tombstones%'),
    ('20270113000000_seguridad_7.sql',
      to_regprocedure('public.same_household_refs()') is not null
      and exists (select 1 from pg_trigger where tgname = 'task_steps_same_household')
      and pg_get_functiondef('public.purge_household(text, text)'::regprocedure)
        like '%otros hogares%'),
    ('20270114000000_seguridad_8.sql',
      not has_function_privilege('authenticated', 'public.touch_household(text)', 'execute')
      and not has_function_privilege('authenticated', 'public.household_owner(text)', 'execute')),
    ('20270115000000_conexion.sql',
      exists (select 1 from col where t = 'members' and c = 'seen_on')
      and exists (select 1 from col where t = 'members' and c = 'seen_hidden')
      and pg_get_functiondef('public.sync_pull(text, timestamp with time zone)'::regprocedure)
        like '%conexión 0.89%'),
    ('20270116000000_seguridad_9.sql',
      not exists (select 1 from unnest(public.synced_tables()) t
        where has_table_privilege('authenticated', format('public.%I', t), 'SELECT'))
      and pg_get_functiondef('public.sync_pull(text, timestamp with time zone)'::regprocedure)
        like '%seguridad 0.90.1%'
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.90.1%'),
    ('20270117000000_seguridad_10.sql',
      to_regprocedure('public.clamp_dates()') is not null
      and exists (select 1 from pg_trigger where tgname = 'members_clamp_dates')),
    ('20270118000000_seguridad_11.sql',
      to_regclass('public.sync_rates') is not null
      and exists (select 1 from pg_constraint where conname = 'absences_end_date_day')
      and exists (select 1 from pg_trigger where tgname = 'members_sane')
      and pg_get_functiondef('public.sync_pull(text, timestamp with time zone)'::regprocedure)
        like '%seguridad 0.90.3%'
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.90.3%'),
    ('20270119000000_seguridad_12.sql',
      to_regprocedure('public.sync_pull_page(text, timestamp with time zone, jsonb, integer)') is not null
      and to_regclass('public.completions_sync_page') is not null
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.90.4%'
      and exists (select 1 from pg_trigger where tgname = 'members_limits'
        and pg_get_triggerdef(oid) like '%guard_row(''6'')%')),
    ('20270120000000_gracias.sql',
      exists (select 1 from col where t = 'tasks' and c = 'deleted_by')
      and exists (select 1 from col where t = 'rooms' and c = 'deleted_by')
      and exists (select 1 from col where t = 'completions' and c = 'thanks')
      and exists (select 1 from pg_constraint where conname = 'completions_thanks_list')),
    ('20270127000000_duracion.sql',
      exists (select 1 from col where t = 'tasks' and c = 'est_manual_at')
      and exists (select 1 from pg_constraint where conname = 'tasks_est_manual_at_iso')),
    ('20270203000000_temporada.sql',
      exists (select 1 from col where t = 'tasks' and c = 'season')
      and exists (select 1 from col where t = 'tasks' and c = 'paused_at')
      and exists (select 1 from pg_constraint where conname = 'tasks_season_months')
      and exists (select 1 from pg_constraint where conname = 'tasks_paused_at_iso')),
    ('20270210000000_ausencias_horas.sql',
      exists (select 1 from col where t = 'absences' and c = 'start_time')
      and exists (select 1 from col where t = 'absences' and c = 'end_time')
      and exists (select 1 from pg_constraint where conname = 'absences_times_minutes')),
    ('20270217000000_a_fondo.sql',
      exists (select 1 from col where t = 'household_settings' and c = 'deep_clean')
      and exists (select 1 from pg_constraint where conname = 'household_settings_deep_clean_size')),
    ('20270224000000_mantenimiento.sql',
      to_regclass('public.appliances') is not null
      and 'appliances' = any (public.synced_tables())
      and 'appliances' = any (public.household_tables())
      and exists (select 1 from pg_trigger where tgname = 'appliances_limits')
      and exists (select 1 from pg_trigger where tgname = 'appliances_same_household')
      and exists (select 1 from pg_trigger where tgname = 'appliances_clamp_dates')
      and exists (select 1 from col where t = 'tasks' and c = 'appliance_id')),
    ('20270303000000_lo_que_no_se_ve.sql',
      to_regclass('public.extra_work') is not null
      and 'extra_work' = any (public.synced_tables())
      and 'extra_work' = any (public.household_tables())
      and exists (select 1 from pg_trigger where tgname = 'extra_work_limits')
      and exists (select 1 from pg_trigger where tgname = 'extra_work_same_household')
      and exists (select 1 from pg_trigger where tgname = 'extra_work_clamp_dates')
      and exists (select 1 from pg_constraint where conname = 'extra_work_done_on_day')
      and exists (select 1 from col where t = 'household_settings' and c = 'load_shares')
      and exists (select 1 from pg_constraint where conname = 'household_settings_load_shares_size'))
  )
  select jsonb_build_object(
    -- Versión mínima de la app: las anteriores no entienden lo que hay en el servidor
    -- (0.8.0: pendientes del hogar y peticiones; 0.10.0: tareas puntuales, que una versión
    -- anterior repetiría cada día; 0.23.0: tareas encadenadas, que una versión anterior trataría
    -- como periódicas; 0.25.0: tareas en días concretos, que una versión anterior pondría
    -- cada N días). Subirla cuando una migración lo necesite.
    'min_app', '0.25.0',
    'known', (select jsonb_agg(migration order by migration) from checks),
    'missing', coalesce((select jsonb_agg(migration order by migration) from checks where not ok),
      '[]'::jsonb))
$$;

