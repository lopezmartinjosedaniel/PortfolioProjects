-- Hogarín · análisis de uso (0.70, aprobado en el lienzo, sección 9; docs/cumplimiento.md).
-- Eventos anónimos que solo envían los móviles con permiso: sin cuenta, nombres ni textos del hogar.
-- Id de instalación aleatorio que el móvil cambia cada 90 días; se borran a los 90 días.
-- Solo los operadores (tabla app_operators, alta con el workflow «Hogarín · operador») ven el panel.

create table if not exists public.usage_events (
  id bigserial primary key,
  install_id uuid not null,
  session_id uuid not null,
  at timestamptz not null default now(),
  name text not null check (name ~ '^[a-z0-9_.]{1,48}$'),
  screen text check (screen is null or screen ~ '^[a-z0-9_/\[\]-]{1,80}$'),
  detail text check (detail is null or char_length(detail) <= 300),
  app_version text check (app_version is null or app_version ~ '^[0-9.]{1,16}$'),
  os integer check (os is null or os between 1 and 99),
  theme text check (theme is null or theme in ('light', 'dark', 'black')),
  big_font boolean,
  people text check (people is null or people in ('1', '2', '3+'))
);
create index if not exists usage_events_at on public.usage_events (at);
create index if not exists usage_events_install on public.usage_events (install_id, at);
alter table public.usage_events enable row level security;
revoke all on public.usage_events from anon, authenticated;

create table if not exists public.app_operators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.app_operators enable row level security;
revoke all on public.app_operators from anon, authenticated;

-- Envía hasta 200 eventos; como mucho 3000 por instalación y día (lo de más se descarta).
create or replace function public.record_usage(p_events jsonb) returns integer
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_install uuid;
  v_today integer;
  v_n integer;
begin
  if auth.uid() is null then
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
  if v_today >= 3000 then
    return 0;
  end if;
  insert into public.usage_events
    (install_id, session_id, at, name, screen, detail, app_version, os, theme, big_font, people)
  select v_install, (e ->> 'session_id')::uuid,
    least(greatest(coalesce((e ->> 'at')::timestamptz, now()), now() - interval '7 days'), now()),
    e ->> 'name', nullif(e ->> 'screen', ''), left(e ->> 'detail', 300), e ->> 'app_version',
    (e ->> 'os')::integer, e ->> 'theme', (e ->> 'big_font')::boolean, e ->> 'people'
  from jsonb_array_elements(p_events) e
  limit 3000 - v_today;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create or replace function public.is_operator() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.app_operators where user_id = auth.uid());
$$;

create or replace function public.require_operator() returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_operator() then
    raise exception 'Solo para operadores' using errcode = '42501';
  end if;
end $$;

-- Resumen: activos (y los del periodo anterior), sesiones, tareas hechas, retención D1/D7/D30
-- (instalaciones vistas por primera vez en los últimos 90 días que vuelven N días o más después),
-- versiones y ajustes (último evento de cada instalación del periodo).
create or replace function public.usage_summary(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_from timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90));
  v_prev timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90) * 2);
  v_out jsonb;
begin
  perform public.require_operator();
  with cur as (select * from public.usage_events where at >= v_from),
  last_ev as (
    select install_id,
      (array_agg(app_version order by at desc) filter (where app_version is not null))[1] as app_version,
      (array_agg(theme order by at desc) filter (where theme is not null))[1] as theme,
      (array_agg(big_font order by at desc) filter (where big_font is not null))[1] as big_font,
      (array_agg(people order by at desc) filter (where people is not null))[1] as people
    from cur group by install_id
  ),
  firsts as (
    select install_id, min(at) as first_at, max(at) as last_at
    from public.usage_events group by install_id
  ),
  ret as (
    select n, count(*) filter (where f.last_at >= f.first_at + make_interval(days => n)) as back,
      count(*) filter (where f.first_at <= now() - make_interval(days => n)) as base
    from firsts f cross join (values (1), (7), (30)) v(n)
    where f.first_at >= now() - interval '90 days'
    group by n
  )
  select jsonb_build_object(
    'active', (select count(distinct install_id) from cur),
    'active_prev', (select count(distinct install_id) from public.usage_events
                    where at >= v_prev and at < v_from),
    'sessions', (select count(distinct session_id) from cur),
    'events', (select count(*) from cur),
    'tasks_done', (select count(*) from cur where name = 'tarea.hecha'),
    'tasks_done_prev', (select count(*) from public.usage_events
                        where name = 'tarea.hecha' and at >= v_prev and at < v_from),
    'retention', coalesce((select jsonb_object_agg('d' || n,
        case when base = 0 then null else round(back::numeric * 100 / base) end) from ret), '{}'),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('v', app_version, 'n', n) order by n desc)
        from (select coalesce(app_version, '?') as app_version, count(*) as n
              from last_ev group by 1) x), '[]'),
    'dark', (select count(*) filter (where theme in ('dark', 'black')) from last_ev),
    'big_font', (select count(*) filter (where big_font) from last_ev),
    'shared', (select count(*) filter (where people in ('2', '3+')) from last_ev),
    'installs', (select count(*) from last_ev)
  ) into v_out;
  return v_out;
