-- Hogarín · seguridad, séptima fase (0.88): solo medidas automáticas.
--
-- Algunas tablas apuntan a tareas o personas con una clave ajena (pasos, peticiones, gastos,
-- planes, saltos...), pero la clave no miraba el hogar: alguien que conociera el id de una tarea
-- o persona de otro hogar (por ejemplo, porque vivió allí) podía guardar en el suyo una fila que
-- apuntara a ella. Con eso, borrar aquel hogar fallaba por la clave ajena: ni su dueño podía
-- borrarlo ni el borrado de lo caducado (purge_expired) terminaba, para nadie.
--
-- 1. Un disparador en cada una de esas columnas exige que lo apuntado sea del mismo hogar.
-- 2. purge_household quita antes lo que otros hogares apunten al que se borra (por si quedara
--    algo de antes), así que el borrado nunca se atasca.

create or replace function public.same_household_refs() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  i int;
  v_val text;
  v_ok boolean;
  v_new jsonb := to_jsonb(new);
begin
  for i in 0 .. tg_nargs - 1 by 2 loop
    v_val := v_new ->> tg_argv[i];
    if v_val is not null then
      execute format('select exists (select 1 from public.%I where id = $1 and household_id = $2)',
        tg_argv[i + 1]) into v_ok using v_val, v_new ->> 'household_id';
      if not v_ok then
        raise exception 'Eso es de otro hogar' using errcode = '42501';
      end if;
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.same_household_refs() from public, anon, authenticated;

-- Un disparador por tabla con todas sus claves ajenas a tablas de un hogar (salvo households).
do $$
declare r record;
begin
  for r in
    select c.relname as tbl,
      string_agg(format('%L, %L', a.attname, rc.relname), ', ' order by a.attname) as args
    from pg_constraint k
    join pg_class c on c.oid = k.conrelid
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_class rc on rc.oid = k.confrelid
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and array_length(k.conkey, 1) = 1
      and rc.relname <> 'households'
      and exists (select 1 from pg_attribute h where h.attrelid = k.conrelid
                  and h.attname = 'household_id' and not h.attisdropped)
      and exists (select 1 from pg_attribute h where h.attrelid = k.confrelid
                  and h.attname = 'household_id' and not h.attisdropped)
    group by c.relname
  loop
    execute format('drop trigger if exists %I on public.%I', r.tbl || '_same_household', r.tbl);
    execute format('create trigger %I before insert or update on public.%I '
      'for each row execute function public.same_household_refs(%s)',
      r.tbl || '_same_household', r.tbl, r.args);
  end loop;
end $$;

create or replace function public.purge_household(p_household text, p_reason text default 'deleted')
returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  t text;
  r record;
begin
  if exists (select 1 from public.households where id = p_household) then
    insert into public.household_tombstones (household_id, reason, owner_member_id)
    values (p_household, case when p_reason = 'unused' then 'unused' else 'deleted' end,
            public.household_owner(p_household))
    on conflict (household_id) do update
      set reason = excluded.reason, owner_member_id = excluded.owner_member_id,
          purged_at = now();
  end if;
  -- Lo que otros hogares apunten a este (no debería haber nada: séptima fase) no lo bloquea.
  for r in
    select c.relname as tbl, a.attname as col, rc.relname as ref
    from pg_constraint k
    join pg_class c on c.oid = k.conrelid
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_class rc on rc.oid = k.confrelid
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and array_length(k.conkey, 1) = 1 and rc.relname <> 'households'
      and exists (select 1 from pg_attribute h where h.attrelid = k.conrelid
                  and h.attname = 'household_id' and not h.attisdropped)
      and exists (select 1 from pg_attribute h where h.attrelid = k.confrelid
                  and h.attname = 'household_id' and not h.attisdropped)
  loop
    execute format('delete from public.%I x where x.household_id <> $1 and x.%I in '
      '(select id from public.%I where household_id = $1)', r.tbl, r.col, r.ref)
      using p_household;
  end loop;
  foreach t in array public.household_tables() loop
    execute format('delete from public.%I where household_id = $1', t) using p_household;
  end loop;
  delete from public.household_activity where household_id = p_household;
  delete from public.households where id = p_household;
end $$;
revoke all on function public.purge_household(text, text) from public, anon, authenticated;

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
        like '%otros hogares%')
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
