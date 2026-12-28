-- Hogarín · límites (0.62, segunda fase de seguridad). Que ningún móvil (ni alguien con la
-- clave pública y una sesión anónima) pueda llenar el servidor ni mandar avisos sin parar:
-- 1. Filas de tamaño razonable: ningún texto de más de 4000 caracteres ni fila de más de 16 KB.
-- 2. Máximo de filas vivas por hogar en tareas, habitaciones, rutinas, pasos y gastos.
-- 3. Avisos push: como mucho 60 cada 10 minutos por persona.
-- La app nunca llega a estos límites (sus campos tienen longitud máxima y sus números son mucho
-- menores); solo paran a un cliente que no es la app.

create or replace function public.guard_row() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_row jsonb := to_jsonb(new);
  v_key text;
  v_val text;
  v_cap integer := coalesce(tg_argv[0]::integer, 0);
  v_count integer;
begin
  if octet_length(v_row::text) > 16384 then
    raise exception 'Fila demasiado grande en %', tg_table_name using errcode = '54000';
  end if;
  for v_key, v_val in select * from jsonb_each_text(v_row) loop
    if v_val is not null and char_length(v_val) > 4000 then
      raise exception 'Texto demasiado largo en %.%', tg_table_name, v_key using errcode = '54000';
    end if;
  end loop;
  if tg_op = 'INSERT' and v_cap > 0 and v_row ->> 'deleted_at' is null then
    -- sync_push hace «insert … on conflict do update»: si la fila ya existe, es un cambio.
    execute format('select case when exists (select 1 from public.%I where id = $2) then 0 else '
      '(select count(*) from public.%I where household_id = $1 and deleted_at is null) end',
      tg_table_name, tg_table_name) into v_count using v_row ->> 'household_id', v_row ->> 'id';
    if v_count >= v_cap then
      raise exception 'El hogar ya tiene el máximo de filas en %', tg_table_name
        using errcode = '54000';
    end if;
  end if;
  return new;
end $$;

-- Todas las tablas que sincronizan pasan por el control de tamaño; las que crecen a mano, además,
-- tienen un máximo por hogar (con mucho margen sobre un hogar real).
do $$
declare
  v_table text;
  v_cap integer;
begin
  foreach v_table in array public.synced_tables() loop
    v_cap := case v_table
      when 'tasks' then 3000 when 'rooms' then 200 when 'routines' then 200
      when 'task_steps' then 20000 when 'expenses' then 20000 else 0 end;
    execute format('drop trigger if exists %I on public.%I', v_table || '_limits', v_table);
    execute format('create trigger %I before insert or update on public.%I for each row '
      'execute function public.guard_row(%s)', v_table || '_limits', v_table, v_cap);
  end loop;
end $$;

-- Avisos push: registro de envíos para limitar la frecuencia (nadie lo lee desde la app).
create table if not exists public.push_log (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists push_log_user_at on public.push_log (user_id, at);
alter table public.push_log enable row level security;
revoke all on public.push_log from public, anon, authenticated;

create or replace function public.push_targets(p_household text, p_user uuid) returns setof text
language plpgsql volatile security definer set search_path = public, pg_temp as $$
-- límites 0.62: como mucho 60 avisos cada 10 minutos por persona.
begin
  if not exists (select 1 from public.members where household_id = p_household
                 and user_id = p_user and deleted_at is null) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if (select count(*) from public.push_log
      where user_id = p_user and at > now() - interval '10 minutes') >= 60 then
    raise exception 'Demasiados avisos seguidos' using errcode = '54000';
  end if;
  insert into public.push_log (user_id) values (p_user);
  delete from public.push_log where at < now() - interval '1 day';
  return query
    select t.token from public.push_tokens t
    join public.members m on m.id = t.member_id
    where t.household_id = p_household and m.deleted_at is null
      and m.user_id = t.user_id and t.user_id <> p_user;
end $$;
revoke all on function public.push_targets(text, uuid) from public, anon, authenticated;
grant execute on function public.push_targets(text, uuid) to service_role;
revoke all on function public.guard_row() from public, anon, authenticated;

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
      and exists (select 1 from pg_trigger where tgname = 'tasks_limits'))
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

-- Las funciones con permisos del dueño buscan también en pg_temp, pero al final: una tabla
-- temporal con el nombre de una real no puede suplantarla.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig,
      coalesce((select substr(c, length('search_path=') + 1) from unnest(p.proconfig) c
                where c like 'search_path=%'), 'public') as path
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
  loop
    if f.path not like '%pg_temp%' then
      execute format('alter function %s set search_path = %s, pg_temp', f.sig, f.path);
    end if;
  end loop;
end $$;
