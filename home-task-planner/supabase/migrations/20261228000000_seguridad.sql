-- Hogarín · seguridad (0.58). Tras la auditoría de la fase de seguridad:
-- 1. sync_push: cada cual cambia su propia persona; las demás, solo un admin, y a quien creó el
--    hogar no lo saca nadie más. Borrar el hogar, solo quien lo creó. Fechas del futuro (que
--    bloquearían la fila) se recortan y «quién la hizo» solo acepta personas del hogar.
-- 2. create_invite: pasar a otra persona a un móvil nuevo, solo un admin (a quien creó el hogar,
--    solo ella misma); máximo 20 invitaciones por hora.
-- 3. search_path con pg_temp al final y sin permiso de ejecución por defecto en funciones nuevas.

create or replace function public.sync_push(p_rows jsonb) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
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

-- «Nuevo móvil» y «Darle la app» pasan la identidad de una persona a otro móvil: quien acepta la
-- invitación pasa a ser esa persona. Para uno mismo vale siempre; para otra persona, solo un
-- admin, y para quien creó el hogar, solo ella. Además, máximo 20 invitaciones por hora.
create or replace function public.create_invite(p_household text, p_member text default null)
returns text
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
-- seguridad 0.58
declare
  v_user uuid := public.require_user();
  v_token text := encode(extensions.gen_random_bytes(16), 'hex');
  v_target members;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if p_member is not null then
    select * into v_target from members
    where id = p_member and household_id = p_household and deleted_at is null;
    if not found then
      raise exception 'Esa persona no está en el hogar' using errcode = '42501';
    end if;
    if v_target.user_id is distinct from v_user and (
         not public.is_household_admin(p_household)
         or v_target.id = public.household_owner(p_household)) then
      raise exception 'Solo un admin puede pasar a otra persona a un móvil nuevo'
        using errcode = '42501';
    end if;
  end if;
  if (select count(*) from invites
      where created_by = v_user and expires_at > now() + interval '47 hours') >= 20 then
    raise exception 'Demasiadas invitaciones. Prueba dentro de una hora' using errcode = '54000';
  end if;
  insert into invites (token_hash, household_id, created_by, expires_at, member_id)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_household, v_user,
          now() + interval '48 hours', p_member);
  return v_token;
end $$;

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
      and pg_get_functiondef('public.create_invite(text, text)'::regprocedure) like '%seguridad 0.58%')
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

-- Las funciones nuevas no se pueden ejecutar por defecto: cada migración da permiso a quien toca.
alter default privileges in schema public revoke execute on functions from public, anon;

revoke all on function public.sync_push(jsonb), public.create_invite(text, text) from public, anon;
grant execute on function public.sync_push(jsonb), public.create_invite(text, text) to authenticated;
