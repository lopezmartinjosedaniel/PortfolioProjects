-- Hogarín · comprobación de sincronización (solo lee, no cambia nada)
with checks(comprobacion, ok) as (
  -- 1. Cada tabla sincronizada existe y tiene las columnas que usa la sincronización
  select 'tabla ' || t || ': existe con columnas de sincronización',
         (select count(*) = 4 from information_schema.columns c
           where c.table_schema = 'public' and c.table_name = t
             and c.column_name in ('household_id', 'updated_at', 'server_updated_at', 'deleted_at')
         ) or (t in ('households', 'completion_members') and to_regclass('public.' || t) is not null)
  from unnest(public.synced_tables()) as t
  union all
  -- 2. RLS activada en todas las tablas sincronizadas
  select 'tabla ' || t || ': RLS activada',
         coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.' || t)), false)
  from unnest(public.synced_tables()) as t
  union all
  -- 3. Lo que añade cada migración
  select '0.4 · tasks.pinned_minutes', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'pinned_minutes')
  union all
  select '0.4 · completions.prev_pinned_minutes', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'completions' and column_name = 'prev_pinned_minutes')
  union all
  select '0.5 · sincroniza ausencias, perfiles y ajustes',
    public.synced_tables() @> array['absences', 'profiles', 'household_settings']
  union all
  select '0.6.1 · rooms.sort_order es bigint', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rooms' and column_name = 'sort_order' and data_type = 'bigint')
  union all
  select '0.8 · tasks.open_to_all', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'open_to_all')
  union all
  select '0.8 · sincroniza task_requests', 'task_requests' = any (public.synced_tables())
  union all
  select '0.10 · tasks.one_off', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'one_off')
  union all
  select '0.17 · admins del hogar (household_settings.admin_member_ids)', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'household_settings' and column_name = 'admin_member_ids')
    and exists (select 1 from pg_trigger where tgname = 'household_settings_admins')
  union all
  select '0.19 · avisos push (push_tokens y push_targets)', to_regclass('public.push_tokens') is not null
    and to_regprocedure('public.push_targets(text, uuid)') is not null
  union all
  select '0.20 · reparto de la semana (plan_overrides)', to_regclass('public.plan_overrides') is not null
  union all
  select '0.23 · tareas encadenadas (tasks.after_task_id)', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'after_task_id')
  union all
  select '0.21 · personas sin móvil (add_offline_member)',
    to_regprocedure('public.add_offline_member(text, jsonb)') is not null
  union all
  select '0.24 · gastos de la compra (completions.cost_cents)', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'completions' and column_name = 'cost_cents')  union all
  select '0.25 · tareas en días concretos (tasks.recurrence)', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'recurrence')  union all
  select '0.26 · gastos del hogar (expenses)', to_regclass('public.expenses') is not null  union all
  select '0.28 · pasos de las tareas (task_steps)', to_regclass('public.task_steps') is not null  union all
  select '0.32 · buzón de sugerencias (feedback)', to_regclass('public.feedback') is not null  union all
  select '0.44 · tareas eliminadas de hoy (task_skips)', to_regclass('public.task_skips') is not null  union all
  select '0.46 · momento del día (tasks.day_part)', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'day_part')  union all
  select '0.48 · tareas de toda la casa (tasks.whole_house)', exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tasks' and column_name = 'whole_house')  union all
  select 'schema_status(): no falta ninguna migración',
    to_regprocedure('public.schema_status()') is not null
    and public.schema_status() -> 'missing' = '[]'::jsonb
  union all
  -- 4. Funciones que llama la app
  select 'función ' || f || ' existe', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = f)
  from unnest(array['sync_push', 'sync_pull', 'register_household', 'create_invite',
    'accept_invite', 'set_recovery', 'recover']) as f
)
select case when ok then '✅' else '❌' end as estado, comprobacion
from checks
order by ok, comprobacion;
