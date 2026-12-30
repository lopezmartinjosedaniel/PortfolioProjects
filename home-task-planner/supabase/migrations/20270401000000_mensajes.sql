-- Hogarín 0.104 · Mensajes del hogar (lienzo de UX 43, CH0–CH10).
--
-- · messages: un hilo por hogar para hablar de tareas y reparto sin dar el teléfono. Texto de 1
--   a 500 caracteres y, si se quiere, una tarea enlazada (task_id). Se sincroniza como las demás
--   tablas del hogar (sin acceso directo, solo sync_pull y sync_push), así que llega a los
--   móviles por el mismo aviso en tiempo real que ya había: no abre conexiones nuevas.
-- · household_settings.chat_days: null = mensajes apagados (CH0: apagado de entrada); 30, 90 o
--   365 = encendidos, con ese plazo de borrado (CH6). Solo lo cambia quien administra el hogar.
-- · Permisos (messages_who): cada persona escribe solo como ella misma; nadie edita mensajes;
--   cada persona borra los suyos y quien administra puede ocultar cualquiera (CH8). Al borrar,
--   el texto se vacía. Con los mensajes apagados no se aceptan nuevos. Como mucho 20 por
--   minuto y persona. Sin sesión (SQL Editor) se permite.
-- · purge_expired borra lo que pasa del plazo y forget_me borra los mensajes de quien se va (CH7).
--
-- Las versiones anteriores no conocen la tabla y la ignoran: no hace falta subir min_app.

create table if not exists public.messages (
  id text primary key,
  household_id text not null references public.households (id),
  member_id text not null references public.members (id),
  body text not null,
  task_id text references public.tasks (id),
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  deleted_by text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create index if not exists messages_sync on public.messages (household_id, server_updated_at);
create index if not exists messages_recent on public.messages (member_id, created_at);
alter table public.messages enable row level security;
revoke all on public.messages from public, anon, authenticated;

alter table public.messages drop constraint if exists messages_fields;
alter table public.messages add constraint messages_fields check (
  char_length(body) <= 500
  and (deleted_at is not null or char_length(btrim(body)) >= 1)
  and (deleted_by is null or deleted_by ~ '^[0-9A-Za-z-]{1,64}$'));

alter table public.household_settings add column if not exists chat_days integer;
alter table public.household_settings drop constraint if exists household_settings_chat_days;
alter table public.household_settings add constraint household_settings_chat_days
  check (chat_days is null or chat_days in (30, 90, 365));

/** Tablas que suben y bajan con sync_push / sync_pull, en orden de dependencias. */
create or replace function public.synced_tables() returns text[]
language sql immutable as $$
  select array['households', 'members', 'rooms', 'tasks', 'completions', 'completion_members',
    'task_reminders', 'routines', 'routine_tasks', 'absences', 'profiles', 'household_settings',
    'task_requests', 'plan_overrides', 'expenses', 'task_steps', 'task_skips', 'appliances',
    'extra_work', 'joint_accounts', 'messages']
$$;

/** Tablas del hogar en orden de borrado: primero las que apuntan a otras. */
create or replace function public.household_tables() returns text[]
language sql immutable set search_path = public, pg_temp as $$
  select array['messages', 'joint_accounts', 'extra_work', 'appliances', 'completion_members',
    'task_requests', 'plan_overrides', 'task_steps', 'task_skips', 'task_reminders',
    'routine_tasks', 'routines', 'push_tokens', 'member_recovery', 'feedback', 'expenses',
    'completions', 'absences', 'profiles', 'household_settings', 'invites', 'sync_events',
    'tasks', 'rooms', 'members']
$$;

drop trigger if exists messages_limits on public.messages;
create trigger messages_limits before insert or update on public.messages
  for each row execute function public.guard_row(20000);

drop trigger if exists messages_clamp_dates on public.messages;
create trigger messages_clamp_dates before insert or update on public.messages
  for each row execute function public.clamp_dates();

drop trigger if exists messages_same_household on public.messages;
create trigger messages_same_household before insert or update on public.messages
  for each row execute function public.same_household_refs('member_id', 'members', 'task_id', 'tasks');

/** ¿Tiene el hogar los mensajes encendidos? */
create or replace function public.chat_on(p_household text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select s.chat_days is not null from public.household_settings s
    where s.household_id = p_household and s.deleted_at is null
    order by s.updated_at desc limit 1), false)
