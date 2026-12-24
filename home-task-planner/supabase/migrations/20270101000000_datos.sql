-- Hogarín · derechos sobre los datos y plazos de conservación (0.65, fase 4; docs/cumplimiento.md).
-- 1. forget_me(): quien llama sale de sus hogares y sus datos personales se borran o anonimizan
--    (supresión, art. 17 RGPD). Si era la única persona con móvil, el hogar entero se borra.
-- 2. delete_household(h): quien creó el hogar lo borra del servidor, de verdad.
-- 3. purge_expired(): lo borrado hace más de 90 días, las sugerencias de más de 12 meses y las
--    invitaciones viejas desaparecen del servidor (limitación del plazo, art. 5.1.e). Lo llaman
--    la CI al desplegar y, si el servidor tiene pg_cron, una tarea diaria.

/** Tablas del hogar en orden de borrado: primero las que apuntan a otras. */
create or replace function public.household_tables() returns text[]
language sql immutable set search_path = public, pg_temp as $$
  select array['completion_members', 'task_requests', 'plan_overrides', 'task_steps', 'task_skips',
    'task_reminders', 'routine_tasks', 'routines', 'push_tokens', 'member_recovery', 'feedback',
    'expenses', 'completions', 'absences', 'profiles', 'household_settings', 'invites',
    'sync_events', 'tasks', 'rooms', 'members']
$$;

/** Borra de verdad todo lo de un hogar (sin comprobar permisos: solo para las de abajo). */
create or replace function public.purge_household(p_household text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare t text;
begin
  foreach t in array public.household_tables() loop
    execute format('delete from public.%I where household_id = $1', t) using p_household;
  end loop;
  delete from public.households where id = p_household;
end $$;

/** Borrar el hogar entero del servidor: solo quien lo creó. */
create or replace function public.delete_household(p_household text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform public.require_user();
  if not exists (select 1 from public.members
                 where id = public.household_owner(p_household) and user_id = auth.uid()) then
    raise exception 'Solo quien creó el hogar puede borrarlo' using errcode = '42501';
  end if;
  perform public.purge_household(p_household);
end $$;

/**
 * Olvidarme: en cada hogar, si quedan otras personas con móvil, mi persona sale del hogar con el
 * nombre anonimizado (las tareas hechas siguen contando para el reparto, sin decir de quién) y
 * se borran mis ausencias, perfil, avisos y sugerencias; si no queda nadie más, el hogar entero.
 * Al final, mi usuario anónimo.
 */
create or replace function public.forget_me() returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_now text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  m record;
begin
  perform public.require_user();
  for m in select id, household_id from public.members where user_id = v_uid loop
    if not exists (select 1 from public.members
                   where household_id = m.household_id and id <> m.id
                     and user_id is not null and deleted_at is null) then
      perform public.purge_household(m.household_id);
    else
      update public.members
        set name = 'Persona que se fue', user_id = null, deleted_at = coalesce(deleted_at, v_now),
            updated_at = v_now, server_updated_at = clock_timestamp()
        where id = m.id;
      update public.absences set deleted_at = v_now, updated_at = v_now,
          server_updated_at = clock_timestamp()
        where member_id = m.id and deleted_at is null;
      update public.profiles set deleted_at = v_now, updated_at = v_now,
          server_updated_at = clock_timestamp()
        where id = m.id and deleted_at is null;
      update public.task_reminders set deleted_at = v_now, updated_at = v_now,
          server_updated_at = clock_timestamp()
        where member_id = m.id and deleted_at is null;
      delete from public.member_recovery where member_id = m.id;
      perform public.touch_household(m.household_id);
    end if;
  end loop;
  delete from public.push_tokens where user_id = v_uid;
  delete from public.feedback where user_id = v_uid;
  delete from public.invites where created_by = v_uid and used_at is null;
  delete from public.push_log where user_id = v_uid;
  delete from public.recovery_attempts where user_id = v_uid;
  if to_regclass('auth.users') is not null then
    execute 'delete from auth.users where id = $1' using v_uid;
  end if;
end $$;

/**
 * Plazos de conservación. Lo borrado hace más de 90 días se borra de verdad (si algo vivo aún lo
 * usa, se queda); las personas que salieron hace más de 90 días quedan anonimizadas; sugerencias,
 * 12 meses; invitaciones usadas o caducadas, 30 días; intentos y avisos, 1 día.
 * Devuelve cuántas filas ha borrado.
 */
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
  return v_total;
end $$;

revoke all on function public.household_tables(), public.purge_household(text),
  public.purge_expired() from public, anon, authenticated;
revoke all on function public.forget_me(), public.delete_household(text) from public, anon;
grant execute on function public.forget_me(), public.delete_household(text) to authenticated;

-- Tarea diaria si el servidor tiene pg_cron (Supabase lo ofrece); si no, la CI al desplegar.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'hogarin_purge';
    perform cron.schedule('hogarin_purge', '17 3 * * *', 'select public.purge_expired()');
  end if;
exception when others then
  raise notice 'Sin pg_cron: los plazos se aplican al desplegar (%).', sqlerrm;
end $$;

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
      and to_regprocedure('public.purge_expired()') is not null)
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
