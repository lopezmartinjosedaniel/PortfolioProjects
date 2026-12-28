-- Decimoquinta fase de seguridad (0.90.4): lo encontrado en las pruebas de rendimiento con un
-- hogar en los límites (6 personas, 3000 tareas, 200 habitaciones y rutinas, 100.000 registros).
-- 1. Bajada por páginas (sync_pull_page).
-- 2. Máximo de filas por hogar en las tablas que crecían sin límite (registros, saltos,
--    peticiones, planes, ausencias, avisos, tareas de rutinas), comprobado una vez por envío.
-- 3. Máximo de 6 personas por hogar también en el servidor.

-- Bajada por páginas (0.90.4). sync_pull devolvía el hogar entero de una vez: con un hogar en los
-- límites (3000 tareas, 100.000 registros) eran 4,5 s y 68 MB, cerca del límite de tiempo de
-- Supabase, y cualquiera del hogar podía pedirlo una y otra vez. sync_pull_page da como mucho
-- p_limit filas (100–5000) en el orden de las tablas y, dentro de cada una, por
-- (server_updated_at, clave); «next» dice dónde seguir. sync_pull se queda para las versiones
-- anteriores de la app.
create or replace function public.sync_pull_page(p_household text, p_cursor timestamptz,
  p_page jsonb, p_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.require_user();
  v_since timestamptz := coalesce(p_cursor - interval '5 seconds', '-infinity');
  v_limit integer := least(greatest(coalesce(p_limit, 1000), 100), 5000);
  v_tables text[] := public.synced_tables();
  v_start integer := 1;
  v_after_ts timestamptz;
  v_after_key text;
  v_rows jsonb := '[]';
  v_part jsonb;
  v_max timestamptz;
  v_cursor timestamptz := p_cursor;
  v_left integer;
  v_got integer;
  v_last jsonb;
  v_key text;
  v_hidden boolean;
  v_next jsonb := null;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  perform public.sync_rate('pull');
  if p_page is not null then
    if jsonb_typeof(p_page) <> 'object' or (p_page ->> 't') !~ '^[0-9]{1,2}$' then
      raise exception 'Página no válida' using errcode = '22023';
    end if;
    v_start := (p_page ->> 't')::integer;
    v_after_ts := (p_page ->> 'ts')::timestamptz;
    v_after_key := p_page ->> 'k';
    if v_start < 1 or v_start > array_length(v_tables, 1) then
      raise exception 'Página no válida' using errcode = '22023';
    end if;
  else
    -- Solo en la primera página: última conexión del hogar y de la persona (como sync_pull).
    insert into public.household_activity (household_id, last_seen_at) values (p_household, now())
    on conflict (household_id) do update set last_seen_at = excluded.last_seen_at
      where public.household_activity.last_seen_at < now() - interval '1 day';
    update public.members set seen_on = to_char(now() at time zone 'utc', 'YYYY-MM-DD'),
      server_updated_at = clock_timestamp()
    where household_id = p_household and user_id = v_user and deleted_at is null
      and seen_hidden = 0 and seen_on is distinct from to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  end if;
  v_hidden := exists (select 1 from public.members where household_id = p_household
    and user_id = v_user and deleted_at is null and seen_hidden = 1);
  for i in v_start .. array_length(v_tables, 1) loop
    v_left := v_limit - jsonb_array_length(v_rows);
    exit when v_left <= 0;
    v_key := case when v_tables[i] = 'completion_members' then $k$t.completion_id || '|' || t.member_id$k$
      else 't.id' end;
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %1$L, ''row'', to_jsonb(q) - ''_k'', ''k'', q._k) '
      '  order by q.server_updated_at, q._k), ''[]''), max(q.server_updated_at) '
      'from (select t.*, %3$s as _k from public.%1$I t where t.%2$I = $1 and t.server_updated_at > $2 '
      '  and ($3::timestamptz is null or (t.server_updated_at, %3$s) > ($3, $4)) '
      '  order by t.server_updated_at, %3$s limit $5) q',
      v_tables[i], case when v_tables[i] = 'households' then 'id' else 'household_id' end, v_key)
    into v_part, v_max
    using p_household, v_since, case when i = v_start then v_after_ts end,
      case when i = v_start then v_after_key end, v_left;
    v_got := jsonb_array_length(v_part);
    if v_got > 0 then
      v_last := v_part -> (v_got - 1);
      if v_got = v_left then
        v_next := jsonb_build_object('t', i, 'ts', v_max, 'k', v_last ->> 'k');
      end if;
      select jsonb_agg(case
          when v_tables[i] = 'members' and v_hidden
            and (r -> 'row' ->> 'user_id') is distinct from v_user::text
          then jsonb_build_object('table', r ->> 'table', 'row', jsonb_set(r -> 'row', '{seen_on}', 'null'::jsonb))
          else jsonb_build_object('table', r ->> 'table', 'row', r -> 'row') end)
      into v_part from jsonb_array_elements(v_part) r;
      v_rows := v_rows || v_part;
      if v_cursor is null or v_max > v_cursor then
        v_cursor := v_max;
      end if;
    end if;
    exit when v_next is not null;
  end loop;
  return jsonb_build_object('rows', v_rows, 'cursor', v_cursor, 'next', v_next);