$$;
revoke all on function public.chat_on(text) from public, anon, authenticated;

/**
 * CH8: cada persona escribe como ella misma y borra lo suyo; quien administra oculta cualquiera.
 * Nadie edita un mensaje. Lo no permitido no se aplica: en un cambio se queda lo que había y un
 * mensaje nuevo no se crea.
 */
create or replace function public.messages_who() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_me text;
begin
  if auth.uid() is null then
    return new;
  end if;
  select m.id into v_me from public.members m
  where m.household_id = new.household_id and m.user_id = auth.uid() and m.deleted_at is null
  limit 1;
  if v_me is null then
    return case when tg_op = 'UPDATE' then old else null end;
  end if;
  -- sync_push hace «insert … on conflict do update»: si ya existe, decide el disparador del cambio.
  if tg_op = 'INSERT' and exists (select 1 from public.messages where id = new.id) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.member_id <> v_me or new.deleted_at is not null or not public.chat_on(new.household_id)
       or (select count(*) from public.messages
           where member_id = v_me and server_updated_at > clock_timestamp() - interval '1 minute')
          >= 20 then
      return null;
    end if;
    new.deleted_by := null;
    return new;
  end if;
  -- Un cambio solo puede ser borrar: por quien lo escribió o por quien administra.
  if old.deleted_at is null and new.deleted_at is not null
     and (old.member_id = v_me or public.is_household_admin(new.household_id)) then
    new.member_id := old.member_id;
    new.task_id := old.task_id;
    new.created_at := old.created_at;
    new.body := '';
    new.deleted_by := v_me;
    return new;
  end if;
  return old;
end $$;
revoke all on function public.messages_who() from public, anon, authenticated;

drop trigger if exists messages_who on public.messages;
create trigger messages_who before insert or update on public.messages
  for each row execute function public.messages_who();

/** CH0 y CH6: encender, apagar o cambiar el plazo de los mensajes es de quien administra. */
create or replace function public.household_settings_chat() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or public.is_household_admin(new.household_id) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.chat_days := old.chat_days;
  else
    new.chat_days := null;
  end if;
  return new;
end $$;
revoke all on function public.household_settings_chat() from public, anon, authenticated;

drop trigger if exists household_settings_chat on public.household_settings;
create trigger household_settings_chat before insert or update on public.household_settings
  for each row execute function public.household_settings_chat();

