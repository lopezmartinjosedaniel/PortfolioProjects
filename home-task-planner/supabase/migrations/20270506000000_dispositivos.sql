-- 0.111: varios dispositivos por persona (lienzo de UX 35, MD1 A; HU1.8).
-- · member_devices: otros dispositivos de una persona (la tablet además del móvil). Cada uno
--   tiene su propio usuario anónimo; members.user_id sigue siendo el dispositivo principal (el
--   del código de recuperación). Solo se lee y se cambia con las funciones de aquí: sin acceso
--   directo desde la app.
-- · device_info: nombre del dispositivo (p. ej. «Pixel 8») y último día que se conectó, para
--   la lista de «Tus dispositivos». No da acceso a nada.
-- · invites.kind = 'device': invitación de un solo uso y 10 minutos para añadir otro
--   dispositivo a la misma persona.
-- · is_me y my_member: «soy yo» desde cualquiera de los dispositivos de la persona. Todas las
--   comprobaciones que miraban members.user_id = auth.uid() pasan a usarlas.
-- · sync_pull: la fila propia llega con el usuario del dispositivo que la pide, así cada
--   dispositivo sabe cuál es su persona sin cambios en cómo sincroniza.
-- · push_targets: avisa a todos los dispositivos de las demás personas y a ninguno de quien
--   hizo el cambio.

