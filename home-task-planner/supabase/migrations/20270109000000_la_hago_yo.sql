-- Hogarín · «La hago yo» y hogares sin uso (0.83, lienzo de UX 21 y 22).
--
-- 1. «La hago yo» (LH3): coger una tarea de otra persona deja un aviso para ella en la bandeja de
--    Peticiones y avisos. Se guarda como una fila de task_requests con estado 'taken' (de quien la
--    tenía a quien la coge). Las versiones anteriores de la app no conocen ese estado y lo ignoran.
-- 2. Hogares sin uso (HA1–HA3): sync_pull apunta la última conexión de cada hogar y la limpieza
--    diaria (purge_expired) borra los hogares a los que ningún móvil se conecta en 12 meses. Al
--    desplegar se cuenta como conectados a todos los hogares que ya existen.

alter table public.task_requests drop constraint if exists task_requests_status_check;
alter table public.task_requests add constraint task_requests_status_check
  check (status in ('open', 'accepted', 'declined', 'expired', 'cancelled', 'closed', 'taken'));

create table if not exists public.household_activity (
  household_id text primary key,
  last_seen_at timestamptz not null default now()
);
alter table public.household_activity enable row level security;
revoke all on public.household_activity from anon, authenticated;
insert into public.household_activity (household_id)
  select id from public.households on conflict do nothing;

create or replace function public.sync_pull(p_household text, p_cursor timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := public.require_user();
  v_since timestamptz := coalesce(p_cursor - interval '5 seconds', '-infinity');
  v_rows jsonb := '[]';
  v_cursor timestamptz := p_cursor;
  v_table text;
  v_part jsonb;
  v_max timestamptz;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  -- Última conexión de un móvil del hogar (sin uso 0.83), como mucho una escritura al día.
  insert into public.household_activity (household_id, last_seen_at) values (p_household, now())
  on conflict (household_id) do update set last_seen_at = excluded.last_seen_at
    where public.household_activity.last_seen_at < now() - interval '1 day';
  foreach v_table in array public.synced_tables()
  loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %1$L, ''row'', to_jsonb(t))), ''[]''), '
      'max(t.server_updated_at) '
      'from public.%1$I t where t.%2$I = $1 and t.server_updated_at > $2',
      v_table, case when v_table = 'households' then 'id' else 'household_id' end)
    into v_part, v_max
    using p_household, v_since;
    v_rows := v_rows || v_part;
    if v_max is not null and (v_cursor is null or v_max > v_cursor) then
      v_cursor := v_max;
    end if;
  end loop;
  return jsonb_build_object('rows', v_rows, 'cursor', v_cursor);
end $$;


create or replace function public.purge_household(p_household text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare t text;
begin
  foreach t in array public.household_tables() loop
    execute format('delete from public.%I where household_id = $1', t) using p_household;
  end loop;
  delete from public.household_activity where household_id = p_household;
  delete from public.households where id = p_household;
end $$;


create or replace function public.purge_expired() returns integer
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_cut text := to_char((clock_timestamp() - interval '90 days') at time zone 'utc',
    'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_total integer := 0;
  v_n integer;
  t text;
  r record;
begin
  for r in select id from public.households where deleted_at is not null and deleted_at < v_cut loop
    perform public.purge_household(r.id);
    v_total := v_total + 1;
  end loop;
  -- Hogares sin uso (sin uso 0.83, lienzo de UX 22, HA1–HA2): ningún móvil se ha conectado en
  -- 12 meses. Si un móvil vuelve, lo crea de nuevo desde lo que guarda (restore_household).
  for r in select h.id from public.households h
           left join public.household_activity a on a.household_id = h.id
           where coalesce(a.last_seen_at, h.server_updated_at) < now() - interval '12 months' loop
    perform public.purge_household(r.id);
    v_total := v_total + 1;
  end loop;
  delete from public.completion_members cm using public.completions c
    where cm.completion_id = c.id and c.deleted_at is not null and c.deleted_at < v_cut;
  foreach t in array public.household_tables() loop
    if t in ('completion_members', 'push_tokens', 'member_recovery', 'feedback', 'invites',
             'sync_events', 'members') then
      continue;
    end if;
    for r in execute format('select id from public.%I where deleted_at is not null and deleted_at < $1', t)
        using v_cut loop
      begin
        execute format('delete from public.%I where id = $1', t) using r.id;
        v_total := v_total + 1;
      exception when foreign_key_violation then
        null;
      end;
    end loop;
  end loop;
  update public.members set name = 'Persona que se fue', server_updated_at = clock_timestamp()
    where deleted_at is not null and deleted_at < v_cut and name <> 'Persona que se fue';
  delete from public.feedback where created_at < now() - interval '12 months';
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  delete from public.invites where expires_at < now() - interval '30 days'
    or used_at < now() - interval '30 days';
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  delete from public.recovery_attempts where at < now() - interval '1 day';
  delete from public.push_log where at < now() - interval '1 day';
  -- Análisis de uso (0.70): 90 días.
  delete from public.usage_events where at < now() - interval '90 days';
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  -- Contadores de los límites (0.72): solo hacen falta un día.
  delete from public.usage_quota where day < current_date - 1;
  delete from public.household_creations where at < now() - interval '1 day';
  delete from public.household_activity a
    where not exists (select 1 from public.households h where h.id = a.household_id);
  return v_total;
end $$;

revoke all on function public.purge_expired(), public.purge_household(text) from public, anon, authenticated;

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
      and pg_get_functiondef('public.purge_expired()'::regprocedure) like '%sin uso 0.83%')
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