end $$;

-- Recorridos: las secuencias de 3 eventos seguidos de una sesión más repetidas, y las pantallas.
create or replace function public.usage_journeys(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_from timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90));
  v_out jsonb;
begin
  perform public.require_operator();
  with ev as (
    select session_id, coalesce(case when name = 'pantalla' then screen end, name) as step, at
    from public.usage_events where at >= v_from and name <> 'error'
  ),
  seq as (
    select session_id,
      lag(step, 2) over w as a, lag(step) over w as b, step as c
    from ev window w as (partition by session_id order by at)
  ),
  paths as (
    select a || ' → ' || b || ' → ' || c as path, count(distinct session_id) as n
    from seq where a is not null and not (a = b and b = c)
    group by 1 order by 2 desc limit 10
  ),
  screens as (
    select screen, count(*) as n from public.usage_events
    where at >= v_from and name = 'pantalla' and screen is not null
    group by 1 order by 2 desc limit 10
  )
  select jsonb_build_object(
    'sessions', (select count(distinct session_id) from ev),
    'paths', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'n', n) order by n desc) from paths), '[]'),
    'screens', coalesce((select jsonb_agg(jsonb_build_object('screen', screen, 'n', n) order by n desc) from screens), '[]')
  ) into v_out;
  return v_out;
end $$;

-- Funnel: instalaciones que hacen cada paso después del anterior (en orden, dentro del periodo).
create or replace function public.usage_funnel(p_steps text[], p_days integer) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_from timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90));
  v_out jsonb := '[]';
  v_n integer;
  v_step text;
begin
  perform public.require_operator();
  if p_steps is null or cardinality(p_steps) < 2 or cardinality(p_steps) > 10 then
    raise exception 'Entre 2 y 10 pasos' using errcode = '22023';
  end if;
  create temp table if not exists funnel_reach (install_id uuid primary key, t timestamptz)
    on commit drop;
  truncate funnel_reach;
  foreach v_step in array p_steps loop
    if (select count(*) from funnel_reach) = 0 and v_out = '[]'::jsonb then
      insert into funnel_reach
        select install_id, min(at) from public.usage_events
        where at >= v_from and name = v_step group by install_id;
    else
      update funnel_reach f set t = (
        select min(e.at) from public.usage_events e
        where e.install_id = f.install_id and e.name = v_step and e.at >= f.t);
      delete from funnel_reach where t is null;
    end if;
    select count(*) into v_n from funnel_reach;
    v_out := v_out || jsonb_build_array(jsonb_build_object('step', v_step, 'n', v_n));
  end loop;
  return v_out;
end $$;

-- Errores agrupados por mensaje (primera línea), versión y pantalla.
create or replace function public.usage_errors(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_from timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90));
begin
  perform public.require_operator();
  return coalesce((
    select jsonb_agg(jsonb_build_object('message', message, 'version', version, 'screen', screen,
        'level', level, 'n', n, 'installs', installs, 'last', last, 'sample', sample) order by n desc)
    from (
      select split_part(coalesce(detail, '?'), E'\n', 1) as message,
        coalesce(app_version, '?') as version, coalesce(screen, '?') as screen, name as level,
        count(*) as n, count(distinct install_id) as installs, max(at) as last,
        (array_agg(detail order by at desc))[1] as sample
      from public.usage_events
      where at >= v_from and name in ('error', 'aviso')
      group by 1, 2, 3, 4
      order by count(*) desc
      limit 50
    ) x), '[]');
end $$;

revoke all on function public.record_usage(jsonb), public.is_operator(), public.require_operator(),
  public.usage_summary(integer), public.usage_journeys(integer), public.usage_funnel(text[], integer),
  public.usage_errors(integer) from public, anon;
revoke all on function public.require_operator() from authenticated;
grant execute on function public.record_usage(jsonb), public.is_operator(),
  public.usage_summary(integer), public.usage_journeys(integer), public.usage_funnel(text[], integer),
  public.usage_errors(integer) to authenticated;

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
    ('20270104000000_uso.sql', to_regprocedure('public.usage_summary(integer)') is not null)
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
