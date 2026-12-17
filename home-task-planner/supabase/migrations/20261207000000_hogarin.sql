-- Hogarín · esquema del servidor (Supabase). Ver docs/arquitectura.md §4–§6.
--
-- Las tablas son un espejo de las del móvil (SQLite): mismos nombres y tipos sencillos
-- (text / integer), más `server_updated_at`, que fija el servidor y sirve de cursor.
-- Nadie escribe directamente en las tablas: todo pasa por funciones RPC que comprueban
-- que quien llama pertenece al hogar. La lectura directa (Realtime) la limita RLS.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ── Tablas ──────────────────────────────────────────────────────────────

create table public.households (
  id text primary key,
  name text not null,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create table public.members (
  id text primary key,
  household_id text not null references public.households (id),
  name text not null,
  color text not null,
  default_reminder_minutes integer,
  -- Usuario anónimo de Supabase de esta persona. Solo lo fija el servidor.
  user_id uuid,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);
create index members_user on public.members (user_id) where deleted_at is null;

create table public.rooms (
  id text primary key,
  household_id text not null references public.households (id),
  name text not null,
  type text not null,
  sort_order integer not null default 0,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create table public.tasks (
  id text primary key,
  household_id text not null references public.households (id),
  room_id text not null,
  title text not null,
  frequency_days integer not null check (frequency_days > 0),
  intensity integer not null check (intensity between 1 and 3),
  mode text not null default 'rotating',
  fixed_member_id text,
  est_minutes integer not null,
  start_date text not null,
  postponed_until text,
  pinned_date text,
  assigned_member_id text,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create table public.completions (
  id text primary key,
  household_id text not null references public.households (id),
  task_id text not null,
  done_on text not null,
  completed_at text not null,
  minutes integer not null,
  timed integer not null default 0,
  is_joint integer not null default 0,
  prev_postponed_until text,
  prev_pinned_date text,
  prev_assigned_member_id text,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

-- Quién hizo cada registro. Solo se añaden filas; el hogar se deduce del registro.
create table public.completion_members (
  completion_id text not null references public.completions (id),
  member_id text not null,
  household_id text not null references public.households (id),
  server_updated_at timestamptz not null default clock_timestamp(),
  primary key (completion_id, member_id)
);

create table public.task_reminders (
  id text primary key,
  household_id text not null references public.households (id),
  task_id text not null,
  member_id text not null,
  time_minutes integer not null check (time_minutes between 0 and 1439),
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create table public.routines (
  id text primary key,
  household_id text not null references public.households (id),
  name text not null,
  time_minutes integer check (time_minutes between 0 and 1439),
  days_mask integer not null check (days_mask between 0 and 127),
  owner_member_id text,
  enabled integer not null default 1,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create table public.routine_tasks (
  id text primary key,
  household_id text not null references public.households (id),
  routine_id text not null,
  task_id text not null,
  position integer not null,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

-- Invitaciones: solo se guarda el hash del token. Un solo uso, 48 h.
create table public.invites (
  token_hash text primary key,
  household_id text not null references public.households (id),
  created_by uuid not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid
);

-- Un aviso por hogar cada vez que algo cambia: los móviles lo escuchan con Realtime.
create table public.sync_events (
  household_id text primary key references public.households (id),
  changed_at timestamptz not null default clock_timestamp()
);

do $$
declare t text;
begin
  foreach t in array array['households', 'members', 'rooms', 'tasks', 'completions',
    'completion_members', 'task_reminders', 'routines', 'routine_tasks']
  loop
    execute format('create index %I on public.%I (%I, server_updated_at)',
      t || '_sync', t, case when t = 'households' then 'id' else 'household_id' end);
  end loop;
end $$;

-- ── Pertenencia y RLS ───────────────────────────────────────────────────

create function public.is_member(p_household text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members
    where household_id = p_household and user_id = auth.uid() and deleted_at is null
  );
$$;

do $$
declare t text;
begin
  foreach t in array array['households', 'members', 'rooms', 'tasks', 'completions',
    'completion_members', 'task_reminders', 'routines', 'routine_tasks', 'invites', 'sync_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  -- Solo lectura de lo propio (para Realtime); las escrituras van por las funciones.
  foreach t in array array['members', 'rooms', 'tasks', 'completions', 'completion_members',
    'task_reminders', 'routines', 'routine_tasks', 'sync_events']
  loop
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_member(household_id))',
      t || '_read', t);
  end loop;
  grant select on public.households to authenticated;
  create policy households_read on public.households for select to authenticated
    using (public.is_member(id));
end $$;

-- ── Funciones ───────────────────────────────────────────────────────────

create function public.require_user() returns uuid
language plpgsql stable as $$
begin
  if auth.uid() is null then
    raise exception 'Hace falta iniciar sesión' using errcode = '28000';
  end if;
  return auth.uid();
end $$;

create function public.touch_household(p_household text) returns void
language sql security definer set search_path = public as $$
  insert into public.sync_events (household_id, changed_at) values (p_household, clock_timestamp())
  on conflict (household_id) do update set changed_at = excluded.changed_at;
$$;

/**
 * Sube un hogar creado en el móvil y a su creador. Idempotente para quien ya es miembro.
 */
create function public.register_household(p_household jsonb, p_member jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := public.require_user();
  v_id text := p_household ->> 'id';
begin
  if exists (select 1 from households where id = v_id) then
    if public.is_member(v_id) then return; end if;
    raise exception 'Este hogar ya existe' using errcode = '42501';
  end if;
  insert into households (id, name, created_at, updated_at, deleted_at)
  values (v_id, p_household ->> 'name', p_household ->> 'created_at',
          p_household ->> 'updated_at', p_household ->> 'deleted_at');
  insert into members (id, household_id, name, color, default_reminder_minutes, user_id,
                       created_at, updated_at, deleted_at)
  values (p_member ->> 'id', v_id, p_member ->> 'name', p_member ->> 'color',
          (p_member ->> 'default_reminder_minutes')::integer, v_user,
          p_member ->> 'created_at', p_member ->> 'updated_at', null);
  perform public.touch_household(v_id);
end $$;

/** Crea una invitación de un solo uso que caduca en 48 h. Devuelve el token (128 bits). */
create function public.create_invite(p_household text) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_user uuid := public.require_user();
  v_token text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  insert into invites (token_hash, household_id, created_by, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_household, v_user,
          now() + interval '48 hours');
  return v_token;
end $$;

/**
 * Acepta una invitación: añade a quien llama como persona del hogar. Devuelve el hogar.
 * Si ya pertenece a él, no hace nada (por si se repite la llamada).
 */
create function public.accept_invite(p_token text, p_member jsonb) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_user uuid := public.require_user();
  v_invite invites;
begin
  select * into v_invite from invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;
  if not found then
    raise exception 'La invitación no es válida' using errcode = 'P0002';
  end if;
  if public.is_member(v_invite.household_id) then
    return v_invite.household_id;
  end if;
  if v_invite.used_at is not null then
    raise exception 'La invitación ya se ha usado' using errcode = 'P0001';
  end if;
  if v_invite.expires_at < now() then
    raise exception 'La invitación ha caducado' using errcode = 'P0001';
  end if;
  update invites set used_at = now(), used_by = v_user where token_hash = v_invite.token_hash;
  insert into members (id, household_id, name, color, default_reminder_minutes, user_id,
                       created_at, updated_at, deleted_at)
  values (p_member ->> 'id', v_invite.household_id, p_member ->> 'name', p_member ->> 'color',
          null, v_user, p_member ->> 'created_at', p_member ->> 'updated_at', null);
  perform public.touch_household(v_invite.household_id);
  return v_invite.household_id;
end $$;

/**
 * Sube cambios: `p_rows` = [{ "table": ..., "row": {...} }, ...].
 * Cada fila se aplica solo si su `updated_at` es más reciente que la guardada
 * (gana el último cambio) y si quien llama pertenece a su hogar.
 */
create function public.sync_push(p_rows jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  v_item jsonb;
  v_table text;
  v_row jsonb;
  v_household text;
  v_cols text;
  v_touched text[] := '{}';
begin
  perform public.require_user();
  for v_item in select * from jsonb_array_elements(p_rows) loop
    v_table := v_item ->> 'table';
    v_row := (v_item -> 'row') || jsonb_build_object('server_updated_at', clock_timestamp());

    if v_table = 'completion_members' then
      select household_id into v_household from completions where id = v_row ->> 'completion_id';
    elsif v_table = 'households' then
      v_household := v_row ->> 'id';
    elsif v_table in ('members', 'rooms', 'tasks', 'completions', 'task_reminders',
                      'routines', 'routine_tasks') then
      v_household := v_row ->> 'household_id';
    else
      raise exception 'Tabla no sincronizable: %', v_table using errcode = '42501';
    end if;
    if v_household is null or not public.is_member(v_household) then
      raise exception 'No perteneces a este hogar' using errcode = '42501';
    end if;

    if v_table = 'households' then
      update households set name = v_row ->> 'name', updated_at = v_row ->> 'updated_at',
        deleted_at = v_row ->> 'deleted_at', server_updated_at = clock_timestamp()
      where id = v_household and updated_at < v_row ->> 'updated_at';
    elsif v_table = 'members' then
      -- Las personas solo se crean al registrar el hogar o aceptar una invitación.
      update members set name = v_row ->> 'name', color = v_row ->> 'color',
        default_reminder_minutes = (v_row ->> 'default_reminder_minutes')::integer,
        updated_at = v_row ->> 'updated_at', deleted_at = v_row ->> 'deleted_at',
        server_updated_at = clock_timestamp()
      where id = v_row ->> 'id' and household_id = v_household
        and updated_at < v_row ->> 'updated_at';
    elsif v_table = 'completion_members' then
      insert into completion_members (completion_id, member_id, household_id)
      values (v_row ->> 'completion_id', v_row ->> 'member_id', v_household)
      on conflict do nothing;
    else
      select string_agg(format('%I = excluded.%I', column_name, column_name), ', ')
      into v_cols
      from information_schema.columns
      where table_schema = 'public' and table_name = v_table
        and column_name not in ('id', 'household_id');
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

/**
 * Baja lo cambiado en un hogar desde `p_cursor`. Solo para quien pertenece a él.
 * Se solapan 5 s con la vez anterior por si una escritura terminó tarde; el móvil
 * aplica igual una fila repetida. Devuelve { rows: [...], cursor }.
 */
create function public.sync_pull(p_household text, p_cursor timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := public.require_user();
  v_since timestamptz := coalesce(p_cursor - interval '5 seconds', '-infinity');
  v_rows jsonb := '[]';
  v_cursor timestamptz := p_cursor;
  v_table text;
  v_part jsonb;
  v_max timestamptz;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  foreach v_table in array array['households', 'members', 'rooms', 'tasks', 'completions',
    'completion_members', 'task_reminders', 'routines', 'routine_tasks']
  loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %1$L, ''row'', to_jsonb(t))), ''[]''), '
      'max(t.server_updated_at) '
      'from public.%1$I t where t.%2$I = $1 and t.server_updated_at > $2',
      v_table, case when v_table = 'households' then 'id' else 'household_id' end)
    into v_part, v_max
    using p_household, v_since;
    v_rows := v_rows || v_part;
    if v_max is not null and (v_cursor is null or v_max > v_cursor) then
      v_cursor := v_max;
    end if;
  end loop;
  return jsonb_build_object('rows', v_rows, 'cursor', v_cursor);
end $$;

-- Solo usuarios con sesión (también los anónimos) pueden llamar a las funciones.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.register_household(jsonb, jsonb), public.create_invite(text),
  public.accept_invite(text, jsonb), public.sync_push(jsonb), public.sync_pull(text, timestamptz),
  public.is_member(text) to authenticated;

-- Realtime: avisos de cambios por hogar.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.sync_events;
  end if;
end $$;
