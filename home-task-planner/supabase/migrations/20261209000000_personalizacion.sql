-- Fase 5: ausencias y vacaciones, perfil (formulario inicial), ajustes del hogar,
-- código de recuperación e invitación de reingreso.

-- ── Tablas sincronizadas nuevas ─────────────────────────────────────────

-- Vacaciones del hogar (member_id null) o ausencia de una persona, por días (incluidos).
create table public.absences (
  id text primary key,
  household_id text not null references public.households (id),
  member_id text,
  start_date text not null,
  end_date text not null,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp(),
  check (end_date >= start_date)
);

-- Formulario inicial de cada persona (id = id de la persona).
create table public.profiles (
  id text primary key,
  household_id text not null references public.households (id),
  wake_minutes integer check (wake_minutes between 0 and 1439),
  sleep_minutes integer check (sleep_minutes between 0 and 1439),
  away_mask integer not null default 0 check (away_mask between 0 and 127),
  away_from integer check (away_from between 0 and 1439),
  away_to integer check (away_to between 0 and 1439),
  telework_mask integer not null default 0 check (telework_mask between 0 and 127),
  -- JSON { "<título de tarea>": "like" | "avoid" }.
  preferences text not null default '{}',
  completed_at text,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

-- Ajustes del hogar (id = id del hogar).
create table public.household_settings (
  id text primary key,
  household_id text not null references public.households (id),
  strictness text not null default 'normal' check (strictness in ('relaxed', 'normal', 'demanding')),
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

do $$
declare t text;
begin
  foreach t in array array['absences', 'profiles', 'household_settings']
  loop
    execute format('create index %I on public.%I (household_id, server_updated_at)', t || '_sync', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_member(household_id))',
      t || '_read', t);
  end loop;
end $$;

/** Tablas que suben y bajan con sync_push / sync_pull, en orden de dependencias. */
create function public.synced_tables() returns text[]
language sql immutable as $$
  select array['households', 'members', 'rooms', 'tasks', 'completions', 'completion_members',
    'task_reminders', 'routines', 'routine_tasks', 'absences', 'profiles', 'household_settings']
$$;

create or replace function public.sync_push(p_rows jsonb) returns void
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

create or replace function public.sync_pull(p_household text, p_cursor timestamptz) returns jsonb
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
  foreach v_table in array public.synced_tables()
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

-- ── Recuperación ────────────────────────────────────────────────────────

-- Solo el hash del código de cada persona. El código lo genera y guarda su móvil.
create table public.member_recovery (
  member_id text primary key references public.members (id),
  household_id text not null references public.households (id),
  code_hash text not null unique,
  updated_at timestamptz not null default now()
);

-- Intentos de recuperación por usuario, para limitar la fuerza bruta.
create table public.recovery_attempts (
  user_id uuid not null,
  at timestamptz not null default now()
);
create index recovery_attempts_user on public.recovery_attempts (user_id, at);

alter table public.member_recovery enable row level security;
alter table public.recovery_attempts enable row level security;
revoke all on public.member_recovery, public.recovery_attempts from anon, authenticated;

/** Hash de un código de recuperación (sin espacios ni guiones, en mayúsculas). */
create function public.recovery_hash(p_code text) returns text
language sql immutable as $$
  select encode(sha256(convert_to(upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex')
$$;

/** Guarda (o cambia) el código de recuperación de la persona que llama. */
create function public.set_recovery(p_member text, p_code text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  v_user uuid := public.require_user();
  v_household text;
begin
  select household_id into v_household from members
  where id = p_member and user_id = v_user and deleted_at is null;
  if v_household is null then
    raise exception 'Solo puedes cambiar tu propio código' using errcode = '42501';
  end if;
  if length(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) < 20 then
    raise exception 'Código demasiado corto' using errcode = '22023';
  end if;
  insert into member_recovery (member_id, household_id, code_hash)
  values (p_member, v_household, public.recovery_hash(p_code))
  on conflict (member_id) do update set code_hash = excluded.code_hash, updated_at = now();
end $$;

/**
 * Recupera el hogar en un móvil nuevo: la persona del código pasa a ser quien llama
 * (el móvil anterior pierde el acceso). Máximo 10 intentos por hora.
 * Devuelve { household_id, member_id }, o null si el código no es válido: no se lanza
 * error para que el intento quede apuntado (un error desharía el insert).
 */
create function public.recover(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_user uuid := public.require_user();
  v_rec member_recovery;
  v_now text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if (select count(*) from recovery_attempts
      where user_id = v_user and at > now() - interval '1 hour') >= 10 then
    raise exception 'Demasiados intentos. Prueba dentro de una hora' using errcode = 'P0001';
  end if;
  insert into recovery_attempts (user_id) values (v_user);
  select r.* into v_rec from member_recovery r
  join members m on m.id = r.member_id and m.deleted_at is null
  where r.code_hash = public.recovery_hash(p_code);
  if not found then
    return null;
  end if;
  update members set user_id = v_user, updated_at = v_now, server_updated_at = clock_timestamp()
  where id = v_rec.member_id;
  perform public.touch_household(v_rec.household_id);
  return jsonb_build_object('household_id', v_rec.household_id, 'member_id', v_rec.member_id);
end $$;

-- ── Invitación de reingreso ─────────────────────────────────────────────

-- Una invitación con member_id devuelve el acceso a esa persona en lugar de crear otra.
alter table public.invites add column member_id text;

drop function public.create_invite(text);
/**
 * Crea una invitación de un solo uso que caduca en 48 h. Con `p_member`, es de
 * reingreso: quien la acepte pasa a ser esa persona (para quien cambia de móvil).
 */
create function public.create_invite(p_household text, p_member text default null) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_user uuid := public.require_user();
  v_token text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if p_member is not null and not exists (
    select 1 from members where id = p_member and household_id = p_household and deleted_at is null
  ) then
    raise exception 'Esa persona no está en el hogar' using errcode = '42501';
  end if;
  insert into invites (token_hash, household_id, created_by, expires_at, member_id)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_household, v_user,
          now() + interval '48 hours', p_member);
  return v_token;
end $$;

create or replace function public.accept_invite(p_token text, p_member jsonb) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_user uuid := public.require_user();
  v_invite invites;
  v_now text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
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
  if v_invite.member_id is not null then
    update members set user_id = v_user, updated_at = v_now, server_updated_at = clock_timestamp()
    where id = v_invite.member_id and deleted_at is null;
  else
    insert into members (id, household_id, name, color, default_reminder_minutes, user_id,
                         created_at, updated_at, deleted_at)
    values (p_member ->> 'id', v_invite.household_id, p_member ->> 'name', p_member ->> 'color',
            null, v_user, p_member ->> 'created_at', p_member ->> 'updated_at', null);
  end if;
  perform public.touch_household(v_invite.household_id);
  return v_invite.household_id;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.register_household(jsonb, jsonb),
  public.create_invite(text, text), public.accept_invite(text, jsonb), public.sync_push(jsonb),
  public.sync_pull(text, timestamptz), public.is_member(text), public.set_recovery(text, text),
  public.recover(text) to authenticated;
