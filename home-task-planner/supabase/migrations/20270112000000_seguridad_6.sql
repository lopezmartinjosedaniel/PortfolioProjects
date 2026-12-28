-- Hogarín · seguridad, sexta fase (0.87): solo medidas automáticas.
--
-- 1. Un hogar que borra quien lo creó (delete_household) o que caduca tras borrarlo no vuelve
--    al servidor desde el móvil de otra persona («hogar borrado por falta de uso», 0.83, solo
--    debe valer para los que nadie abrió en un año). purge_household deja una marca con el id
--    del hogar, el motivo y el id de persona de quien lo creó (ningún dato personal), y
--    restore_household la respeta. Las marcas se borran a los dos años.
-- 2. Fechas de las columnas nuevas del reparto con formato AAAA-MM-DD.

create table if not exists public.household_tombstones (
  household_id text primary key,
  reason text not null check (reason in ('deleted', 'unused')),
  owner_member_id text,
  purged_at timestamptz not null default now()
);
alter table public.household_tombstones enable row level security;
revoke all on public.household_tombstones from public, anon, authenticated;

drop function if exists public.purge_household(text);
create or replace function public.purge_household(p_household text, p_reason text default 'deleted')
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare t text;
begin
  if exists (select 1 from public.households where id = p_household) then
    insert into public.household_tombstones (household_id, reason, owner_member_id)
    values (p_household, case when p_reason = 'unused' then 'unused' else 'deleted' end,
            public.household_owner(p_household))
    on conflict (household_id) do update
      set reason = excluded.reason, owner_member_id = excluded.owner_member_id,
          purged_at = now();
  end if;
  foreach t in array public.household_tables() loop
    execute format('delete from public.%I where household_id = $1', t) using p_household;
  end loop;
  delete from public.household_activity where household_id = p_household;
  delete from public.households where id = p_household;
end $$;
revoke all on function public.purge_household(text, text) from public, anon, authenticated;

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
  -- Marcas de hogares borrados (sexta fase): solo un id; a los dos años ya no hacen falta.
  delete from public.household_tombstones where purged_at < now() - interval '24 months';
  return v_total;
end $$;

-- delete_household llama a purge_household(id): con el valor por defecto queda como «borrado».
create or replace function public.delete_household(p_household text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform public.require_user();
  if not exists (select 1 from public.members
                 where id = public.household_owner(p_household) and user_id = auth.uid()) then
    raise exception 'Solo quien creó el hogar puede borrarlo' using errcode = '42501';
  end if;
  perform public.purge_household(p_household, 'deleted');
end $$;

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
  -- Borrado a propósito por quien lo creó (o caducado tras borrarlo): no se vuelve a crear desde
  -- el móvil de otra persona. Quien lo creó sí puede, con su copia (sexta fase de seguridad).
  if exists (select 1 from household_tombstones
             where household_id = v_id and reason = 'deleted'
               and owner_member_id is distinct from p_me) then
    raise exception 'Quien creó este hogar lo borró del servidor' using errcode = '42501';
  end if;
  delete from household_tombstones where household_id = v_id;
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

revoke all on function public.purge_expired() from public, anon, authenticated;
revoke all on function public.restore_household(jsonb, jsonb, text, jsonb) from public, anon;
grant execute on function public.restore_household(jsonb, jsonb, text, jsonb) to authenticated;

alter table public.tasks drop constraint if exists tasks_auto_on_date;
alter table public.tasks add constraint tasks_auto_on_date
  check (auto_on is null or auto_on ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
alter table public.household_settings drop constraint if exists household_settings_auto_date;
alter table public.household_settings add constraint household_settings_auto_date
  check (auto_rebalanced_on is null or auto_rebalanced_on ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');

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
        like '%household_tombstones%')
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
