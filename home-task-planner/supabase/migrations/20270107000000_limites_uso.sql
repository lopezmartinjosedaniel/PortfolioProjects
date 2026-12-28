-- Hogarín · quinta fase de seguridad (0.72, docs/seguridad.md, hallazgos 32 y 33). Sin pasos manuales.
-- 32 · record_usage limitaba a 3000 eventos por instalación y día, pero el id de instalación lo
--      elige el móvil: quien lo cambiara en cada envío llenaría la tabla. Ahora también 3000 por
--      usuario y día. El contador (usage_quota) solo guarda usuario, día y cuántos: no dice qué
--      eventos son ni con qué instalación, así que no une la cuenta con el análisis. Dura un día.
-- 33 · Crear hogares (register_household y restore_household) no tenía límite: como mucho 5
--      hogares nuevos al día por usuario. Volver a registrar uno que ya existe no cuenta.

create table if not exists public.usage_quota (
  user_id uuid not null,
  day date not null,
  n integer not null default 0,
  primary key (user_id, day)
);
alter table public.usage_quota enable row level security;
revoke all on public.usage_quota from anon, authenticated;

create table if not exists public.household_creations (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists household_creations_user on public.household_creations (user_id, at);
alter table public.household_creations enable row level security;
revoke all on public.household_creations from anon, authenticated;

create or replace function public.household_creation_limit() returns trigger
language plpgsql volatile security definer set search_path = public, pg_temp as $$
-- limites 0.72: 5 hogares nuevos al día por usuario.
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return new;
  end if;
  if (select count(*) from public.household_creations
      where user_id = v_user and at > now() - interval '1 day') >= 5 then
    raise exception 'Demasiados hogares nuevos hoy' using errcode = '54000';
  end if;
  insert into public.household_creations (user_id) values (v_user);
  return new;
end $$;
revoke all on function public.household_creation_limit() from public, anon, authenticated;
drop trigger if exists households_creation_limit on public.households;
create trigger households_creation_limit before insert on public.households
  for each row execute function public.household_creation_limit();

-- Envía hasta 200 eventos; como mucho 3000 por instalación y día y 3000 por usuario y día
-- (lo de más se descarta sin error, para que el móvil no reintente).
create or replace function public.record_usage(p_events jsonb) returns integer
language plpgsql volatile security definer set search_path = public, pg_temp as $$
-- limites 0.72: también por usuario.
declare
  v_user uuid := auth.uid();
  v_install uuid;
  v_today integer;
  v_mine integer;
  v_room integer;
  v_n integer;
begin
  if v_user is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 200 then
    raise exception 'Lote de eventos no válido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_events) = 0 then
    return 0;
  end if;
  v_install := (p_events -> 0 ->> 'install_id')::uuid;
  if exists (select 1 from jsonb_array_elements(p_events) e
             where (e ->> 'install_id')::uuid is distinct from v_install) then
    raise exception 'Un lote es de una sola instalación' using errcode = '22023';
  end if;
  select count(*) into v_today from public.usage_events
    where install_id = v_install and at > now() - interval '1 day';
  select coalesce(sum(n), 0) into v_mine from public.usage_quota
    where user_id = v_user and day >= current_date - 1;
  v_room := least(3000 - v_today, 3000 - v_mine);
  if v_room <= 0 then
    return 0;
  end if;
  insert into public.usage_events
    (install_id, session_id, at, name, screen, detail, app_version, os, theme, big_font, people)
  select v_install, (e ->> 'session_id')::uuid,
    least(greatest(coalesce((e ->> 'at')::timestamptz, now()), now() - interval '7 days'), now()),
    e ->> 'name', nullif(e ->> 'screen', ''), left(e ->> 'detail', 300), e ->> 'app_version',
    (e ->> 'os')::integer, e ->> 'theme', (e ->> 'big_font')::boolean, e ->> 'people'
  from jsonb_array_elements(p_events) e
  limit v_room;
  get diagnostics v_n = row_count;
  insert into public.usage_quota (user_id, day, n) values (v_user, current_date, v_n)
    on conflict (user_id, day) do update set n = usage_quota.n + excluded.n;
  return v_n;
end $$;
revoke all on function public.record_usage(jsonb) from public, anon;
grant execute on function public.record_usage(jsonb) to authenticated;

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
  -- Análisis de uso (0.70): 90 días.
  delete from public.usage_events where at < now() - interval '90 days';
  get diagnostics v_n = row_count; v_total := v_total + v_n;
  -- Contadores de los límites (0.72): solo hacen falta un día.
  delete from public.usage_quota where day < current_date - 1;
  delete from public.household_creations where at < now() - interval '1 day';
  return v_total;
end $$;

revoke all on function public.purge_expired() from public, anon, authenticated;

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
      and exists (select 1 from pg_trigger where tgname = 'households_creation_limit'))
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