create table if not exists public.member_devices (
  user_id uuid primary key,
  member_id text not null references public.members (id) on delete cascade,
  household_id text not null references public.households (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists member_devices_member on public.member_devices (member_id);
create index if not exists member_devices_household on public.member_devices (household_id);
alter table public.member_devices enable row level security;
revoke all on public.member_devices from public, anon, authenticated;

create table if not exists public.device_info (
  user_id uuid primary key,
  label text check (label is null or length(label) <= 60),
  seen_on date,
  updated_at timestamptz not null default now()
);
alter table public.device_info enable row level security;
revoke all on public.device_info from public, anon, authenticated;

alter table public.invites add column if not exists kind text not null default 'person';
alter table public.invites drop constraint if exists invites_kind_values;
alter table public.invites add constraint invites_kind_values check (kind in ('person', 'device'));

-- ¿Es esta persona quien llama, desde cualquiera de sus dispositivos?
create or replace function public.is_me(p_member text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and exists (
    select 1 from public.members m
    where m.id = p_member
      and (m.user_id = auth.uid() or exists (select 1 from public.member_devices d
                                             where d.user_id = auth.uid() and d.member_id = m.id)));
$$;

-- La persona de quien llama en este hogar (o null).
create or replace function public.my_member(p_household text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select m.id from public.members m
  where m.household_id = p_household and m.deleted_at is null and auth.uid() is not null
    and (m.user_id = auth.uid() or exists (select 1 from public.member_devices d
                                           where d.user_id = auth.uid() and d.member_id = m.id))
  limit 1;
$$;

-- Último día que se conectó un dispositivo (como mucho una escritura al día).
create or replace function public.device_seen(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.device_info as i (user_id, seen_on) values (p_user, current_date)
  on conflict (user_id) do update set seen_on = current_date, updated_at = now()
  where i.seen_on is distinct from current_date;
$$;

-- Nombre del dispositivo, limpio y corto.
create or replace function public.device_label(p_user uuid, p_label text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.device_info as i (user_id, label)
  select p_user, left(btrim(regexp_replace(p_label, '[[:cntrl:]]', '', 'g')), 60)
  where nullif(btrim(coalesce(p_label, '')), '') is not null
  on conflict (user_id) do update set label = excluded.label, updated_at = now();
$$;

revoke all on function public.is_me(text) from public, anon, authenticated;
revoke all on function public.my_member(text) from public, anon, authenticated;
revoke all on function public.device_seen(uuid) from public, anon, authenticated;
revoke all on function public.device_label(uuid, text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_member(p_household text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
  select exists (
    select 1 from public.members
    where household_id = p_household and deleted_at is null
      and (user_id = auth.uid() or exists (select 1 from public.member_devices d where d.user_id = auth.uid() and d.member_id = members.id))
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_household_admin(p_household text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
  select exists (
    select 1 from public.members m
    where m.household_id = p_household and m.deleted_at is null
      and (m.user_id = auth.uid() or exists (select 1 from public.member_devices d where d.user_id = auth.uid() and d.member_id = m.id))
      and (m.id = public.household_owner(p_household)
        or exists (select 1 from public.household_settings s
                   where s.id = p_household
                     and coalesce(s.admin_member_ids, '[]')::jsonb ? m.id))
  )
$function$;

CREATE OR REPLACE FUNCTION public.delete_household(p_household text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
begin
  perform public.require_user();
  if not public.is_me(public.household_owner(p_household)) then
    raise exception 'Solo quien creó el hogar puede borrarlo' using errcode = '42501';
  end if;
  perform public.purge_household(p_household, 'deleted');
end $function$;

CREATE OR REPLACE FUNCTION public.household_settings_admins()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
begin
  if auth.uid() is null then return new; end if;
  if current_setting('hogarin.restaurando', true) = 'on' then return new; end if;
  if public.is_me(public.household_owner(new.household_id)) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.admin_member_ids := old.admin_member_ids;
  else
    new.admin_member_ids := '[]';
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.joint_accounts_who()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
declare
  v_me text;
begin
  if auth.uid() is null or public.is_household_admin(new.household_id) then
    return new;
  end if;
  v_me := public.my_member(new.household_id);
  if v_me is not null and (v_me = any (string_to_array(new.member_ids, ','))
      or (tg_op = 'UPDATE' and v_me = any (string_to_array(old.member_ids, ',')))) then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    return old;
  end if;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.messages_who()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
declare
  v_me text;
begin
  if auth.uid() is null then
    return new;
  end if;
  v_me := public.my_member(new.household_id);
  if v_me is null then
    return case when tg_op = 'UPDATE' then old else null end;
  end if;
  -- sync_push hace «insert … on conflict do update»: si ya existe, decide el disparador del cambio.
  if tg_op = 'INSERT' and exists (select 1 from public.messages where id = new.id) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.member_id <> v_me or new.deleted_at is not null or not public.chat_on(new.household_id)
       or (select count(*) from public.messages
           where member_id = v_me and server_updated_at > clock_timestamp() - interval '1 minute')
          >= 20 then
      return null;
    end if;
    new.deleted_by := null;
    return new;
  end if;
  -- Un cambio solo puede ser borrar: por quien lo escribió o por quien administra.
  if old.deleted_at is null and new.deleted_at is not null
     and (old.member_id = v_me or public.is_household_admin(new.household_id)) then
    new.member_id := old.member_id;
    new.task_id := old.task_id;
    new.created_at := old.created_at;
    new.body := '';
    new.deleted_by := v_me;
    return new;
  end if;
  return old;
end $function$;

CREATE OR REPLACE FUNCTION public.send_feedback(p_household text, p_client_id text, p_kind text, p_body text, p_contact text, p_tech jsonb, p_report jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
declare v_member text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Hace falta iniciar sesión' using errcode = '42501'; end if;
  v_member := public.my_member(p_household);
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
  if p_report is not null and (jsonb_typeof(p_report) <> 'object' or length(p_report::text) > 4000
      or p_kind is distinct from 'fallo') then
    raise exception 'Reporte no válido' using errcode = '22023';
  end if;
  if (select count(*) from public.feedback where user_id = auth.uid()
      and created_at > clock_timestamp() - interval '1 day') >= 5 then
    raise exception 'Ya has enviado 5 sugerencias hoy. ¡Gracias! Prueba mañana.' using errcode = '54000';
  end if;
  insert into public.feedback (client_id, household_id, member_id, user_id, kind, body, contact,
    tech, report)
  values (p_client_id, p_household, v_member, auth.uid(), p_kind, btrim(p_body),
    nullif(btrim(coalesce(p_contact, '')), ''), p_tech, p_report)
  returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.set_push_token(p_household text, p_token text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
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
  -- Este usuario solo tiene un móvil: el token anterior deja de valer.
  delete from public.push_tokens where user_id = auth.uid() and token <> p_token;
  insert into public.push_tokens (token, household_id, member_id, user_id)
  values (p_token, p_household, v_member, auth.uid())
  on conflict (token) do update set household_id = excluded.household_id,
    member_id = excluded.member_id, user_id = excluded.user_id, updated_at = clock_timestamp();
end $function$;

CREATE OR REPLACE FUNCTION public.push_targets(p_household text, p_user uuid)
 RETURNS SETOF text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
-- límites 0.62: como mucho 60 avisos cada 10 minutos por persona.
declare
  v_sender text;
begin
  select m.id into v_sender from public.members m
  where m.household_id = p_household and m.deleted_at is null
    and (m.user_id = p_user or exists (select 1 from public.member_devices d where d.user_id = p_user and d.member_id = m.id))
  limit 1;
  if v_sender is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if (select count(*) from public.push_log
      where user_id = p_user and at > now() - interval '10 minutes') >= 60 then
    raise exception 'Demasiados avisos seguidos' using errcode = '54000';
  end if;
  insert into public.push_log (user_id) values (p_user);
  delete from public.push_log where at < now() - interval '1 day';
  return query
    select t.token from public.push_tokens t
    join public.members m on m.id = t.member_id
    where t.household_id = p_household and m.deleted_at is null
      and t.member_id <> v_sender and t.user_id <> p_user
      and (m.user_id = t.user_id or exists (select 1 from public.member_devices d where d.user_id = t.user_id and d.member_id = m.id));
end $function$;

CREATE OR REPLACE FUNCTION public.sync_pull(p_household text, p_cursor timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
declare
  v_user uuid := public.require_user();
  v_since timestamptz := coalesce(p_cursor - interval '5 seconds', '-infinity');
  v_rows jsonb := '[]';
  v_cursor timestamptz := p_cursor;
  v_table text;
  v_part jsonb;
  v_max timestamptz;
  v_hidden boolean;
  v_me text;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  -- seguridad 0.90.3: como mucho 240 por minuto y persona.
  perform public.sync_rate('pull');
  v_me := public.my_member(p_household);
  -- Última conexión de un móvil del hogar (sin uso 0.83), como mucho una escritura al día.
  insert into public.household_activity (household_id, last_seen_at) values (p_household, now())
  on conflict (household_id) do update set last_seen_at = excluded.last_seen_at
    where public.household_activity.last_seen_at < now() - interval '1 day';
  -- conexión 0.89: el día (no la hora) en que cada persona sincronizó por última vez, para que
  -- las demás sepan si ve lo último. Solo cambia server_updated_at (no updated_at), así no pisa
  -- cambios de la persona; como mucho una escritura al día, y nada si lo ha ocultado.
  update public.members set seen_on = to_char(now() at time zone 'utc', 'YYYY-MM-DD'),
    server_updated_at = clock_timestamp()
  where id = v_me and deleted_at is null
    and seen_hidden = 0 and seen_on is distinct from to_char(now() at time zone 'utc', 'YYYY-MM-DD');
  v_hidden := exists (select 1 from public.members where id = v_me and seen_hidden = 1);
  perform public.device_seen(v_user);
  foreach v_table in array public.synced_tables()
  loop
    execute format(
      'select coalesce(jsonb_agg(jsonb_build_object(''table'', %1$L, ''row'', to_jsonb(t))), ''[]''), '
      'max(t.server_updated_at) '
      'from public.%1$I t where t.%2$I = $1 and t.server_updated_at > $2',
      v_table, case when v_table = 'households' then 'id' else 'household_id' end)
    into v_part, v_max
    using p_household, v_since;
    -- seguridad 0.90.1: quien oculta su conexión tampoco recibe la de los demás.
    -- dispositivos 0.111: su propia fila llega con el usuario de este dispositivo, para que cada
    -- móvil o tablet de la persona sepa que es ella.
    if v_table = 'members' then
      select coalesce(jsonb_agg(case
          when r -> 'row' ->> 'id' = v_me then jsonb_set(r, '{row,user_id}', to_jsonb(v_user::text))
          when v_hidden then jsonb_set(r, '{row,seen_on}', 'null'::jsonb)
          else r end), '[]')
      into v_part from jsonb_array_elements(v_part) r;
    end if;
    v_rows := v_rows || v_part;
    if v_max is not null and (v_cursor is null or v_max > v_cursor) then
      v_cursor := v_max;
    end if;
  end loop;
  return jsonb_build_object('rows', v_rows, 'cursor', v_cursor);
end $function$;

CREATE OR REPLACE FUNCTION public.sync_pull_page(p_household text, p_cursor timestamp with time zone, p_page jsonb, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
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
  v_me text;
  v_next jsonb := null;
begin
  if not public.is_member(p_household) then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  perform public.sync_rate('pull');
  v_me := public.my_member(p_household);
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
    where id = v_me and deleted_at is null
      and seen_hidden = 0 and seen_on is distinct from to_char(now() at time zone 'utc', 'YYYY-MM-DD');
    perform public.device_seen(v_user);
  end if;
  v_hidden := exists (select 1 from public.members where id = v_me and seen_hidden = 1);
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
          when v_tables[i] = 'members' and r -> 'row' ->> 'id' = v_me
          then jsonb_build_object('table', r ->> 'table', 'row', jsonb_set(r -> 'row', '{user_id}', to_jsonb(v_user::text)))
          when v_tables[i] = 'members' and v_hidden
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
end $function$;

CREATE OR REPLACE FUNCTION public.sync_push(p_rows jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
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
         and not public.is_me(public.household_owner(v_household)) then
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
        v_allowed := public.is_me(v_old.id)
          or (public.is_household_admin(v_household)
              and v_old.id is distinct from public.household_owner(v_household));
        -- seguridad 0.90.1: ocultar el día de la conexión lo decide solo cada persona y no se
        -- pierde aunque otra persona haya editado su fila después (última escritura gana).
        if v_row ? 'seen_hidden' and public.is_me(v_old.id)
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

CREATE OR REPLACE FUNCTION public.create_invite(p_household text, p_member text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
-- dispositivos 0.111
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
    if not public.is_me(v_target.id) and (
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
end $function$;

CREATE OR REPLACE FUNCTION public.recover(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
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
  -- Si este dispositivo era uno de más, ahora es el principal.
  delete from member_devices where user_id = v_user;
  perform public.touch_household(v_rec.household_id);
  return jsonb_build_object('household_id', v_rec.household_id, 'member_id', v_rec.member_id);
end $function$;

CREATE OR REPLACE FUNCTION public.accept_invite(p_token text, p_member jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
-- dispositivos 0.111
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
  if v_invite.kind = 'device' then
    -- Otro dispositivo de la misma persona: no cambia quién es ni su código de recuperación.
    if not exists (select 1 from members where id = v_invite.member_id
                   and household_id = v_invite.household_id and deleted_at is null) then
      raise exception 'Esa persona ya no está en el hogar' using errcode = 'P0001';
    end if;
    if (select count(*) from member_devices where member_id = v_invite.member_id) >= 5 then
      raise exception 'Ya tienes 5 dispositivos más. Quita uno antes de añadir otro'
        using errcode = '54000';
    end if;
    insert into member_devices (user_id, member_id, household_id)
    values (v_user, v_invite.member_id, v_invite.household_id)
    on conflict (user_id) do update set member_id = excluded.member_id,
      household_id = excluded.household_id, created_at = now();
    perform public.device_label(v_user, p_member ->> 'label');
  elsif v_invite.member_id is not null then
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
end $function$;

CREATE OR REPLACE FUNCTION public.forget_me()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
declare
  v_uid uuid := auth.uid();
  v_now text := to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  m record;
begin
  perform public.require_user();
  for m in select id, household_id from public.members
      where user_id = v_uid or id in (select member_id from public.member_devices where user_id = v_uid) loop
    if not exists (select 1 from public.members
                   where household_id = m.household_id and id <> m.id
                     and user_id is not null and deleted_at is null) then
      perform public.purge_household(m.household_id);
    else
      update public.members
        set name = 'Persona que se fue', user_id = null, deleted_at = coalesce(deleted_at, v_now),
            updated_at = v_now, server_updated_at = clock_timestamp()
        where id = m.id;
      update public.absences set deleted_at = v_now, updated_at = v_now,
          server_updated_at = clock_timestamp()
        where member_id = m.id and deleted_at is null;
      update public.profiles set deleted_at = v_now, updated_at = v_now,
          server_updated_at = clock_timestamp()
        where id = m.id and deleted_at is null;
      update public.task_reminders set deleted_at = v_now, updated_at = v_now,
          server_updated_at = clock_timestamp()
        where member_id = m.id and deleted_at is null;
      delete from public.member_recovery where member_id = m.id;
      delete from public.member_devices where member_id = m.id;
      -- Sus mensajes del hogar (mensajes 0.104, CH7): vacíos y borrados en todos los móviles.
      update public.messages set body = '', deleted_at = coalesce(deleted_at, v_now),
          deleted_by = m.id, updated_at = v_now, server_updated_at = clock_timestamp()
        where member_id = m.id and (deleted_at is null or body <> '');
      perform public.touch_household(m.household_id);
    end if;
  end loop;
  delete from public.push_tokens where user_id = v_uid;
  delete from public.member_devices where user_id = v_uid;
  delete from public.device_info where user_id = v_uid;
  delete from public.feedback where user_id = v_uid;
  delete from public.invites where created_by = v_uid and used_at is null;
  delete from public.push_log where user_id = v_uid;
  delete from public.recovery_attempts where user_id = v_uid;
  if to_regclass('auth.users') is not null then
    execute 'delete from auth.users where id = $1' using v_uid;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.set_recovery(p_member text, p_code text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- dispositivos 0.111
declare
  v_user uuid := public.require_user();
  v_household text;
begin
  select household_id into v_household from members
  where id = p_member and user_id = v_user and deleted_at is null;
  if v_household is null then
    -- Otro dispositivo de la misma persona (una versión anterior de la app lo intenta al unirse):
    -- el código sigue siendo el del principal y no se cambia, sin error.
    if exists (select 1 from member_devices where user_id = v_user and member_id = p_member) then
      return;
    end if;
    raise exception 'Solo puedes cambiar tu propio código' using errcode = '42501';
  end if;
  if length(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g')) < 20 then
    raise exception 'Código demasiado corto' using errcode = '22023';
  end if;
  insert into member_recovery (member_id, household_id, code_hash)
  values (p_member, v_household, public.recovery_hash(p_code))
  on conflict (member_id) do update set code_hash = excluded.code_hash, updated_at = now();
end $function$;

-- «Añadir otro dispositivo»: invitación de un solo uso, 10 minutos, para la misma persona.
create or replace function public.create_device_invite(p_household text) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  v_user uuid := public.require_user();
  v_me text := public.my_member(p_household);
  v_token text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  if v_me is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  if (select count(*) from member_devices where member_id = v_me) >= 5 then
    raise exception 'Ya tienes 5 dispositivos más. Quita uno antes de añadir otro'
      using errcode = '54000';
  end if;
  if (select count(*) from invites
      where created_by = v_user and expires_at > now() - interval '1 hour') >= 20 then
    raise exception 'Demasiadas invitaciones. Prueba dentro de una hora' using errcode = '54000';
  end if;
  insert into invites (token_hash, household_id, created_by, expires_at, member_id, kind)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_household, v_user,
          now() + interval '10 minutes', v_me, 'device');
  return v_token;
end $$;

-- «Tus dispositivos»: el principal y los demás, con su nombre y último día de conexión.
create or replace function public.my_devices(p_household text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_me text := public.my_member(p_household);
begin
  if v_me is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.user_id, 'label', i.label, 'seen_on', i.seen_on,
        'since', x.since, 'main', x.main, 'this', x.user_id = auth.uid())
      order by x.main desc, x.since)
    from (
      select m.user_id, null::timestamptz as since, true as main
      from members m where m.id = v_me and m.user_id is not null
      union all
      select d.user_id, d.created_at, false from member_devices d where d.member_id = v_me
    ) x
    left join device_info i on i.user_id = x.user_id), '[]'::jsonb);
end $$;

-- Quitar un dispositivo propio. El principal solo se quita desde otro dispositivo, que pasa a
-- ser el principal (y el del código de recuperación a partir de ahora).
create or replace function public.remove_device(p_household text, p_device uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := public.require_user();
  v_me text := public.my_member(p_household);
  v_main uuid;
  v_now text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
begin
  if v_me is null then
    raise exception 'No perteneces a este hogar' using errcode = '42501';
  end if;
  select user_id into v_main from members where id = v_me;
  if p_device = v_main then
    if v_user = v_main then
      raise exception 'Este es tu dispositivo principal: quítalo desde otro' using errcode = '22023';
    end if;
    update members set user_id = v_user, updated_at = v_now, server_updated_at = clock_timestamp()
    where id = v_me;
    delete from member_devices where user_id = v_user;
  elsif not exists (select 1 from member_devices where user_id = p_device and member_id = v_me) then
    raise exception 'Ese dispositivo no es tuyo' using errcode = '42501';
  else
    delete from member_devices where user_id = p_device;
  end if;
  delete from push_tokens where user_id = p_device;
  perform public.touch_household(p_household);
end $$;

-- Nombre de este dispositivo (lo manda la app al abrirse si ha cambiado).
create or replace function public.set_device_label(p_label text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.device_label(public.require_user(), p_label);
end $$;

revoke all on function public.create_device_invite(text) from public, anon;
revoke all on function public.my_devices(text) from public, anon;
revoke all on function public.remove_device(text, uuid) from public, anon;
revoke all on function public.set_device_label(text) from public, anon;
grant execute on function public.create_device_invite(text) to authenticated;
grant execute on function public.my_devices(text) to authenticated;
grant execute on function public.remove_device(text, uuid) to authenticated;
grant execute on function public.set_device_label(text) to authenticated;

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
      and pg_get_functiondef('public.push_targets(text, uuid)'::regprocedure) like '%dispositivos 0.111%')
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
