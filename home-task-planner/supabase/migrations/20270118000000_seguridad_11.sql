-- Decimocuarta fase de seguridad (0.90.3, sin pasos manuales).
--
-- 1. (Alta) Las fechas de las filas sincronizadas eran texto sin formato: el servidor solo pedía,
--    en las ausencias, que el fin fuera ≥ el inicio, comparando texto. Una ausencia con el fin
--    «zzzz» pasaba y dejaba la app colgada (bucle sin fin) en todos los móviles del hogar, también
--    en las versiones anteriores. Ahora cada columna de día exige AAAA-MM-DD (años 2000–2199). Las
--    filas que ya estuvieran mal se arreglan: las fechas opcionales se vacían y las obligatorias
--    pasan a hoy, con la fila borrada (salvo las tareas, que se quedan).
-- 2. (Media) sync_push y sync_pull no tenían límite: un móvil del hogar (o una sesión robada)
--    podía llamarlas sin parar y, con cada envío, despertar a los demás móviles. Ahora, 240 por
--    minuto y persona cada una (la app hace muchas menos).
-- 3. (Baja) El nombre y el color de una persona no se comprobaban (hasta 4000 caracteres, color
--    cualquiera). Ahora el nombre se recorta a 120 y un color que no es #RRGGBB pasa a uno válido.

-- 1 · Fechas
do $$
declare
  r record;
  v_today text := to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_now text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_nullable boolean;
begin
  for r in select * from (values
  ('absences', 'start_date'),
  ('absences', 'end_date'),
  ('completions', 'done_on'),
  ('completions', 'prev_pinned_date'),
  ('completions', 'prev_postponed_until'),
  ('expenses', 'spent_on'),
  ('household_settings', 'auto_rebalanced_on'),
  ('members', 'seen_on'),
  ('plan_overrides', 'on_date'),
  ('task_skips', 'day'),
  ('tasks', 'start_date'),
  ('tasks', 'pinned_date'),
  ('tasks', 'postponed_until'),
  ('tasks', 'auto_on')
  ) as x(t, c) loop
    select is_nullable = 'YES' into v_nullable from information_schema.columns
    where table_schema = 'public' and table_name = r.t and column_name = r.c;
    if v_nullable then
      execute format('update public.%I set %I = null, updated_at = $1, server_updated_at = clock_timestamp() '
        'where %I !~ $2', r.t, r.c, r.c) using v_now, '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';
    else
      execute format('update public.%I set %I = $3, updated_at = $1, server_updated_at = clock_timestamp()%s '
        'where %I !~ $2', r.t, r.c, case when r.t = 'tasks' then '' else ', deleted_at = coalesce(deleted_at, $1)' end, r.c)
        using v_now, '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$', v_today;
    end if;
  end loop;
end $$;