end $$;
revoke execute on function public.sync_pull_page(text, timestamptz, jsonb, integer) from public, anon;
grant execute on function public.sync_pull_page(text, timestamptz, jsonb, integer) to authenticated;

-- Índices para recorrer cada tabla por (server_updated_at, clave).
do $$
declare t text;
begin
  foreach t in array public.synced_tables() loop
    execute format('create index if not exists %I on public.%I (%s, server_updated_at, %s)',
      t || '_sync_page', t, case when t = 'households' then 'id' else 'household_id' end,
      case when t = 'completion_members' then 'completion_id, member_id' else 'id' end);
    if t <> 'households' then
      execute format('drop index if exists public.%I', t || '_sync');
    end if;
  end loop;
end $$;

-- Como mucho 6 personas por hogar (requisito no funcional; antes solo lo comprobaba la app).
drop trigger if exists members_limits on public.members;
create trigger members_limits before insert or update on public.members
  for each row execute function public.guard_row('6');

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
  v_tables text[] := '{}';
  v_cap record;
  v_count bigint;
begin
  -- seguridad 0.90.3: como mucho 240 por minuto y persona. seguridad 0.90.4: topes por envío.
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
    if not v_table = any (v_tables) then
      v_tables := v_tables || v_table;
    end if;
  end loop;
  -- seguridad 0.90.4: máximo de filas por hogar en las tablas que crecen con el uso (una vez por
  -- envío: contar en cada fila sería lento con cientos de miles de registros).
  for v_cap in select * from (values ('completions', 200000), ('completion_members', 400000),
      ('task_skips', 100000), ('task_requests', 20000), ('plan_overrides', 20000),
      ('absences', 2000), ('task_reminders', 20000), ('routine_tasks', 20000)) as c(t, n)
    where c.t = any (v_tables)
  loop
    foreach v_household in array v_touched loop
      execute format('select count(*) from public.%I where household_id = $1%s', v_cap.t,
        case when v_cap.t = 'completion_members' then '' else ' and deleted_at is null' end)
      into v_count using v_household;
      if v_count > v_cap.n then
        raise exception 'El hogar ya tiene el máximo de filas en %', v_cap.t using errcode = '54000';
      end if;
    end loop;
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
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.90.3%'),
    ('20270119000000_seguridad_12.sql',
      to_regprocedure('public.sync_pull_page(text, timestamp with time zone, jsonb, integer)') is not null
      and to_regclass('public.completions_sync_page') is not null
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%seguridad 0.90.4%'
      and exists (select 1 from pg_trigger where tgname = 'members_limits'
        and pg_get_triggerdef(oid) like '%guard_row(''6'')%'))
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