/**
 * Plazos de conservación (seguridad 6) y, desde la 0.104, los mensajes del hogar.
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
  -- Hogares sin uso (sin uso 0.83, lienzo de UX 22, HA1–HA2): ningún móvil se ha conectado en
  -- 12 meses. Si un móvil vuelve, lo crea de nuevo desde lo que guarda (restore_household).
  for r in select h.id from public.households h
           left join public.household_activity a on a.household_id = h.id
           where coalesce(a.last_seen_at, h.server_updated_at) < now() - interval '12 months' loop
    perform public.purge_household(r.id, 'unused');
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
  -- Mensajes del hogar (mensajes 0.104, lienzo 43, CH6): pasado el plazo que eligió el hogar
  -- (90 días si no eligió) se vacían y se marcan borrados, para que los móviles también los
  -- quiten; a los 90 días de eso se borran de verdad con el resto de lo borrado.
  update public.messages m
    set body = '', deleted_at = to_char(clock_timestamp() at time zone 'utc',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        updated_at = to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        server_updated_at = clock_timestamp()
    where m.deleted_at is null
      and m.created_at < to_char((clock_timestamp() - make_interval(days => coalesce(
        (select s.chat_days from public.household_settings s
         where s.household_id = m.household_id and s.deleted_at is null
         order by s.updated_at desc limit 1), 90))) at time zone 'utc',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  -- Marcas de hogares borrados (sexta fase): solo un id; a los dos años ya no hacen falta.
  delete from public.household_tombstones where purged_at < now() - interval '24 months';
  return v_total;
end $$;
revoke all on function public.purge_expired() from public, anon, authenticated;

/** Borrar mis datos (0.66) y, desde la 0.104, mis mensajes del hogar. */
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
      -- Sus mensajes del hogar (mensajes 0.104, CH7): vacíos y borrados en todos los móviles.
      update public.messages set body = '', deleted_at = coalesce(deleted_at, v_now),
          deleted_by = m.id, updated_at = v_now, server_updated_at = clock_timestamp()
        where member_id = m.id and (deleted_at is null or body <> '');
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
revoke all on function public.forget_me() from public, anon;
grant execute on function public.forget_me() to authenticated;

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
      and exists (select 1 from pg_constraint where conname = 'household_settings_load_shares_size')),
    ('20270310000000_reportar_error.sql',
      exists (select 1 from col where t = 'feedback' and c = 'report')
      and exists (select 1 from pg_constraint where conname = 'feedback_report_shape')
      and to_regprocedure('public.send_feedback(text, text, text, text, text, jsonb, jsonb)') is not null),
    ('20270317000000_quien_puede.sql',
      exists (select 1 from col where t = 'tasks' and c = 'eligible_member_ids')
      and exists (select 1 from pg_constraint where conname = 'tasks_eligible_member_ids_list')),
    ('20270318000000_priorizar.sql',
      exists (select 1 from col where t = 'tasks' and c = 'prioritized_at')
      and exists (select 1 from pg_constraint where conname = 'tasks_prioritized_at_iso')),
    ('20270325000000_pagos_compartidos.sql',
      exists (select 1 from col where t = 'completions' and c = 'paid_split')
      and exists (select 1 from col where t = 'expenses' and c = 'paid_split')
      and to_regclass('public.joint_accounts') is not null
      and 'joint_accounts' = any (public.synced_tables())
      and exists (select 1 from pg_trigger where tgname = 'joint_accounts_who')),
    ('20270401000000_mensajes.sql',
      to_regclass('public.messages') is not null
      and 'messages' = any (public.synced_tables())
      and 'messages' = any (public.household_tables())
      and exists (select 1 from pg_trigger where tgname = 'messages_who')
      and exists (select 1 from pg_trigger where tgname = 'messages_same_household')
      and exists (select 1 from col where t = 'household_settings' and c = 'chat_days')
      and exists (select 1 from pg_trigger where tgname = 'household_settings_chat')
      and pg_get_functiondef('public.purge_expired()'::regprocedure) like '%mensajes 0.104%'
      and pg_get_functiondef('public.forget_me()'::regprocedure) like '%mensajes 0.104%')
  )
  select jsonb_build_object(
    -- Versión mínima de la app: las anteriores no entienden lo que hay en el servidor
    -- (0.8.0: pendientes del hogar y peticiones; 0.10.0: tareas puntuales, que una versión
    -- anterior repetiría cada día; 0.23.0: tareas encadenadas, que una versión anterior trataría
    -- como periódicas; 0.25.0: tareas en días concretos, que una versión anterior pondría
    -- cada N días; 0.102.0: gastos pagados entre varias personas, que una versión anterior
    -- apuntaría enteros a la primera y descuadraría el saldo del mes). Subirla cuando una
    -- migración lo necesite.
    'min_app', '0.102.0',
    'known', (select jsonb_agg(migration order by migration) from checks),
    'missing', coalesce((select jsonb_agg(migration order by migration) from checks where not ok),
      '[]'::jsonb))
$$;