alter table public.absences drop constraint if exists absences_start_date_day;
alter table public.absences add constraint absences_start_date_day
  check (start_date is null or start_date ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.absences drop constraint if exists absences_end_date_day;
alter table public.absences add constraint absences_end_date_day
  check (end_date is null or end_date ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.completions drop constraint if exists completions_done_on_day;
alter table public.completions add constraint completions_done_on_day
  check (done_on is null or done_on ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.completions drop constraint if exists completions_prev_pinned_date_day;
alter table public.completions add constraint completions_prev_pinned_date_day
  check (prev_pinned_date is null or prev_pinned_date ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.completions drop constraint if exists completions_prev_postponed_until_day;
alter table public.completions add constraint completions_prev_postponed_until_day
  check (prev_postponed_until is null or prev_postponed_until ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.expenses drop constraint if exists expenses_spent_on_day;
alter table public.expenses add constraint expenses_spent_on_day
  check (spent_on is null or spent_on ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.household_settings drop constraint if exists household_settings_auto_rebalanced_on_day;
alter table public.household_settings add constraint household_settings_auto_rebalanced_on_day
  check (auto_rebalanced_on is null or auto_rebalanced_on ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.members drop constraint if exists members_seen_on_day;
alter table public.members add constraint members_seen_on_day
  check (seen_on is null or seen_on ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.plan_overrides drop constraint if exists plan_overrides_on_date_day;
alter table public.plan_overrides add constraint plan_overrides_on_date_day
  check (on_date is null or on_date ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.task_skips drop constraint if exists task_skips_day_day;
alter table public.task_skips add constraint task_skips_day_day
  check (day is null or day ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.tasks drop constraint if exists tasks_start_date_day;
alter table public.tasks add constraint tasks_start_date_day
  check (start_date is null or start_date ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.tasks drop constraint if exists tasks_pinned_date_day;
alter table public.tasks add constraint tasks_pinned_date_day
  check (pinned_date is null or pinned_date ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.tasks drop constraint if exists tasks_postponed_until_day;
alter table public.tasks add constraint tasks_postponed_until_day
  check (postponed_until is null or postponed_until ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.tasks drop constraint if exists tasks_auto_on_day;
alter table public.tasks add constraint tasks_auto_on_day
  check (auto_on is null or auto_on ~ '^2[01][0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');

-- 2 · Límite de sincronizaciones
create table if not exists public.sync_rates (
  user_id uuid primary key,
  window_start timestamptz not null,
  pushes integer not null default 0,
  pulls integer not null default 0
);
alter table public.sync_rates enable row level security;
revoke all on public.sync_rates from public, anon, authenticated;

create or replace function public.sync_rate(p_kind text) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_window timestamptz := date_trunc('minute', now());
  v_pushes integer;
  v_pulls integer;
begin
  insert into public.sync_rates as s (user_id, window_start, pushes, pulls)
  values (auth.uid(), v_window, (p_kind = 'push')::integer, (p_kind = 'pull')::integer)
  on conflict (user_id) do update set
    pushes = case when s.window_start = excluded.window_start then s.pushes else 0 end + excluded.pushes,
    pulls = case when s.window_start = excluded.window_start then s.pulls else 0 end + excluded.pulls,
    window_start = excluded.window_start
  returning pushes, pulls into v_pushes, v_pulls;
  if greatest(v_pushes, v_pulls) > 240 then
    raise exception 'Demasiadas sincronizaciones seguidas. Prueba dentro de un minuto'
      using errcode = '54000';
  end if;
end $$;
revoke execute on function public.sync_rate(text) from public, anon, authenticated;

-- 3 · Nombre y color de cada persona (vale para todas las funciones que las crean o cambian)
create or replace function public.members_sane() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.name is null or btrim(new.name) = '' then
    new.name := 'Persona';
  elsif char_length(new.name) > 120 then
    new.name := left(new.name, 120);
  end if;
  if new.color is null or new.color !~ '^#[0-9A-Fa-f]{6}$' then
    new.color := '#3B5BA9';
  end if;
  return new;
end $$;
revoke execute on function public.members_sane() from public, anon, authenticated;
drop trigger if exists members_sane on public.members;
create trigger members_sane before insert or update on public.members
  for each row execute function public.members_sane();

CREATE OR REPLACE FUNCTION public.sync_pull(p_household text, p_cursor timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user uuid := public.require_user();
  v_since timestamptz := coalesce(p_cursor - interval '5 seconds', '-infinity');
  v_rows jsonb := '[]';
  v_cursor timestamptz := p_cursor;
  v_table text;
  v_part jsonb;
  v_max timestamptz;
  v_hidden boolean;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  -- seguridad 0.90.3: como mucho 240 por minuto y persona.
  perform public.sync_rate('pull');
  -- Última conexión de un móvil del hogar (sin uso 0.83), como mucho una escritura al día.
  insert into public.household_activity (household_id, last_seen_at) values (p_household, now())
  on conflict (household_id) do update set last_seen_at = excluded.last_seen_at
    where public.household_activity.last_seen_at < now() - interval '1 day';
  -- conexión 0.89: el día (no la hora) en que cada persona sincronizó por última vez, para que
  -- las demás sepan si ve lo último. Solo cambia server_updated_at (no updated_at), así no pisa
  -- cambios de la persona; como mucho una escritura al día, y nada si lo ha ocultado.
  update public.members set seen_on = to_char(now() at time zone 'utc', 'YYYY-MM-DD'),
    server_updated_at = clock_timestamp()
  where household_id = p_household and user_id = v_user and deleted_at is null
    and seen_hidden = 0 and seen_on is distinct from to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_hidden := exists (select 1 from public.members where household_id = p_household
    and user_id = v_user and deleted_at is null and seen_hidden = 1);
  foreach v_table in array public.synced_tables()
  loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %1$L, ''row'', to_jsonb(t))), ''[]''), '
      'max(t.server_updated_at) '
      'from public.%1$I t where t.%2$I = $1 and t.server_updated_at > $2',
      v_table, case when v_table = 'households' then 'id' else 'household_id' end)
    into v_part, v_max
    using p_household, v_since;
    -- seguridad 0.90.1: quien oculta su conexión tampoco recibe la de los demás.
    if v_table = 'members' and v_hidden then
      select coalesce(jsonb_agg(case when (r -> 'row' ->> 'user_id') is distinct from v_user::text
        then jsonb_set(r, '{row,seen_on}', 'null'::jsonb) else r end), '[]')
      into v_part from jsonb_array_elements(v_part) r;
    end if;
    v_rows := v_rows || v_part;
    if v_max is not null and (v_cursor is null or v_max > v_cursor) then
      v_cursor := v_max;
    end if;
  end loop;
  return jsonb_build_object('rows', v_rows, 'cursor', v_cursor);
end $function$;

CREATE OR REPLACE FUNCTION public.sync_push(p_rows jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- lote 0.64: como mucho 500 filas y 2 MB por envío.
-- conexión 0.89 / seguridad 0.90.1: seen_hidden solo lo cambia cada persona en su fila.
-- seguridad 0.58: personas y hogar solo los cambia quien puede; fechas del futuro recortadas;
-- en «quién la hizo» solo personas del hogar.
declare
  v_item jsonb;
  v_table text;
  v_row jsonb;
  v_household text;
  v_cols text;
  v_touched text[] := '{}';
  v_now text;
  v_old members;
  v_allowed boolean;
begin
  -- seguridad 0.90.3: como mucho 240 por minuto y persona.
  perform public.sync_rate('push');
  perform public.require_user();
  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Envío no válido' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 500 or octet_length(p_rows::text) > 2097152 then
    raise exception 'Envío demasiado grande' using errcode = '54000';
  end if;
  for v_item in select * from jsonb_array_elements(p_rows) loop
    v_table := v_item ->> 'table';
    v_row := (v_item -> 'row') || jsonb_build_object('server_updated_at', clock_timestamp());
    v_now := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
    -- Una fecha muy en el futuro haría la fila imposible de cambiar por nadie más (gana el
    -- último cambio): se deja en ahora.
    if v_row ->> 'updated_at' > to_char((clock_timestamp() + interval '1 day') at time zone 'utc',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') then
      v_row := v_row || jsonb_build_object('updated_at', v_now);
    end if;

    if not v_table = any (public.synced_tables()) then
      raise exception 'Tabla no sincronizable: %', v_table using errcode = '42501';
    elsif v_table = 'completion_members' then
      select household_id into v_household from completions where id = v_row ->> 'completion_id';
    elsif v_table = 'households' then
      v_household := v_row ->> 'id';
    else
      v_household := v_row ->> 'household_id';
    end if;
    if v_household is null or not public.is_member(v_household) then
      raise exception 'No perteneces a este hogar' using errcode = '42501';
    end if;
    -- Los ajustes y el perfil usan como id el del hogar y el de la persona.
    if v_table = 'household_settings' and v_row ->> 'id' <> v_household then
      raise exception 'Ajustes de otro hogar' using errcode = '42501';
    end if;
    if v_table = 'profiles' and not exists (
      select 1 from members where id = v_row ->> 'id' and household_id = v_household) then
      raise exception 'Perfil de otra persona' using errcode = '42501';
    end if;

    if v_table = 'households' then
      -- Borrar (o recuperar) el hogar entero solo lo hace quien lo creó.
      if (v_row ->> 'deleted_at') is distinct from
           (select deleted_at from households where id = v_household)
         and not exists (select 1 from members where id = public.household_owner(v_household)
                         and user_id = auth.uid()) then
        update households set updated_at = greatest(v_now, v_row ->> 'updated_at'),
          server_updated_at = clock_timestamp()
        where id = v_household;
      else
        update households set name = v_row ->> 'name', updated_at = v_row ->> 'updated_at',
          deleted_at = v_row ->> 'deleted_at', server_updated_at = clock_timestamp()
        where id = v_household and updated_at < v_row ->> 'updated_at';
      end if;
    elsif v_table = 'members' then
      -- Las personas solo se crean al registrar el hogar o aceptar una invitación. Cada cual
      -- cambia su propia fila (nombre, color, salir del hogar); las de los demás, solo un admin,
      -- y a quien creó el hogar no lo saca nadie más (si no, otra persona pasaría a ser la
      -- dueña y admin). Si no puede, la fila buena se vuelve a marcar como nueva para que el
      -- móvil que lo intentó la baje y deshaga su cambio.
      select * into v_old from members where id = v_row ->> 'id' and household_id = v_household;
      if found then
        v_allowed := v_old.user_id is not distinct from auth.uid()
          or (public.is_household_admin(v_household)
              and v_old.id is distinct from public.household_owner(v_household));
        -- seguridad 0.90.1: ocultar el día de la conexión lo decide solo cada persona y no se
        -- pierde aunque otra persona haya editado su fila después (última escritura gana).
        if v_row ? 'seen_hidden' and v_old.user_id is not distinct from auth.uid()
           and (v_row ->> 'seen_hidden') in ('0', '1')
           and v_old.seen_hidden <> (v_row ->> 'seen_hidden')::integer then
          update members set seen_hidden = (v_row ->> 'seen_hidden')::integer,
            seen_on = case when v_row ->> 'seen_hidden' = '1' then null else seen_on end,
            server_updated_at = clock_timestamp()
          where id = v_old.id;
        end if;
        if v_allowed then
          update members set name = v_row ->> 'name', color = v_row ->> 'color', -- (normaliza members_sane)
            default_reminder_minutes = case when v_row ? 'default_reminder_minutes'
              then (v_row ->> 'default_reminder_minutes')::integer else default_reminder_minutes end,
            -- conexión 0.89: ocultar el día de la última conexión lo decide solo cada persona
            -- (una versión anterior no lo manda y no lo cambia); al ocultarlo, se borra.
            updated_at = v_row ->> 'updated_at', deleted_at = v_row ->> 'deleted_at',
            server_updated_at = clock_timestamp()
          where id = v_row ->> 'id' and household_id = v_household
            and updated_at < v_row ->> 'updated_at';
        else
          update members set updated_at = greatest(v_now, v_row ->> 'updated_at'),
            server_updated_at = clock_timestamp()
          where id = v_old.id;
        end if;
      end if;
    elsif v_table = 'completion_members' then
      -- Solo personas de este hogar.
      insert into completion_members (completion_id, member_id, household_id)
      select v_row ->> 'completion_id', m.id, v_household
      from members m where m.id = v_row ->> 'member_id' and m.household_id = v_household
      on conflict do nothing;
    else
      select string_agg(format('%I = excluded.%I', column_name, column_name), ', ')
      into v_cols
      from information_schema.columns
      where table_schema = 'public' and table_name = v_table
        and column_name not in ('id', 'household_id')
        -- Solo lo que manda el móvil: una versión antigua no conoce las columnas nuevas y no
        -- debe borrarlas (pendientes D5).
        and v_row ? column_name;
      execute format(
        'insert into public.%1$I select * from jsonb_populate_record(null::public.%1$I, $1) '
        'on conflict (id) do update set %2$s '
        'where %1$I.household_id = excluded.household_id and %1$I.updated_at < excluded.updated_at',
        v_table, v_cols)
      using v_row;
    end if;

    if not v_household = any (v_touched) then
      v_touched := v_touched || v_household;
    end if;
  end loop;
  perform public.touch_household(h) from unnest(v_touched) as h;
end $function$;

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
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.90.3%')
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
