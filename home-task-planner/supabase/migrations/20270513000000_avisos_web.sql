-- Avisos web (0.114, lienzo de UX 53, PL7 A): la versión web y el iPhone con la web reciben
-- avisos push del navegador. Se guardan en push_tokens como «webpush:<dirección>» (la dirección
-- del servicio de avisos del navegador). Sin contenido, como en Android: el aviso solo dice que
-- hay novedades. Para que la función «avisar» nunca mande peticiones a cualquier sitio, solo se
-- aceptan direcciones https de los servicios de avisos conocidos (Google, Mozilla, Apple,
-- Microsoft).

/** ¿Es una dirección de un servicio de avisos web conocido? (también lo comprueba «avisar») */
create or replace function public.web_push_endpoint_ok(p_endpoint text) returns boolean
language sql immutable
set search_path = public, pg_temp
as $$
  select coalesce(
    length(p_endpoint) <= 2048
    and p_endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[A-Za-z0-9_~:%./?=&+-]+$',
    false)
$$;
revoke all on function public.web_push_endpoint_ok(text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_push_token(p_household text, p_token text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
-- avisos web 0.114
declare v_member text;
begin
  if auth.uid() is null then raise exception 'Hace falta iniciar sesión' using errcode = '42501'; end if;
  v_member := public.my_member(p_household);
  if v_member is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) < 20 or length(p_token) > 4096 then
    raise exception 'Token no válido' using errcode = '22023';
  end if;
  -- Avisos web: solo servicios de avisos conocidos, por https.
  if p_token like 'webpush:%' and not public.web_push_endpoint_ok(substr(p_token, 9)) then
    raise exception 'Token no válido' using errcode = '22023';
  end if;
  -- Cada dispositivo (cada usuario) tiene un token: el anterior deja de valer.
  delete from public.push_tokens where user_id = auth.uid() and token <> p_token;
  insert into public.push_tokens (token, household_id, member_id, user_id)
  values (p_token, p_household, v_member, auth.uid())
  on conflict (token) do update set household_id = excluded.household_id,
    member_id = excluded.member_id, user_id = excluded.user_id, updated_at = clock_timestamp();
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
        and pg_get_triggerdef(oid) like '%guard_row(''6'')%')),
    ('20270120000000_gracias.sql',
      exists (select 1 from col where t = 'tasks' and c = 'deleted_by')
      and exists (select 1 from col where t = 'rooms' and c = 'deleted_by')
      and exists (select 1 from col where t = 'completions' and c = 'thanks')
      and exists (select 1 from pg_constraint where conname = 'completions_thanks_list')),
    ('20270127000000_duracion.sql',
      exists (select 1 from col where t = 'tasks' and c = 'est_manual_at')
      and exists (select 1 from pg_constraint where conname = 'tasks_est_manual_at_iso')),
    ('20270203000000_temporada.sql',
      exists (select 1 from col where t = 'tasks' and c = 'season')
      and exists (select 1 from col where t = 'tasks' and c = 'paused_at')
      and exists (select 1 from pg_constraint where conname = 'tasks_season_months')
      and exists (select 1 from pg_constraint where conname = 'tasks_paused_at_iso')),
    ('20270210000000_ausencias_horas.sql',
      exists (select 1 from col where t = 'absences' and c = 'start_time')
      and exists (select 1 from col where t = 'absences' and c = 'end_time')
      and exists (select 1 from pg_constraint where conname = 'absences_times_minutes')),
    ('20270217000000_a_fondo.sql',
      exists (select 1 from col where t = 'household_settings' and c = 'deep_clean')
      and exists (select 1 from pg_constraint where conname = 'household_settings_deep_clean_size')),
    ('20270224000000_mantenimiento.sql',
      to_regclass('public.appliances') is not null
      and 'appliances' = any (public.synced_tables())
      and 'appliances' = any (public.household_tables())
      and exists (select 1 from pg_trigger where tgname = 'appliances_limits')
      and exists (select 1 from pg_trigger where tgname = 'appliances_same_household')
      and exists (select 1 from pg_trigger where tgname = 'appliances_clamp_dates')
      and exists (select 1 from col where t = 'tasks' and c = 'appliance_id')),
    ('20270303000000_lo_que_no_se_ve.sql',
      to_regclass('public.extra_work') is not null
      and 'extra_work' = any (public.synced_tables())
      and 'extra_work' = any (public.household_tables())
      and exists (select 1 from pg_trigger where tgname = 'extra_work_limits')
      and exists (select 1 from pg_trigger where tgname = 'extra_work_same_household')
      and exists (select 1 from pg_trigger where tgname = 'extra_work_clamp_dates')
      and exists (select 1 from pg_constraint where conname = 'extra_work_done_on_day')
      and exists (select 1 from col where t = 'household_settings' and c = 'load_shares')
      and exists (select 1 from pg_constraint where conname = 'household_settings_load_shares_size')),
    ('20270310000000_reportar_error.sql',
      exists (select 1 from col where t = 'feedback' and c = 'report')
      and exists (select 1 from pg_constraint where conname = 'feedback_report_shape')
      and to_regprocedure('public.send_feedback(text, text, text, text, text, jsonb, jsonb)') is not null),
    ('20270317000000_quien_puede.sql',
      exists (select 1 from col where t = 'tasks' and c = 'eligible_member_ids')
      and exists (select 1 from pg_constraint where conname = 'tasks_eligible_member_ids_list')),
    ('20270318000000_priorizar.sql',
      exists (select 1 from col where t = 'tasks' and c = 'prioritized_at')
      and exists (select 1 from pg_constraint where conname = 'tasks_prioritized_at_iso')),
    ('20270325000000_pagos_compartidos.sql',
      exists (select 1 from col where t = 'completions' and c = 'paid_split')
      and exists (select 1 from col where t = 'expenses' and c = 'paid_split')
      and to_regclass('public.joint_accounts') is not null
      and 'joint_accounts' = any (public.synced_tables())
      and exists (select 1 from pg_trigger where tgname = 'joint_accounts_who')),
    ('20270401000000_mensajes.sql',
      to_regclass('public.messages') is not null
      and 'messages' = any (public.synced_tables())
      and 'messages' = any (public.household_tables())
      and exists (select 1 from pg_trigger where tgname = 'messages_who')
      and exists (select 1 from pg_trigger where tgname = 'messages_same_household')
      and exists (select 1 from col where t = 'household_settings' and c = 'chat_days')
      and exists (select 1 from pg_trigger where tgname = 'household_settings_chat')
      and pg_get_functiondef('public.purge_expired()'::regprocedure) like '%mensajes 0.104%'
      and pg_get_functiondef('public.forget_me()'::regprocedure) like '%mensajes 0.104%'),
    ('20270408000000_salud.sql',
      to_regprocedure('public.server_health(integer)') is not null
      and not has_function_privilege('anon', 'public.server_health(integer)', 'execute')),
    ('20270415000000_orden_logico.sql',
      exists (select 1 from col where t = 'household_settings' and c = 'task_order')
      and exists (select 1 from pg_constraint where conname = 'household_settings_task_order_size')),
    ('20270422000000_seguridad_13.sql',
      not exists (
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in ('recovery_hash', 'require_user', 'synced_tables')
          and p.proconfig is null)
      and (to_regprocedure('public.rls_auto_enable()') is null
        or not has_function_privilege('authenticated', 'public.rls_auto_enable()', 'execute'))),
    ('20270429000000_reto_hogar.sql',
      exists (select 1 from col where t = 'household_settings' and c = 'house_challenge')
      and exists (select 1 from pg_constraint where conname = 'household_settings_house_challenge_size')
      and to_regclass('public.push_tokens_member_id_fk') is not null),
    ('20270506000000_dispositivos.sql',
      to_regclass('public.member_devices') is not null
      and to_regclass('public.device_info') is not null
      and exists (select 1 from col where t = 'invites' and c = 'kind')
      and to_regprocedure('public.create_device_invite(text)') is not null
      and to_regprocedure('public.remove_device(text, uuid)') is not null
      and pg_get_functiondef('public.is_member(text)'::regprocedure) like '%dispositivos 0.111%'
      and pg_get_functiondef('public.sync_push(jsonb)'::regprocedure) like '%dispositivos 0.111%'
      and pg_get_functiondef('public.push_targets(text, uuid)'::regprocedure) like '%dispositivos 0.111%'),
    ('20270513000000_avisos_web.sql',
      pg_get_functiondef('public.set_push_token(text, text)'::regprocedure) like '%avisos web 0.114%'
      and to_regprocedure('public.web_push_endpoint_ok(text)') is not null)
  )
  select jsonb_build_object(
    -- Versión mínima de la app: las anteriores no entienden lo que hay en el servidor
    -- (0.8.0: pendientes del hogar y peticiones; 0.10.0: tareas puntuales, que una versión
    -- anterior repetiría cada día; 0.23.0: tareas encadenadas, que una versión anterior trataría
    -- como periódicas; 0.25.0: tareas en días concretos, que una versión anterior pondría
    -- cada N días; 0.102.0: gastos pagados entre varias personas, que una versión anterior
    -- apuntaría enteros a la primera y descuadraría el saldo del mes). Subirla cuando una
    -- migración lo necesite.
    'min_app', '0.102.0',
    'known', (select jsonb_agg(migration order by migration) from checks),
    'missing', coalesce((select jsonb_agg(migration order by migration) from checks where not ok),
      '[]'::jsonb))
$$;
