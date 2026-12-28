-- Hogarín · buzón de sugerencias (0.32.0). La app guarda cada sugerencia con send_feedback()
-- y luego pide a la función «sugerencia» (supabase/functions) que la mande por correo. En la
-- tabla quedan todas, aunque el correo falle. Nadie las lee desde la app.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  -- Id que pone el móvil: reintentar el envío no la duplica.
  client_id text not null unique,
  household_id text not null references public.households (id),
  member_id text not null references public.members (id),
  user_id uuid not null,
  kind text not null check (kind in ('idea', 'fallo', 'otra')),
  body text not null check (length(btrim(body)) between 1 and 2000),
  contact text check (contact is null or length(contact) <= 200),
  -- Datos técnicos, solo si se marcan: versión, Android, modelo y errores recientes.
  tech jsonb,
  created_at timestamptz not null default clock_timestamp(),
  emailed_at timestamptz
);
create index if not exists feedback_user_day on public.feedback (user_id, created_at);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

/** Guarda una sugerencia de quien llama (miembro del hogar). Máximo 5 al día por persona. */
create or replace function public.send_feedback(p_household text, p_client_id text, p_kind text,
  p_body text, p_contact text, p_tech jsonb) returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare v_member text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Hace falta iniciar sesión' using errcode = '42501'; end if;
  select id into v_member from public.members
  where household_id = p_household and user_id = auth.uid() and deleted_at is null;
  if v_member is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  select id into v_id from public.feedback where client_id = p_client_id and user_id = auth.uid();
  if v_id is not null then return v_id; end if;
  if p_client_id is null or length(p_client_id) not between 8 and 64 then
    raise exception 'Id no válido' using errcode = '22023';
  end if;
  if p_tech is not null and length(p_tech::text) > 8000 then
    raise exception 'Datos técnicos demasiado largos' using errcode = '22023';
  end if;
  if (select count(*) from public.feedback where user_id = auth.uid()
      and created_at > clock_timestamp() - interval '1 day') >= 5 then
    raise exception 'Ya has enviado 5 sugerencias hoy. ¡Gracias! Prueba mañana.' using errcode = '54000';
  end if;
  insert into public.feedback (client_id, household_id, member_id, user_id, kind, body, contact, tech)
  values (p_client_id, p_household, v_member, auth.uid(), p_kind, btrim(p_body),
    nullif(btrim(coalesce(p_contact, '')), ''), p_tech)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function public.send_feedback(text, text, text, text, text, jsonb) from public, anon;
grant execute on function public.send_feedback(text, text, text, text, text, jsonb) to authenticated;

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
      and to_regprocedure('public.send_feedback(text, text, text, text, text, jsonb)') is not null)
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
