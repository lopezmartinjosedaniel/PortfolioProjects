-- Hogarín · tamaño de cada envío (0.64, tercera fase de seguridad). sync_push acepta como mucho
-- 500 filas y 2 MB por llamada (la app manda lotes de 200): un cliente que no es la app no
-- puede bloquear el servidor con un envío enorme. El resto de sync_push no cambia.

create or replace function public.sync_push(p_rows jsonb) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
-- lote 0.64: como mucho 500 filas y 2 MB por envío.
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
        if v_allowed then
          update members set name = v_row ->> 'name', color = v_row ->> 'color',
            default_reminder_minutes = case when v_row ? 'default_reminder_minutes'
              then (v_row ->> 'default_reminder_minutes')::integer else default_reminder_minutes end,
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
      pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%lote 0.64%')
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

revoke all on function public.sync_push(jsonb) from public, anon;
grant execute on function public.sync_push(jsonb) to authenticated;
