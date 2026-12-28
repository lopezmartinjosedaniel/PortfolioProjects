-- Hogarín 0.71 (D3): restaurar una copia cuando el servidor ya no tiene el hogar (se borró,
-- caducó o es otro servidor). Se vuelve a crear con todas sus personas de una vez: quien
-- restaura vuelve a ser su persona y las demás quedan sin móvil hasta que acepten una
-- invitación de «Nuevo móvil». De una vez porque el dueño es la persona más antigua: si se
-- añadieran una a una, quien restaura podría dejar de ser admin a mitad.
set search_path = public, pg_temp;

create or replace function public.restore_household(p_household jsonb, p_members jsonb, p_me text,
  p_admins jsonb default '[]')
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := public.require_user();
  v_id text := p_household ->> 'id';
  v_member jsonb;
begin
  if v_id is null or p_me is null or jsonb_typeof(p_members) is distinct from 'array' then
    raise exception 'La copia no tiene el formato esperado' using errcode = '22023';
  end if;
  if jsonb_array_length(p_members) > 50 then
    raise exception 'Demasiadas personas en la copia' using errcode = '54000';
  end if;
  if exists (select 1 from households where id = v_id) then
    if public.is_member(v_id) then return; end if;
    raise exception 'Este hogar ya existe' using errcode = '42501';
  end if;
  if not exists (select 1 from jsonb_array_elements(p_members) m
                 where m ->> 'id' = p_me and m ->> 'deleted_at' is null) then
    raise exception 'La copia no tiene el formato esperado' using errcode = '22023';
  end if;
  insert into households (id, name, created_at, updated_at, deleted_at)
  values (v_id, p_household ->> 'name', p_household ->> 'created_at',
          p_household ->> 'updated_at', null);
  for v_member in select * from jsonb_array_elements(p_members) loop
    if coalesce(trim(v_member ->> 'name'), '') = '' or v_member ->> 'id' is null then
      raise exception 'Falta el nombre' using errcode = '22023';
    end if;
    -- Las que se fueron también, para que el historial siga diciendo quién hizo cada cosa.
    insert into members (id, household_id, name, color, default_reminder_minutes, user_id,
                         created_at, updated_at, deleted_at)
    values (v_member ->> 'id', v_id, trim(v_member ->> 'name'), v_member ->> 'color',
            (v_member ->> 'default_reminder_minutes')::integer,
            case when v_member ->> 'id' = p_me then v_user end,
            v_member ->> 'created_at', v_member ->> 'updated_at', v_member ->> 'deleted_at');
  end loop;
  -- Los admins de la copia: un hogar nuevo los elige quien lo crea, y aquí quien lo crea de nuevo
  -- es quien restaura. El aviso para el disparador dura solo esta transacción.
  perform set_config('hogarin.restaurando', 'on', true);
  insert into household_settings (id, household_id, admin_member_ids, created_at, updated_at)
  select v_id, v_id, jsonb_agg(a)::text, p_household ->> 'created_at', '0000-00-00T00:00:00.000Z'
  from jsonb_array_elements_text(coalesce(p_admins, '[]'::jsonb)) a
  where a in (select m ->> 'id' from jsonb_array_elements(p_members) m)
  having count(*) > 0;
  perform set_config('hogarin.restaurando', 'off', true);
  perform public.touch_household(v_id);
end $$;

-- Al restaurar (y solo entonces) se respeta la lista de admins que trae la copia.
create or replace function public.household_settings_admins() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then return new; end if;
  if current_setting('hogarin.restaurando', true) = 'on' then return new; end if;
  if exists (select 1 from public.members
             where id = public.household_owner(new.household_id) and user_id = auth.uid()) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.admin_member_ids := old.admin_member_ids;
  else
    new.admin_member_ids := '[]';
  end if;
  return new;
end $$;
revoke all on function public.household_settings_admins() from public, anon, authenticated;

create or replace function public.create_invite(p_household text, p_member text default null)
returns text
language plpgsql volatile security definer set search_path = public, extensions, pg_temp as $$
-- seguridad 0.58 · restaurar 0.71: a quien creó el hogar, si no tiene móvil (tras restaurar una
-- copia), la puede invitar un admin; si lo tiene, solo ella.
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
         or (v_target.id = public.household_owner(p_household) and v_target.user_id is not null)) then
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

revoke all on function public.restore_household(jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function public.restore_household(jsonb, jsonb, text, jsonb) to authenticated;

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
      and pg_get_functiondef('public.create_invite(text, text)'::regprocedure) like '%restaurar 0.71%')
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
