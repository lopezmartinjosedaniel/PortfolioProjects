-- Pruebas de las funciones del servidor. Cada bloque lanza un error si algo falla.
\set ON_ERROR_STOP 1

-- Desde la 0.90.1 la app no lee las tablas directamente (todo por sync_pull). Las pruebas sí
-- miran las tablas para comprobar resultados: usan «tester», que es «authenticated» (mismas
-- funciones y RLS) más lectura de las tablas.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'tester') then create role tester; end if;
end $$;
grant authenticated to tester;
do $$ declare t text; begin
  foreach t in array public.synced_tables() loop
    execute format('grant select on public.%I to tester', t);
  end loop;
end $$;

create function pg_temp.as_user(p_user text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user, false);
  set role tester;
end $$;

create function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'FALLA: %', p_what; end if;
  raise notice 'ok · %', p_what;
end $$;

\set ana '\'00000000-0000-0000-0000-00000000000a\''
\set luis '\'00000000-0000-0000-0000-00000000000b\''
\set eva '\'00000000-0000-0000-0000-00000000000e\''

-- Ana registra su hogar y sube una habitación y una tarea.
select pg_temp.as_user(:ana);
select public.register_household(
  '{"id":"h1","name":"Casa","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}',
  '{"id":"m-ana","name":"Ana","color":"#2E7D5B","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}');
-- Repetirlo no falla.
select public.register_household('{"id":"h1","name":"Casa"}', '{"id":"m-ana"}');
select public.sync_push('[
 {"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Cocina","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null,"server_updated_at":"basura"}},
 {"table":"tasks","row":{"id":"t1","household_id":"h1","room_id":"r1","title":"Fregar","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}},
 {"table":"completions","row":{"id":"c1","household_id":"h1","task_id":"t1","done_on":"2026-12-01","completed_at":"2026-12-01T10:00:00.000Z","minutes":12,"timed":1,"is_joint":0,"created_at":"2026-12-01T10:00:00.000Z","updated_at":"2026-12-01T10:00:00.000Z"}},
 {"table":"completion_members","row":{"completion_id":"c1","member_id":"m-ana"}}
]');
select pg_temp.check((select count(*) = 2 from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' in ('rooms', 'tasks')), 'Ana baja lo que subió');
select pg_temp.check((select (r -> 'row' ->> 'timed')::int = 1 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'completions'), 'los enteros llegan como enteros');

-- Fase 4: planificar una tarea con día y hora.
select public.sync_push('[
 {"table":"tasks","row":{"id":"t1","household_id":"h1","room_id":"r1","title":"Fregar","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":"2026-12-10","pinned_minutes":1080,"assigned_member_id":"m-ana","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z","deleted_at":null}}
]');
select pg_temp.check((select (r -> 'row' ->> 'pinned_minutes')::int = 1080 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'tasks'), 'la hora planificada se sincroniza');

-- Eva no ve nada ni puede escribir en el hogar de Ana.
select pg_temp.as_user(:eva);
do $$ begin
  perform public.sync_pull('h1', null);
  raise exception 'FALLA: Eva bajó el hogar ajeno';
exception when insufficient_privilege then raise notice 'ok · Eva no ve el hogar ajeno';
end $$;
select pg_temp.check((select count(*) = 0 from public.tasks), 'RLS oculta las tareas ajenas');
do $$ begin
  perform public.sync_push('[{"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Hack","type":"x","created_at":"x","updated_at":"9999"}}]');
  raise exception 'FALLA: Eva pudo escribir';
exception when insufficient_privilege then raise notice 'ok · Eva no puede escribir';
end $$;
do $$ begin
  perform public.create_invite('h1');
  raise exception 'FALLA: Eva pudo invitar';
exception when insufficient_privilege then raise notice 'ok · Eva no puede invitar';
end $$;
do $$ begin
  insert into public.rooms (id, household_id, name, type, created_at, updated_at)
  values ('r9', 'h1', 'x', 'x', 'x', 'x');
  raise exception 'FALLA: escritura directa permitida';
exception when insufficient_privilege then raise notice 'ok · no se escribe directamente en las tablas';
end $$;

-- Ana invita a Luis; Luis acepta y ve el hogar.
select pg_temp.as_user(:ana);
select public.create_invite('h1') as token \gset
select pg_temp.check(length(:'token') = 32, 'el token tiene 128 bits');
select pg_temp.as_user(:luis);
select pg_temp.check(public.accept_invite(:'token',
  '{"id":"m-luis","name":"Luis","color":"#3B5BA9","created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T00:00:00.000Z"}') = 'h1',
  'Luis acepta la invitación');
select pg_temp.check(public.accept_invite(:'token', '{}') = 'h1', 'aceptar dos veces no falla');
select pg_temp.check((select count(*) = 2 from public.members), 'Luis ve a las dos personas');
select pg_temp.check((select user_id = :luis::uuid from public.members where id = 'm-luis'),
  'el servidor fija el usuario de Luis');

-- Conexión de cada persona (0.89, QA3): el día de su última sincronización, ocultable.
select public.sync_pull('h1', null);
select pg_temp.check((select seen_on = to_char(now() at time zone 'utc', 'YYYY-MM-DD')
  from public.members where id = 'm-luis'), 'al sincronizar se apunta el día de la conexión');
select pg_temp.check((select (r -> 'row' ->> 'seen_on') is not null from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'members' and r -> 'row' ->> 'id' = 'm-luis'),
  'las demás personas reciben el día de la conexión');
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis","color":"#3B5BA9","seen_hidden":1,"created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T01:00:00.000Z","deleted_at":null}}]');
select public.sync_pull('h1', null);
select pg_temp.check((select seen_hidden = 1 and seen_on is null from public.members where id = 'm-luis'),
  'quien lo oculta deja de tener el día de la conexión');
reset role;
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis","color":"#3B5BA9","seen_hidden":0,"created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T02:00:00.000Z","deleted_at":null}}]');
select pg_temp.check((select seen_hidden = 1 from public.members where id = 'm-luis'),
  'ocultar la conexión solo lo decide cada persona');
reset role;
select pg_temp.as_user(:luis);
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis","color":"#3B5BA9","seen_hidden":0,"created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T03:00:00.000Z","deleted_at":null}}]');
select public.sync_pull('h1', null);
select pg_temp.check((select seen_hidden = 0 and seen_on is not null from public.members where id = 'm-luis'),
  'al volver a enseñarla se apunta otra vez');
-- seguridad 0.90.1: quien la oculta no recibe la de los demás, ni leyendo la tabla.
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis","color":"#3B5BA9","seen_hidden":1,"created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T04:00:00.000Z","deleted_at":null}}]');
reset role;
update public.members set seen_on = '2026-12-20' where id = 'm-ana';
select pg_temp.as_user(:luis);
select pg_temp.check((select (r -> 'row' -> 'seen_on') = 'null'::jsonb from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'members' and r -> 'row' ->> 'id' = 'm-ana'),
  'quien oculta su conexión no recibe la de los demás');
set role authenticated;
do $$ begin
  perform 1 from public.members;
  raise exception 'FALLA: la app puede leer la tabla de personas directamente';
exception when insufficient_privilege then raise notice 'ok · la app no lee las tablas del hogar directamente';
end $$;
reset role;
-- Ocultarla no se pierde aunque otra persona haya editado su fila después.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis L.","color":"#3B5BA9","created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T09:00:00.000Z","deleted_at":null}}]');
reset role;
select pg_temp.as_user(:luis);
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis","color":"#3B5BA9","seen_hidden":0,"created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T05:00:00.000Z","deleted_at":null}}]');
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis","color":"#3B5BA9","seen_hidden":1,"created_at":"2026-12-07T00:00:00.000Z","updated_at":"2026-12-07T06:00:00.000Z","deleted_at":null}}]');
reset role;
select pg_temp.check((select seen_hidden = 1 and seen_on is null and name = 'Luis L.' from public.members where id = 'm-luis'),
  'ocultar la conexión no se pierde aunque la fila tenga una edición más nueva');
update public.members set seen_hidden = 0 where id = 'm-luis';
select pg_temp.as_user(:luis);

-- Eva no puede reutilizar la invitación.
select set_config('test.token', :'token', false);
select pg_temp.as_user(:eva);
do $$ begin
  perform public.accept_invite(current_setting('test.token'), '{"id":"m-eva","name":"Eva","color":"#000"}');
  raise exception 'FALLA: Eva reutilizó la invitación';
exception when raise_exception then
  if sqlerrm like 'FALLA%' then raise; end if;
  raise notice 'ok · una invitación usada no vale otra vez (%)', sqlerrm;
end $$;
do $$ begin
  perform public.accept_invite('0123456789abcdef0123456789abcdef', '{}');
  raise exception 'FALLA: token inventado aceptado';
exception when no_data_found then raise notice 'ok · un token inventado no vale';
end $$;
do $$ begin
  perform public.sync_pull('h1', null);
  raise exception 'FALLA: Eva tiene acceso';
exception when insufficient_privilege then raise notice 'ok · Eva sigue sin acceso';
end $$;

-- Gana el último cambio.
select pg_temp.as_user(:luis);
select public.sync_push('[{"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Cocina de Luis","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-07T12:00:00.000Z"}}]');
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Cocina vieja","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-07T11:00:00.000Z"}}]');
select pg_temp.check((select name = 'Cocina de Luis' from public.rooms where id = 'r1'), 'gana el cambio más reciente');

-- Una habitación con un orden grande (las versiones antiguas usaban la hora en ms).
select pg_temp.as_user(:luis);
select public.sync_push('[{"table":"rooms","row":{"id":"r-terraza","household_id":"h1","name":"Terraza","type":"otra","sort_order":1796654258973,"created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z"}}]');
select pg_temp.check((select sort_order = 1796654258973 from public.rooms where id = 'r-terraza'),
  'una habitación con orden grande se sube');
select pg_temp.as_user(:ana);

-- Peticiones: Ana pide a Luis que friegue; Luis la ve, la rechaza y queda pendiente del hogar.
select public.sync_push('[{"table":"task_requests","row":{"id":"q1","household_id":"h1","task_id":"t1","from_member_id":"m-ana","to_member_id":"m-luis","status":"open","expires_at":"2026-12-09T10:00:00.000Z","responded_at":null,"created_at":"2026-12-08T10:00:00.000Z","updated_at":"2026-12-08T10:00:00.000Z"}}]');
select pg_temp.as_user(:luis);
select pg_temp.check((select r -> 'row' ->> 'to_member_id' = 'm-luis' from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'task_requests'), 'Luis ve lo que le piden');
select public.sync_push('[
 {"table":"task_requests","row":{"id":"q1","household_id":"h1","task_id":"t1","from_member_id":"m-ana","to_member_id":"m-luis","status":"declined","expires_at":"2026-12-09T10:00:00.000Z","responded_at":"2026-12-08T11:00:00.000Z","created_at":"2026-12-08T10:00:00.000Z","updated_at":"2026-12-08T11:00:00.000Z"}},
 {"table":"tasks","row":{"id":"t1","household_id":"h1","room_id":"r1","title":"Fregar","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":"2026-12-10","pinned_minutes":1080,"assigned_member_id":null,"open_to_all":1,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-08T11:00:00.000Z","deleted_at":null}}
]');
select pg_temp.check((select status = 'declined' from public.task_requests where id = 'q1')
  and (select open_to_all = 1 and assigned_member_id is null from public.tasks where id = 't1'),
  'la respuesta y el pendiente del hogar se sincronizan');
-- Una tarea puntual se sincroniza.
select public.sync_push('[{"table":"tasks","row":{"id":"t-puntual","household_id":"h1","room_id":"r1","title":"Llamar al fontanero","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":5,"start_date":"2026-12-08","postponed_until":null,"pinned_date":"2026-12-10","assigned_member_id":"m-luis","open_to_all":0,"one_off":1,"created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z","deleted_at":null}}]');
select pg_temp.check((select (r -> 'row' ->> 'one_off')::int = 1 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'tasks' and r -> 'row' ->> 'id' = 't-puntual'),
  'las tareas puntuales se sincronizan');
-- Una versión anterior de la app sube la tarea sin open_to_all: no falla.
select public.sync_push('[{"table":"tasks","row":{"id":"t1","household_id":"h1","room_id":"r1","title":"Fregar","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":"2026-12-10","pinned_minutes":1080,"assigned_member_id":"m-luis","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-08T12:00:00.000Z","deleted_at":null}}]');
select pg_temp.check((select assigned_member_id = 'm-luis' and open_to_all = 1 from public.tasks where id = 't1'),
  'una app antigua sube tareas sin borrar las columnas que no conoce');
select pg_temp.as_user(:eva);
do $$ begin
  perform public.sync_push('[{"table":"task_requests","row":{"id":"q-eva","household_id":"h1","task_id":"t1","from_member_id":"m-ana","to_member_id":"m-luis","status":"open","expires_at":"x","created_at":"x","updated_at":"x"}}]');
  raise exception 'FALLA: Eva crea peticiones en un hogar ajeno';
exception when insufficient_privilege then raise notice 'ok · nadie de fuera crea peticiones';
end $$;
select pg_temp.as_user(:ana);

-- Nadie puede cambiarse el usuario de otra persona ni mover filas de hogar.
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis M.","color":"#3B5BA9","user_id":"00000000-0000-0000-0000-00000000000a","created_at":"x","updated_at":"2026-12-08T00:00:00.000Z"}}]');
select pg_temp.check((select name = 'Luis M.' and user_id = :luis::uuid from public.members where id = 'm-luis'),
  'se puede renombrar, pero el usuario no cambia');

-- El cursor solo devuelve lo nuevo (con 5 s de solape).
select (public.sync_pull('h1', null) ->> 'cursor')::timestamptz as cur \gset
select pg_temp.check(jsonb_array_length(public.sync_pull('h1', :'cur'::timestamptz + interval '10 seconds') -> 'rows') = 0,
  'sin cambios nuevos no baja nada');

-- Admins: solo quien creó el hogar (Ana) elige a los admins.
select pg_temp.as_user(:luis);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","admin_member_ids":"[\"m-luis\"]","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T01:00:00.000Z"}}]');
select pg_temp.check((select admin_member_ids = '[]' from public.household_settings where id = 'h1'),
  'otra persona no se hace admin a sí misma');
reset role;
select pg_temp.check(public.household_owner('h1') = 'm-ana', 'quien creó el hogar es la persona más antigua');
select pg_temp.as_user(:ana);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","admin_member_ids":"[\"m-luis\"]","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T02:00:00.000Z"}}]');
select pg_temp.check((select admin_member_ids = '["m-luis"]' from public.household_settings where id = 'h1'),
  'quien creó el hogar elige admins');
select pg_temp.as_user(:luis);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"relaxed","admin_member_ids":"[]","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T03:00:00.000Z"}}]');
select pg_temp.check((select admin_member_ids = '["m-luis"]' and strictness = 'relaxed' from public.household_settings where id = 'h1'),
  'otra persona cambia ajustes pero no la lista de admins');
select pg_temp.as_user(:ana);

-- Reparto de la semana: un cambio a mano se sincroniza y solo lo ve el hogar.
select public.sync_push('[{"table":"plan_overrides","row":{"id":"t1:2026-12-12","household_id":"h1","task_id":"t1","on_date":"2026-12-12","member_id":"m-luis","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z"}}]');
select pg_temp.check((select r -> 'row' ->> 'member_id' = 'm-luis' from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'plan_overrides'), 'el reparto a mano se sincroniza');
select pg_temp.as_user(:eva);
do $$ begin
  perform public.sync_push('[{"table":"plan_overrides","row":{"id":"t1:2026-12-13","household_id":"h1","task_id":"t1","on_date":"2026-12-13","member_id":"m-ana","created_at":"x","updated_at":"x"}}]');
  raise exception 'FALLA: Eva cambia el reparto de un hogar ajeno';
exception when insufficient_privilege then raise notice 'ok · nadie de fuera cambia el reparto';
end $$;
select pg_temp.as_user(:ana);

-- Personas sin móvil: solo un admin las añade; no tienen usuario.
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.household_settings set admin_member_ids = '[]' where id = 'h1';
select pg_temp.as_user(:luis);
do $$ begin
  perform public.add_offline_member('h1', '{"id":"m-abuela","name":"Abuela","color":"#D946A8","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z"}');
  raise exception 'FALLA: alguien que no es admin añade personas';
exception when insufficient_privilege then raise notice 'ok · solo un admin añade personas sin móvil';
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.household_settings set admin_member_ids = '["m-luis"]' where id = 'h1';
select pg_temp.as_user(:luis);
select pg_temp.check(public.is_household_admin('h1'), 'un admin elegido también es admin');
select pg_temp.as_user(:ana);
select public.add_offline_member('h1', '{"id":"m-abuela","name":"Abuela","color":"#D946A8","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z"}');
select public.add_offline_member('h1', '{"id":"m-abuela","name":"Otra","color":"#D946A8","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z"}');
select pg_temp.check((select name = 'Abuela' and user_id is null from public.members where id = 'm-abuela'),
  'el admin añade una persona sin móvil (repetirlo no la cambia)');
-- seguridad 0.90.3: una ausencia con el fin «zzzz» colgaba la app de todo el hogar.
do $$ begin
  perform public.sync_push('[{"table":"absences","row":{"id":"a-mala","household_id":"h1","member_id":null,"start_date":"2026-12-01","end_date":"zzzz","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z","deleted_at":null}}]');
  raise exception 'FALLA: se acepta una fecha mal formada';
exception when check_violation then raise notice 'ok · una fecha mal formada no se acepta';
end $$;
-- El nombre y el color de una persona se normalizan.
select public.add_offline_member('h1', '{"id":"m-rara","name":"Rara","color":"javascript:x","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z"}');
select pg_temp.check((select name = 'Rara' and color = '#3B5BA9' from public.members where id = 'm-rara'),
  'una persona con un color que no es #RRGGBB se guarda con valores válidos');
select public.sync_push(jsonb_build_array(jsonb_build_object('table', 'members', 'row',
  jsonb_build_object('id', 'm-rara', 'household_id', 'h1', 'name', repeat('x', 500), 'color', '#3B5BA9',
    'created_at', '2026-12-08T00:00:00.000Z', 'deleted_at', '2026-12-08T00:00:00.000Z',
    'updated_at', to_char((now() + interval '1 hour') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))));
select pg_temp.check((select char_length(name) = 120 and deleted_at is not null from public.members where id = 'm-rara'),
  'un nombre larguísimo se recorta a 120');
-- seguridad 0.90.2: una fecha del futuro al crear una persona (u otra fila por una función que
-- no es sync_push) se deja en ahora; si no, nadie podría cambiarla ni sacarla del hogar.
select public.add_offline_member('h1', '{"id":"m-futuro","name":"Futuro","color":"#D946A8","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2100-01-01T00:00:00.000Z"}');
select pg_temp.check((select updated_at < '2100' from public.members where id = 'm-futuro'),
  'una persona nueva con fecha del futuro se guarda con la de ahora');
-- (con una hora después de la recortada: si cayeran en el mismo milisegundo no sería más nueva)
select public.sync_push(jsonb_build_array(jsonb_build_object('table', 'members', 'row',
  jsonb_build_object('id', 'm-futuro', 'household_id', 'h1', 'name', 'Futuro', 'color', '#D946A8',
    'created_at', '2026-12-08T00:00:00.000Z', 'deleted_at', '2026-12-08T00:00:00.000Z',
    'updated_at', to_char((now() + interval '1 hour') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))));
select pg_temp.check((select deleted_at is not null from public.members where id = 'm-futuro'),
  'y el admin la puede sacar del hogar');
select pg_temp.as_user(:luis);
select pg_temp.check((select count(*) = 1 from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'members' and r -> 'row' ->> 'id' = 'm-abuela'), 'los demás la ven al sincronizar');
-- Su tarea hecha por otra persona cuenta para ella.
select public.sync_push('[{"table":"completions","row":{"id":"c-abuela","household_id":"h1","task_id":"t1","done_on":"2026-12-08","completed_at":"2026-12-08T10:00:00.000Z","minutes":10,"timed":0,"is_joint":0,"created_at":"2026-12-08T10:00:00.000Z","updated_at":"2026-12-08T10:00:00.000Z"}},
 {"table":"completion_members","row":{"completion_id":"c-abuela","member_id":"m-abuela"}}]');
select pg_temp.check(exists (select 1 from public.completion_members where completion_id = 'c-abuela' and member_id = 'm-abuela'),
  'se registra lo que hace la persona sin móvil');
select pg_temp.as_user(:ana);

-- Tareas encadenadas: la previa y los días se sincronizan.
select public.sync_push('[{"table":"tasks","row":{"id":"t-tender","household_id":"h1","room_id":"r1","title":"Recoger el tendedero","frequency_days":7,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":5,"start_date":"2026-12-08","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","open_to_all":0,"one_off":0,"after_task_id":"t1","after_days":2,"created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z","deleted_at":null}}]');
select pg_temp.check((select (r -> 'row' ->> 'after_days')::int = 2 and r -> 'row' ->> 'after_task_id' = 't1'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'tasks' and r -> 'row' ->> 'id' = 't-tender'), 'las tareas encadenadas se sincronizan');

-- Tareas en días concretos: el patrón se sincroniza.
select public.sync_push('[{"table":"tasks","row":{"id":"t-basura","household_id":"h1","room_id":"r1","title":"Sacar la basura","frequency_days":4,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":5,"start_date":"2026-12-08","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","open_to_all":0,"one_off":0,"recurrence":"w:1,4","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z","deleted_at":null}}]');
select pg_temp.check((select r -> 'row' ->> 'recurrence' = 'w:1,4'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'tasks' and r -> 'row' ->> 'id' = 't-basura'), 'las tareas en días concretos se sincronizan');

-- Momento del día (0.46): se sincroniza; un envío sin la columna (versión anterior) no lo borra.
select public.sync_push('[{"table":"tasks","row":{"id":"t-cena","household_id":"h1","room_id":"r1","title":"Recoger la cena","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-08","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","open_to_all":0,"one_off":0,"day_part":"night","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z","deleted_at":null}}]');
select public.sync_push('[{"table":"tasks","row":{"id":"t-cena","household_id":"h1","room_id":"r1","title":"Recoger la cena y la mesa","frequency_days":1,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-08","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","open_to_all":0,"one_off":0,"created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:01.000Z","deleted_at":null}}]');
select pg_temp.check((select r -> 'row' ->> 'day_part' = 'night' and r -> 'row' ->> 'title' = 'Recoger la cena y la mesa'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'tasks' and r -> 'row' ->> 'id' = 't-cena'), 'el momento del día se sincroniza y una versión anterior no lo borra');

-- Toda la casa (0.48): se sincroniza.
select public.sync_push('[{"table":"tasks","row":{"id":"t-polvo","household_id":"h1","room_id":"r1","title":"Quitar el polvo","frequency_days":7,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-08","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","open_to_all":0,"one_off":0,"whole_house":1,"created_at":"2026-12-08T00:00:00.000Z","updated_at":"2026-12-08T00:00:00.000Z","deleted_at":null}}]');
select pg_temp.check((select (r -> 'row' ->> 'whole_house')::int = 1
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'tasks' and r -> 'row' ->> 'id' = 't-polvo'), 'las tareas de toda la casa se sincronizan');

-- Gastos del hogar y pagos entre personas: se sincronizan y solo los ve el hogar.
select public.sync_push('[{"table":"expenses","row":{"id":"e-luz","household_id":"h1","spent_on":"2026-12-10","concept":"Luz","cost_cents":6420,"paid_by":"m-ana","to_member_id":null,"created_at":"2026-12-10T00:00:00.000Z","updated_at":"2026-12-10T00:00:00.000Z","deleted_at":null}},{"table":"expenses","row":{"id":"e-pago","household_id":"h1","spent_on":"2026-12-11","concept":"Pago","cost_cents":1500,"paid_by":"m-ana","to_member_id":"m-ana","created_at":"2026-12-11T00:00:00.000Z","updated_at":"2026-12-11T00:00:00.000Z","deleted_at":null}},{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","expense_shares":"{\"m-ana\":60}","created_at":"2026-12-10T00:00:00.000Z","updated_at":"2026-12-10T00:00:01.000Z","deleted_at":null}}]');
select pg_temp.check((select count(*) = 2 from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'expenses'), 'los gastos del hogar se sincronizan');
select pg_temp.check((select r -> 'row' ->> 'expense_shares' = '{"m-ana":60}'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'household_settings'), 'el reparto del gasto se sincroniza');

-- Pasos de una tarea: se sincronizan con su marca.
select public.sync_push('[{"table":"task_steps","row":{"id":"s1","household_id":"h1","task_id":"t1","title":"Espejo","position":0,"checked_at":"2026-12-08T10:00:00.000Z","created_at":"2026-12-08T10:00:00.000Z","updated_at":"2026-12-08T10:00:00.000Z"}}]');
select pg_temp.check((select r -> 'row' ->> 'title' = 'Espejo' and r -> 'row' ->> 'checked_at' is not null
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'task_steps'), 'los pasos de una tarea se sincronizan');

-- Tareas quitadas de hoy (0.44): se sincronizan con su motivo; un motivo desconocido no entra.
select public.sync_push('[{"table":"task_skips","row":{"id":"k1","household_id":"h1","task_id":"t1","member_id":"m-ana","day":"2026-12-08","due":"2026-12-07","reason":"not_needed","created_at":"2026-12-08T10:00:00.000Z","updated_at":"2026-12-08T10:00:00.000Z"}}]');
select pg_temp.check((select r -> 'row' ->> 'reason' = 'not_needed'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'task_skips'), 'las tareas quitadas de hoy se sincronizan con su motivo');
do $$ begin
  perform public.sync_push('[{"table":"task_skips","row":{"id":"k2","household_id":"h1","task_id":"t1","member_id":"m-ana","day":"2026-12-08","due":"2026-12-07","reason":"pereza","created_at":"2026-12-08T10:00:00.000Z","updated_at":"2026-12-08T10:00:00.000Z"}}]');
exception when others then null;
end $$;
select pg_temp.check(not exists (select 1 from public.task_skips where id = 'k2'),
  'un motivo que no es de la lista no se guarda');

-- Gastos de la compra: el importe y quién pagó se sincronizan; una versión anterior que no
-- los envía (p. ej. al deshacer) no los borra.
select public.sync_push('[{"table":"completions","row":{"id":"c-compra","household_id":"h1","task_id":"t1","done_on":"2026-12-08","completed_at":"2026-12-08T11:00:00.000Z","minutes":30,"timed":0,"is_joint":0,"cost_cents":4250,"paid_by":"m-ana","created_at":"2026-12-08T11:00:00.000Z","updated_at":"2026-12-08T11:00:00.000Z"}}]');
select public.sync_push('[{"table":"completions","row":{"id":"c-compra","household_id":"h1","task_id":"t1","done_on":"2026-12-08","completed_at":"2026-12-08T11:00:00.000Z","minutes":30,"timed":0,"is_joint":0,"created_at":"2026-12-08T11:00:00.000Z","updated_at":"2026-12-08T11:05:00.000Z"}}]');
select pg_temp.check((select (r -> 'row' ->> 'cost_cents')::int = 4250 and r -> 'row' ->> 'paid_by' = 'm-ana'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'completions' and r -> 'row' ->> 'id' = 'c-compra'), 'los gastos de la compra se sincronizan');

-- Avisos push: cada uno guarda su token; la función avisa a los demás.
select pg_temp.as_user(:luis);
select public.set_push_token('h1', 'token-de-luis-0000000000000000');
select pg_temp.as_user(:ana);
select public.set_push_token('h1', 'token-de-ana-viejo-000000000000');
select public.set_push_token('h1', 'token-de-ana-nuevo-000000000000');
do $$ begin
  perform public.push_targets('h1', '00000000-0000-0000-0000-00000000000a');
  raise exception 'FALLA: la app pudo leer tokens';
exception when insufficient_privilege then raise notice 'ok · la app no lee los tokens de nadie';
end $$;
reset role;
set role service_role;
select pg_temp.check((select array_agg(t) = array['token-de-luis-0000000000000000']
  from public.push_targets('h1', :ana::uuid) t), 'Ana avisa a Luis y no a sí misma');
select pg_temp.check((select array_agg(t order by t) = array['token-de-ana-nuevo-000000000000']
  from public.push_targets('h1', :luis::uuid) t), 'solo vale el último token de cada móvil');
do $$ begin
  perform public.push_targets('h1', '00000000-0000-0000-0000-00000000000e');
  raise exception 'FALLA: Eva pide tokens de un hogar ajeno';
exception when insufficient_privilege then raise notice 'ok · solo se avisa dentro del propio hogar';
end $$;
select public.drop_push_tokens(array['token-de-luis-0000000000000000']);
select pg_temp.check(not exists (select 1 from public.push_targets('h1', :ana::uuid)),
  'los tokens caducados se borran');
reset role;
select pg_temp.as_user(:eva);
do $$ begin
  perform public.set_push_token('h1', 'token-de-eva-0000000000000000');
  raise exception 'FALLA: Eva guarda un token en un hogar ajeno';
exception when insufficient_privilege then raise notice 'ok · nadie de fuera guarda tokens';
end $$;
select pg_temp.as_user(:ana);

-- Sacar a Luis le quita el acceso.
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis M.","color":"#3B5BA9","created_at":"x","updated_at":"2026-12-09T00:00:00.000Z","deleted_at":"2026-12-09T00:00:00.000Z"}}]');
select pg_temp.as_user(:luis);
do $$ begin
  perform public.sync_pull('h1', null);
  raise exception 'FALLA: Luis sigue teniendo acceso';
exception when insufficient_privilege then raise notice 'ok · quien sale del hogar pierde el acceso';
end $$;

-- ── Fase 5 ──────────────────────────────────────────────────────────────
\set nuevo '\'00000000-0000-0000-0000-00000000000f\''
select pg_temp.as_user(:ana);
select public.sync_push('[
 {"table":"absences","row":{"id":"a1","household_id":"h1","member_id":null,"start_date":"2026-12-20","end_date":"2026-12-27","created_at":"2026-12-09T00:00:00.000Z","updated_at":"2026-12-09T00:00:00.000Z"}},
 {"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"demanding","created_at":"2026-12-09T00:00:00.000Z","updated_at":"2026-12-09T00:00:00.000Z"}},
 {"table":"profiles","row":{"id":"m-ana","household_id":"h1","wake_minutes":420,"sleep_minutes":1380,"away_mask":31,"away_from":540,"away_to":1080,"telework_mask":0,"preferences":"{\"Fregar\":\"like\"}","created_at":"2026-12-09T00:00:00.000Z","updated_at":"2026-12-09T00:00:00.000Z"}}
]');
select pg_temp.check((select count(*) = 3 from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' in ('absences', 'household_settings', 'profiles')), 'ausencias, ajustes y perfil se sincronizan');
do $$ begin
  perform public.sync_push('[{"table":"household_settings","row":{"id":"otro","household_id":"h1","strictness":"normal","created_at":"x","updated_at":"x"}}]');
  raise exception 'FALLA: ajustes con otro id';
exception when insufficient_privilege then raise notice 'ok · los ajustes son los del propio hogar';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"profiles","row":{"id":"m-nadie","household_id":"h1","created_at":"x","updated_at":"x"}}]');
  raise exception 'FALLA: perfil de alguien que no existe';
exception when insufficient_privilege then raise notice 'ok · el perfil es de una persona del hogar';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"invites","row":{"token_hash":"x"}}]');
  raise exception 'FALLA: se subió a una tabla no sincronizable';
exception when insufficient_privilege then raise notice 'ok · solo se suben las tablas sincronizadas';
end $$;

-- Código de recuperación.
select public.set_recovery('m-ana', 'ABCD-EFGH-JKLM-NPQR-STUV');
do $$ begin
  perform public.set_recovery('m-ana', 'ABC');
  raise exception 'FALLA: código corto aceptado';
exception when invalid_parameter_value then raise notice 'ok · el código tiene al menos 20 caracteres';
end $$;
select pg_temp.as_user(:eva);
do $$ begin
  perform public.set_recovery('m-ana', 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
  raise exception 'FALLA: Eva cambió el código de Ana';
exception when insufficient_privilege then raise notice 'ok · nadie cambia el código de otra persona';
end $$;
select pg_temp.check(public.recover('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ') is null, 'un código inventado no vale');

-- Ana cambia de móvil (usuario nuevo) y recupera el hogar con su código, escrito como sea.
select pg_temp.as_user(:nuevo);
select pg_temp.check(public.recover('abcd efgh jklm npqr stuv') ->> 'member_id' = 'm-ana',
  'el código recupera a la persona');
select pg_temp.check(jsonb_array_length(public.sync_pull('h1', null) -> 'rows') > 0,
  'el móvil nuevo ve el hogar');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_pull('h1', null);
  raise exception 'FALLA: el móvil viejo sigue entrando';
exception when insufficient_privilege then raise notice 'ok · el móvil anterior pierde el acceso';
end $$;

-- Invitación de reingreso: desde el móvil nuevo se devuelve el acceso al viejo.
select pg_temp.as_user(:nuevo);
select public.create_invite('h1', 'm-ana') as back \gset
select pg_temp.as_user(:ana);
select pg_temp.check(public.accept_invite(:'back', '{"id":"no-se-usa"}') = 'h1', 'reingreso aceptado');
select pg_temp.check((select user_id = :ana::uuid from public.members where id = 'm-ana')
  and not exists (select 1 from public.members where id = 'no-se-usa'),
  'el reingreso devuelve la misma persona, sin crear otra');

-- Límite de intentos.
select pg_temp.as_user(:eva);
do $$
declare i int;
begin
  -- Eva ya lleva 1 intento: 9 más llegan al límite.
  for i in 1..9 loop
    if public.recover('XXXX-XXXX-XXXX-XXXX-XXX' || i) is not null then
      raise exception 'FALLA: código falso aceptado';
    end if;
  end loop;
  perform public.recover('ABCD-EFGH-JKLM-NPQR-STUV');
  raise exception 'FALLA: sin límite de intentos';
exception when raise_exception then
  if sqlerrm like 'FALLA%' then raise; end if;
  raise notice 'ok · máximo 10 intentos por hora (%)', sqlerrm;
end $$;

-- Buzón de sugerencias: solo desde el hogar, sin duplicar y como mucho 5 al día.
select pg_temp.as_user(:ana);
select pg_temp.check(public.send_feedback('h1', 'sug-00000001', 'idea', '  Un modo vacaciones  ', null, null)
  = public.send_feedback('h1', 'sug-00000001', 'idea', 'Un modo vacaciones', null, null),
  'reenviar una sugerencia no la duplica');
select public.send_feedback('h1', 'sug-0000000' || n, 'fallo', 'Algo falla', 'yo@example.com', '{"app":"0.32.0"}')
from generate_series(2, 5) n;
do $$ begin
  perform public.send_feedback('h1', 'sug-00000006', 'otra', 'La sexta', null, null);
  raise exception 'FALLA: más de 5 sugerencias en un día';
exception when sqlstate '54000' then raise notice 'ok · como mucho 5 sugerencias al día';
end $$;
do $$ begin
  perform count(*) from public.feedback;
  raise exception 'FALLA: la app lee las sugerencias';
exception when insufficient_privilege then raise notice 'ok · la app no lee las sugerencias';
end $$;
select pg_temp.as_user(:eva);
do $$ begin
  perform public.send_feedback('h1', 'sug-eva-0001', 'idea', 'Hola', null, null);
  raise exception 'FALLA: alguien de fuera manda sugerencias';
exception when insufficient_privilege then raise notice 'ok · solo el hogar manda sugerencias';
end $$;
reset role;
select pg_temp.check((select count(*) = 5 and min(body) = 'Algo falla' and bool_or(body = 'Un modo vacaciones')
  from public.feedback), 'se guardan recortadas');

-- Estado del servidor: con todas las migraciones no falta ninguna.
select pg_temp.as_user(:ana);
select pg_temp.check(public.schema_status() -> 'missing' = '[]'::jsonb, 'el servidor tiene todas las migraciones');
select pg_temp.check(public.schema_status() ->> 'min_app' = '0.102.0', 'el servidor dice la versión mínima de la app');
reset role;
-- Si falta una del medio, se detecta (se deshace al final del bloque).
begin;
alter table public.completions drop column prev_pinned_minutes;
select pg_temp.as_user(:ana);
select pg_temp.check(public.schema_status() -> 'missing' = '["20261208000000_planificar.sql"]'::jsonb,
  'detecta una migración saltada');
rollback;

-- Seguridad (0.58): nadie saca a otra persona ni se queda con su identidad sin permiso.
begin;
create function pg_temp.later() returns text language sql as $$
  select to_char((clock_timestamp() + interval '1 hour') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
grant execute on function pg_temp.later() to authenticated;
\set o '\'00000000-0000-0000-0000-0000000000f1\''
\set x '\'00000000-0000-0000-0000-0000000000f2\''
\set y '\'00000000-0000-0000-0000-0000000000f3\''
\set z '\'00000000-0000-0000-0000-0000000000f4\''
select pg_temp.as_user(:o);
select public.register_household('{"id":"hs","name":"Casa S","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}',
  '{"id":"m-o","name":"Olga","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}');
select set_config('t.inv1', public.create_invite('hs'), false);
select set_config('t.inv2', public.create_invite('hs'), false);
select pg_temp.as_user(:x);
select public.accept_invite(current_setting('t.inv1'), '{"id":"m-x","name":"Xavi","color":"#222222","created_at":"2026-12-02T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z"}');
select pg_temp.as_user(:y);
select public.accept_invite(current_setting('t.inv2'), '{"id":"m-y","name":"Yago","color":"#333333","created_at":"2026-12-03T00:00:00.000Z","updated_at":"2026-12-03T00:00:00.000Z"}');

-- Xavi (sin ser admin) intenta sacar a Olga, que creó el hogar, y a Yago, y borrar el hogar.
select pg_temp.as_user(:x);
select public.sync_push('[
 {"table":"members","row":{"id":"m-o","household_id":"hs","name":"Olga","color":"#111111","updated_at":"2026-12-10T00:00:00.000Z","deleted_at":"2026-12-10T00:00:00.000Z"}},
 {"table":"members","row":{"id":"m-y","household_id":"hs","name":"Yaguito","color":"#333333","updated_at":"2026-12-10T00:00:00.000Z","deleted_at":"2026-12-10T00:00:00.000Z"}},
 {"table":"households","row":{"id":"hs","name":"Casa S","updated_at":"2026-12-10T00:00:00.000Z","deleted_at":"2026-12-10T00:00:00.000Z"}}
]');
reset role;
select pg_temp.check((select deleted_at is null from public.members where id = 'm-o'), 'nadie saca a quien creó el hogar');
select pg_temp.check((select deleted_at is null and name = 'Yago' from public.members where id = 'm-y'), 'sin ser admin no se cambia a otra persona');
select pg_temp.check((select deleted_at is null from public.households where id = 'hs'), 'sin crearlo no se borra el hogar');
select pg_temp.check((select updated_at > '2026-12-10T00:00:00.000Z' from public.members where id = 'm-o'),
  'la fila buena vuelve más nueva, para que el móvil deshaga su cambio');

-- Su propia fila sí la cambia, y las fechas del futuro se recortan.
select pg_temp.as_user(:x);
select public.sync_push('[{"table":"members","row":{"id":"m-x","household_id":"hs","name":"Xavier","color":"#222222","updated_at":"2999-01-01T00:00:00.000Z","deleted_at":null}}]');
reset role;
select pg_temp.check((select name = 'Xavier' and updated_at < '2100' from public.members where id = 'm-x'),
  'cada cual cambia su nombre; una fecha del futuro se deja en ahora');

-- «Quién la hizo» solo con personas del hogar.
select pg_temp.as_user(:x);
select public.sync_push('[
 {"table":"rooms","row":{"id":"rs","household_id":"hs","name":"Baño","type":"bano","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}},
 {"table":"tasks","row":{"id":"ts","household_id":"hs","room_id":"rs","title":"Limpiar","frequency_days":7,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","assigned_member_id":"m-x","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}},
 {"table":"completions","row":{"id":"cs","household_id":"hs","task_id":"ts","done_on":"2026-12-05","completed_at":"2026-12-05T10:00:00.000Z","minutes":10,"timed":0,"is_joint":0,"created_at":"2026-12-05T10:00:00.000Z","updated_at":"2026-12-05T10:00:00.000Z"}},
 {"table":"completion_members","row":{"completion_id":"cs","member_id":"m-ana"}},
 {"table":"completion_members","row":{"completion_id":"cs","member_id":"m-x"}}
]');
reset role;
select pg_temp.check((select array_agg(member_id order by member_id) = '{m-x}' from public.completion_members where completion_id = 'cs'),
  '«quién la hizo» ignora personas de otro hogar');

-- Xavi no puede pasar a Olga ni a Yago a un móvil nuevo; sí a sí mismo.
select pg_temp.as_user(:x);
do $$ begin
  perform public.create_invite('hs', 'm-o');
  raise exception 'FALLA: Xavi creó un «Nuevo móvil» de Olga';
exception when insufficient_privilege then raise notice 'ok · sin ser admin no se pasa a otra persona a otro móvil';
end $$;
do $$ begin
  perform public.create_invite('hs', 'm-y');
  raise exception 'FALLA: Xavi creó un «Nuevo móvil» de Yago';
exception when insufficient_privilege then raise notice 'ok · ni a quien no es admin';
end $$;
select pg_temp.check(public.create_invite('hs', 'm-x') is not null, 'cada cual se pasa a sí mismo a un móvil nuevo');

-- Olga hace admin a Xavi: ya puede sacar a Yago, pero no a Olga ni pasarla a otro móvil.
select pg_temp.as_user(:o);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"hs","household_id":"hs","strictness":"normal","admin_member_ids":"[\"m-x\"]","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-11T00:00:00.000Z"}}]');
select pg_temp.as_user(:x);
select pg_temp.check(public.create_invite('hs', 'm-y') is not null, 'un admin pasa a otra persona a un móvil nuevo');
do $$ begin
  perform public.create_invite('hs', 'm-o');
  raise exception 'FALLA: un admin creó un «Nuevo móvil» de quien creó el hogar';
exception when insufficient_privilege then raise notice 'ok · a quien creó el hogar, solo ella';
end $$;
-- Con la hora de ahora: el intento anterior dejó las filas con la fecha de hoy.
select public.sync_push(jsonb_build_array(
  jsonb_build_object('table', 'members', 'row', jsonb_build_object('id', 'm-o', 'household_id', 'hs',
    'name', 'Olga', 'color', '#111111', 'updated_at', pg_temp.later(), 'deleted_at', pg_temp.later())),
  jsonb_build_object('table', 'members', 'row', jsonb_build_object('id', 'm-y', 'household_id', 'hs',
    'name', 'Yago', 'color', '#333333', 'updated_at', pg_temp.later(), 'deleted_at', pg_temp.later()))));
reset role;
select pg_temp.check((select deleted_at is null from public.members where id = 'm-o'), 'un admin tampoco saca a quien creó el hogar');
select pg_temp.check((select deleted_at is not null from public.members where id = 'm-y'), 'un admin saca a otra persona');

-- Quien creó el hogar puede borrarlo; y más de 20 invitaciones en una hora, no.
select pg_temp.as_user(:o);
do $$ begin
  for i in 1..25 loop perform public.create_invite('hs'); end loop;
  raise exception 'FALLA: sin límite de invitaciones';
exception when program_limit_exceeded then raise notice 'ok · máximo 20 invitaciones por hora';
end $$;
select public.sync_push(jsonb_build_array(jsonb_build_object('table', 'households', 'row',
  jsonb_build_object('id', 'hs', 'name', 'Casa S', 'updated_at', pg_temp.later(), 'deleted_at', pg_temp.later()))));
reset role;
select pg_temp.check((select deleted_at is not null from public.households where id = 'hs'), 'quien creó el hogar puede borrarlo');

-- Funciones con permisos del dueño: pg_temp al final del search_path y sin acceso anónimo.
select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%pg_temp')),
  'todas las funciones del dueño acaban su search_path en pg_temp');
select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f' and p.proconfig is null
    and p.prorettype <> 'trigger'::regtype
    and not exists (select 1 from pg_depend d join pg_extension e on e.oid = d.refobjid
      where d.objid = p.oid and d.deptype = 'e')),
  'todas las funciones fijan su search_path (seguridad 13)');
select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  'ninguna función se puede llamar sin sesión');
select pg_temp.check(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
    and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'insert,update,delete')
         or has_table_privilege('anon', c.oid, 'select'))),
  'todas las tablas con RLS y sin escritura directa');
rollback;

-- Límites (0.62): nadie llena el servidor ni manda avisos sin parar.
begin;
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push(jsonb_build_array(jsonb_build_object('table', 'rooms', 'row', jsonb_build_object(
    'id', 'r-big', 'household_id', 'h1', 'name', repeat('x', 4001), 'type', 'otra', 'sort_order', 9,
    'created_at', '2026-12-01T00:00:00.000Z', 'updated_at', '2026-12-01T00:00:00.000Z'))));
  raise exception 'FALLA: aceptó un texto enorme';
exception when program_limit_exceeded then raise notice 'ok · un texto de más de 4000 caracteres no entra';
end $$;
select public.sync_push((select jsonb_agg(jsonb_build_object('table', 'rooms', 'row', jsonb_build_object(
  'id', 'r-cap' || i, 'household_id', 'h1', 'name', 'Hab ' || i, 'type', 'otra', 'sort_order', i,
  'created_at', '2026-12-01T00:00:00.000Z', 'updated_at', '2026-12-01T00:00:00.000Z')))
  from generate_series(1, 200 - (select count(*)::int from public.rooms where household_id = 'h1' and deleted_at is null)) i));
do $$ begin
  perform public.sync_push('[{"table":"rooms","row":{"id":"r-over","household_id":"h1","name":"Una más","type":"otra","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}}]');
  raise exception 'FALLA: pasó del máximo de habitaciones';
exception when program_limit_exceeded then raise notice 'ok · máximo de 200 habitaciones por hogar';
end $$;
-- Cambiar una que ya existe sigue funcionando en el máximo.
select public.sync_push('[{"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Cocina grande","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-20T00:00:00.000Z"}}]');
reset role;
select pg_temp.check((select name = 'Cocina grande' from public.rooms where id = 'r1'), 'en el máximo se puede cambiar lo que hay');
select pg_temp.check((select count(*) = 0 from unnest(public.synced_tables()) t
  where not exists (select 1 from pg_trigger where tgname = t || '_limits')), 'todas las tablas que sincronizan tienen límites');
delete from public.push_log;
do $$ begin
  for i in 1..60 loop perform public.push_targets('h1', '00000000-0000-0000-0000-00000000000a'); end loop;
end $$;
do $$ begin
  perform public.push_targets('h1', '00000000-0000-0000-0000-00000000000a');
  raise exception 'FALLA: sin límite de avisos';
exception when program_limit_exceeded then raise notice 'ok · máximo de 60 avisos cada 10 minutos';
end $$;
rollback;

-- Nota de la tarea (0.63): se sube y se baja, con longitud máxima.
begin;
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"tasks","row":{"id":"t1","household_id":"h1","room_id":"r1","title":"Fregar","frequency_days":1,"intensity":1,"mode":"rotating","est_minutes":10,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-21T00:00:00.000Z","note":"Jabón bajo el fregadero"}}]');
select pg_temp.check((select r -> 'row' ->> 'note' = 'Jabón bajo el fregadero' from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'tasks' and r -> 'row' ->> 'id' = 't1'), 'la nota de la tarea sincroniza');
do $$ begin
  perform public.sync_push(jsonb_build_array(jsonb_build_object('table', 'tasks', 'row', jsonb_build_object(
    'id', 't1', 'household_id', 'h1', 'room_id', 'r1', 'title', 'Fregar', 'frequency_days', 1, 'intensity', 1,
    'mode', 'rotating', 'est_minutes', 10, 'start_date', '2026-12-01', 'created_at', '2026-12-01T00:00:00.000Z',
    'updated_at', '2026-12-22T00:00:00.000Z', 'note', repeat('x', 1001)))));
  raise exception 'FALLA: aceptó una nota enorme';
exception when check_violation then raise notice 'ok · una nota de más de 1000 caracteres no entra';
end $$;
reset role;
rollback;

-- Grupo del hogar (0.79): el enlace sincroniza y solo se aceptan los de WhatsApp, Telegram o Signal.
begin;
select pg_temp.as_user(:ana);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2027-01-08T00:00:00.000Z","group_link":"https://chat.whatsapp.com/AbCdEf1234567890XyZ"}}]');
select pg_temp.check((select r -> 'row' ->> 'group_link' = 'https://chat.whatsapp.com/AbCdEf1234567890XyZ'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'household_settings'), 'el enlace del grupo sincroniza');
do $$ begin
  perform public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","created_at":"2026-12-08T00:00:00.000Z","updated_at":"2027-01-08T01:00:00.000Z","group_link":"https://example.com/phishing"}}]');
  raise exception 'FALLA: aceptó un enlace cualquiera';
exception when check_violation then raise notice 'ok · solo enlaces de grupo de WhatsApp, Telegram o Signal';
end $$;
reset role;
rollback;

-- Tamaño de cada envío (0.64).
begin;
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push((select jsonb_agg(jsonb_build_object('table', 'rooms', 'row', jsonb_build_object('id', 'x' || i)))
    from generate_series(1, 501) i));
  raise exception 'FALLA: aceptó más de 500 filas';
exception when program_limit_exceeded then raise notice 'ok · como mucho 500 filas por envío';
end $$;
do $$ begin
  perform public.sync_push('{"table":"rooms"}');
  raise exception 'FALLA: aceptó un envío que no es una lista';
exception when invalid_parameter_value then raise notice 'ok · el envío tiene que ser una lista';
end $$;
reset role;
rollback;

-- Derechos sobre los datos y plazos (0.65).
begin;
\set f1 '\'00000000-0000-0000-0000-0000000000d1\''
\set f2 '\'00000000-0000-0000-0000-0000000000d2\''
\set f3 '\'00000000-0000-0000-0000-0000000000d3\''
insert into auth.users values (:f1), (:f2), (:f3);
select pg_temp.as_user(:f1);
select public.register_household('{"id":"hd","name":"Casa D","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}',
  '{"id":"m-d1","name":"Dora","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}');
select set_config('t.invd', public.create_invite('hd'), false);
select pg_temp.as_user(:f2);
select public.accept_invite(current_setting('t.invd'), '{"id":"m-d2","name":"Diego","color":"#222222","created_at":"2026-12-02T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z"}');
select public.sync_push('[{"table":"absences","row":{"id":"ab-d2","household_id":"hd","member_id":"m-d2","start_date":"2026-12-10","end_date":"2026-12-12","created_at":"2026-12-02T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z"}}]');
do $$ begin
  perform public.delete_household('hd');
  raise exception 'FALLA: borró el hogar sin haberlo creado';
exception when insufficient_privilege then raise notice 'ok · solo quien creó el hogar lo borra';
end $$;
-- Diego se olvida: sale anonimizado, sin ausencias ni usuario; el hogar sigue.
select public.forget_me();
reset role;
select pg_temp.check((select name = 'Persona que se fue' and user_id is null and deleted_at is not null
  from public.members where id = 'm-d2'), 'olvidarme anonimiza mi persona y me saca del hogar');
select pg_temp.check((select deleted_at is not null from public.absences where id = 'ab-d2'), 'olvidarme borra mis ausencias');
select pg_temp.check(not exists (select 1 from auth.users where id = :f2), 'olvidarme borra mi usuario');
select pg_temp.check(exists (select 1 from public.households where id = 'hd'), 'el hogar sigue para los demás');
-- Plazos: lo borrado hace más de 90 días desaparece; lo reciente, no.
update public.absences set deleted_at = '2026-01-01T00:00:00.000Z' where id = 'ab-d2';
select public.purge_expired();
select pg_temp.check(not exists (select 1 from public.absences where id = 'ab-d2'), 'lo borrado hace más de 90 días desaparece');
-- Dora, la última con móvil, se olvida: el hogar entero se borra.
select pg_temp.as_user(:f1);
select public.forget_me();
reset role;
select pg_temp.check(not exists (select 1 from public.households where id = 'hd')
  and not exists (select 1 from public.members where household_id = 'hd'), 'si no queda nadie con móvil, el hogar se borra');
-- Quien lo creó puede borrar su hogar.
select pg_temp.as_user(:f3);
select public.register_household('{"id":"he","name":"Casa E","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}',
  '{"id":"m-e","name":"Eli","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}');
select public.sync_push('[{"table":"rooms","row":{"id":"r-e","household_id":"he","name":"Cocina","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}}]');
select public.delete_household('he');
reset role;
select pg_temp.check(not exists (select 1 from public.rooms where household_id = 'he')
  and not exists (select 1 from public.households where id = 'he'), 'quien creó el hogar lo borra del servidor');
-- Sexta fase: un hogar borrado a propósito no vuelve desde el móvil de otra persona.
select pg_temp.check((select reason = 'deleted' and owner_member_id = 'm-e'
  from public.household_tombstones where household_id = 'he'), 'borrar el hogar deja una marca sin datos');
\set f4 '\'00000000-0000-0000-0000-0000000000d4\''
insert into auth.users values (:f4);
select pg_temp.as_user(:f4);
do $$ begin
  perform public.restore_household('{"id":"he","name":"Casa E"}',
    '[{"id":"m-e","name":"Eli","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"},
      {"id":"m-f","name":"Fran","color":"#222222","created_at":"2026-12-02T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z"}]', 'm-f');
  raise exception 'FALLA: otra persona volvió a crear un hogar que su dueña borró';
exception when insufficient_privilege then raise notice 'ok · un hogar borrado por quien lo creó no vuelve desde otro móvil';
end $$;
select pg_temp.as_user(:f3);
select public.restore_household('{"id":"he","name":"Casa E","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}',
  '[{"id":"m-e","name":"Eli","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}]', 'm-e');
reset role;
select pg_temp.check(exists (select 1 from public.households where id = 'he')
  and not exists (select 1 from public.household_tombstones where household_id = 'he'),
  'quien lo creó sí puede volver a subirlo con su copia');
rollback;

-- Aviso de incidente (0.66).
begin;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.check(public.current_notice() is null, 'sin aviso, no hay nada que enseñar');
reset role;
insert into public.app_notices (id, title, body) values ('inc-1', 'Aviso de seguridad', 'Texto');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.check(public.current_notice() ->> 'id' = 'inc-1', 'el aviso activo llega a la app');
do $$ begin
  perform 1 from public.app_notices;
  raise exception 'FALLA: la tabla de avisos se puede leer directamente';
exception when insufficient_privilege then raise notice 'ok · los avisos solo se leen con current_notice()';
end $$;
reset role;
do $$ begin
  insert into public.app_notices (id, title, body, url) values ('inc-2', 'T', 'B', 'http://x');
  raise exception 'FALLA: aceptó un enlace sin https';
exception when check_violation then raise notice 'ok · el enlace del aviso tiene que ser https';
end $$;
rollback;

-- Análisis de uso (0.70).
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.check(public.record_usage('[
  {"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"bienvenida.paso1","app_version":"0.70.0","os":34,"theme":"dark","big_font":false,"people":"2"},
  {"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"pantalla","screen":"/hoy","at":"2099-01-01T00:00:00Z"},
  {"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"hogar.creado"},
  {"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"tarea.hecha"},
  {"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"error","screen":"/estadisticas","detail":"TypeError: x\nat y"}
]'::jsonb) = 5, 'la app envía sus eventos de uso');
do $$ begin
  perform public.record_usage('[{"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"Hola Ana"}]');
  raise exception 'FALLA: aceptó un nombre de evento con texto libre';
exception when check_violation then raise notice 'ok · los nombres de evento no admiten texto libre';
end $$;
do $$ begin
  perform public.record_usage('[{"install_id":"11111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"a"},{"install_id":"31111111-1111-1111-1111-111111111111","session_id":"21111111-1111-1111-1111-111111111111","name":"b"}]');
  raise exception 'FALLA: mezcló instalaciones en un lote';
exception when invalid_parameter_value then raise notice 'ok · un lote es de una sola instalación';
end $$;
do $$ begin
  perform 1 from public.usage_events;
  raise exception 'FALLA: los eventos se pueden leer directamente';
exception when insufficient_privilege then raise notice 'ok · los eventos no se leen directamente';
end $$;
select pg_temp.check(not public.is_operator(), 'quien no es operador no lo es');
do $$ begin
  perform public.usage_summary(7);
  raise exception 'FALLA: el panel se abre sin ser operador';
exception when insufficient_privilege then raise notice 'ok · el panel es solo para operadores';
end $$;
do $$ begin
  perform public.server_health(7);
  raise exception 'FALLA: la salud del servidor se ve sin ser operador';
exception when insufficient_privilege then raise notice 'ok · la salud del servidor es solo para operadores';
end $$;
reset role;
select pg_temp.check((select max(at) <= now() from public.usage_events), 'una hora del futuro se guarda como ahora');
update public.usage_events set at = now() - case name
  when 'bienvenida.paso1' then interval '4 hours' when 'pantalla' then interval '3 hours'
  when 'hogar.creado' then interval '2 hours' when 'tarea.hecha' then interval '1 hour' else interval '0' end;
insert into public.app_operators (user_id) values ('00000000-0000-0000-0000-0000000000a2');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.check(public.is_operator(), 'el operador lo es');
select pg_temp.check((public.usage_summary(7) ->> 'active')::int = 1
  and (public.usage_summary(7) ->> 'tasks_done')::int = 1
  and (public.usage_summary(7) ->> 'dark')::int = 1, 'el resumen cuenta activos, tareas y ajustes');
select pg_temp.check(jsonb_array_length(public.usage_journeys(7) -> 'paths') >= 1, 'salen los recorridos');
select pg_temp.check((select array_agg((x ->> 'n')::int order by ord) = '{1,1,1}'
  from jsonb_array_elements(public.usage_funnel('{bienvenida.paso1,hogar.creado,tarea.hecha}', 7)) with ordinality as t(x, ord)),
  'el funnel sigue a la instalación paso a paso');
select pg_temp.check((select array_agg((x ->> 'n')::int order by ord) = '{1,0}'
  from jsonb_array_elements(public.usage_funnel('{tarea.hecha,bienvenida.paso1}', 7)) with ordinality as t(x, ord)),
  'el funnel respeta el orden');
select pg_temp.check((public.usage_errors(7) -> 0 ->> 'message') = 'TypeError: x', 'los errores se agrupan por su primera línea');
select pg_temp.check((public.server_health(7) ->> 'errors')::int >= 1
  and (public.server_health(7) ->> 'sync_errors')::int = 0
  and (public.server_health(7) ->> 'installs')::int >= 1
  and public.server_health(7) ?& array['households', 'households_active', 'people_seen', 'pushes',
    'feedback_unsent', 'error_installs', 'sync_error_installs', 'db_mb'],
  'la salud del servidor cuenta errores e instalaciones, sin datos de los hogares');
reset role;
update public.usage_events set at = now() - interval '91 days';
select public.purge_expired();
select pg_temp.check(not exists (select 1 from public.usage_events), 'los eventos de más de 90 días se borran');
rollback;

-- Restaurar una copia de un hogar que el servidor ya no tiene (D3, 0.71). Raúl no lo creó.
\set r1 '\'00000000-0000-0000-0000-0000000000f1\''
\set r2 '\'00000000-0000-0000-0000-0000000000f2\''
insert into auth.users values (:r1), (:r2);
select pg_temp.as_user(:r2);
select public.restore_household(
  '{"id":"hr","name":"Casa R","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-05T00:00:00.000Z"}',
  '[{"id":"m-r1","name":"Rosa","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","user_id":"basura"},
    {"id":"m-r2","name":"Raúl","color":"#222222","created_at":"2026-12-02T00:00:00.000Z","updated_at":"2026-12-02T00:00:00.000Z"},
    {"id":"m-r3","name":"Persona que se fue","color":"#333333","created_at":"2026-12-03T00:00:00.000Z","updated_at":"2026-12-04T00:00:00.000Z","deleted_at":"2026-12-04T00:00:00.000Z"}]',
  'm-r2', '["m-r2", "m-otro"]');
-- Repetirlo no hace nada.
select public.restore_household('{"id":"hr","name":"Casa R"}', '[]', 'm-r2');
select public.sync_push('[
 {"table":"rooms","row":{"id":"rr1","household_id":"hr","name":"Cocina","type":"cocina","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}},
 {"table":"household_settings","row":{"id":"hr","household_id":"hr","strictness":"demanding","admin_member_ids":"[]","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-05T00:00:00.000Z"}}]');
reset role;
select pg_temp.check((select user_id = :r2 from public.members where id = 'm-r2')
  and (select user_id is null from public.members where id = 'm-r1'),
  'restaurar: quien restaura vuelve a ser su persona y las demás quedan sin móvil');
select pg_temp.check((select deleted_at is not null from public.members where id = 'm-r3'),
  'restaurar: quien se fue sigue fuera (pero el historial la conoce)');
select pg_temp.check(public.household_owner('hr') = 'm-r1', 'restaurar: el dueño sigue siendo quien creó el hogar');
select pg_temp.check((select admin_member_ids = '["m-r2"]' and strictness = 'demanding'
  from public.household_settings where id = 'hr'),
  'restaurar: se quedan los admins de la copia (solo personas del hogar) y lo demás se sube');
select pg_temp.check(exists (select 1 from public.rooms where id = 'rr1'), 'restaurar: después se sube lo de la copia');
select pg_temp.as_user(:r2);
select pg_temp.check(public.is_household_admin('hr'), 'restaurar: Raúl sigue siendo admin');
select set_config('t.invr', public.create_invite('hr', 'm-r1'), false);
select pg_temp.as_user(:r1);
select public.accept_invite(current_setting('t.invr'), '{"id":"m-nueva","name":"x","color":"#000000"}');
reset role;
select pg_temp.check((select user_id = :r1 from public.members where id = 'm-r1'),
  'restaurar: Rosa vuelve con una invitación de «Nuevo móvil»');
select pg_temp.as_user(:r2);
do $$ begin
  perform public.create_invite('hr', 'm-r1');
  raise exception 'FALLA: invitó a la dueña cuando ya tenía móvil';
exception when insufficient_privilege then raise notice 'ok · con móvil, a quien creó el hogar solo se invita ella';
end $$;
reset role;
-- Un hogar que ya está en el servidor no se puede restaurar desde fuera.
select pg_temp.as_user(:eva);
do $$ begin
  perform public.restore_household('{"id":"hr","name":"Mío"}',
    '[{"id":"m-e","name":"Eva","created_at":"2026-01-01T00:00:00.000Z","updated_at":"2026-01-01T00:00:00.000Z"}]', 'm-e');
  raise exception 'FALLA: restauró encima de un hogar que ya existía';
exception when insufficient_privilege then raise notice 'ok · no se restaura encima de un hogar que ya existe';
end $$;
do $$ begin
  perform public.restore_household('{"id":"hx","name":"X"}',
    '[{"id":"m-x","name":"X","deleted_at":"2026-01-01"}]', 'm-x');
  raise exception 'FALLA: restauró sin que quien restaura esté en el hogar';
exception when invalid_parameter_value then raise notice 'ok · quien restaura tiene que estar en la copia';
end $$;
reset role;

-- Supabase carga pg-safeupdate en las peticiones de la API: un UPDATE o DELETE sin WHERE de
-- primer nivel falla («UPDATE requires a WHERE clause»), también dentro de una función (0.70.2).
create or replace function pg_temp.top_level(s text) returns text language plpgsql as $f$
declare prev text;
begin
  loop
    prev := s;
    s := regexp_replace(s, '\([^()]*\)', ' ', 'g');
    exit when s = prev;
  end loop;
  return s;
end $f$;
reset role;
select pg_temp.check(not exists (
  select 1
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
  lateral regexp_split_to_table(regexp_replace(pg_get_functiondef(p.oid), '--[^\n]*', '', 'g'), ';') as s(stmt),
  lateral (select pg_temp.top_level(s.stmt) as t) x
  where n.nspname = 'public' and p.prokind = 'f'
    and ((x.t ~* '(^|[^a-z_])update\s+[a-z_."]+(\s+[a-z_]+)?\s+set\s' and x.t !~* 'do\s+update\s+set'
          and x.t !~* '\mwhere\M')
      or (x.t ~* '(^|[^a-z_])delete\s+from\s' and x.t !~* '\mwhere\M'))),
  'ninguna función tiene UPDATE ni DELETE sin WHERE (pg-safeupdate)');

-- Quinta fase de seguridad (0.72): límites por usuario.
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a3');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a3');
do $$
declare
  v_total integer := 0;
  v_ins uuid;
begin
  for k in 1..16 loop
    v_ins := gen_random_uuid();
    v_total := v_total + public.record_usage((select jsonb_agg(jsonb_build_object(
      'install_id', v_ins, 'session_id', v_ins, 'name', 'pantalla')) from generate_series(1, 200)));
  end loop;
  if v_total <> 3000 then
    raise exception 'FALLA: % eventos cambiando el id de instalación', v_total;
  end if;
  raise notice 'ok · cambiar el id de instalación no salta el límite de 3000 eventos al día';
end $$;
do $$
declare
  v_t text := '2026-12-01T00:00:00.000Z';
  hh jsonb;
  mm jsonb;
begin
  for k in 1..5 loop
    perform public.register_household(
      jsonb_build_object('id', 'hl' || k, 'name', 'Límite', 'created_at', v_t, 'updated_at', v_t),
      jsonb_build_object('id', 'ml' || k, 'name', 'Lía', 'color', '#111111', 'created_at', v_t, 'updated_at', v_t));
  end loop;
  -- Repetir el registro de uno que ya existe (reintento de la app) no cuenta ni falla.
  perform public.register_household(
    jsonb_build_object('id', 'hl1', 'name', 'Límite', 'created_at', v_t, 'updated_at', v_t),
    jsonb_build_object('id', 'ml1', 'name', 'Lía', 'color', '#111111', 'created_at', v_t, 'updated_at', v_t));
  hh := jsonb_build_object('id', 'hl6', 'name', 'Límite', 'created_at', v_t, 'updated_at', v_t);
  mm := jsonb_build_object('id', 'ml6', 'name', 'Lía', 'color', '#111111', 'created_at', v_t, 'updated_at', v_t);
  begin
    perform public.register_household(hh, mm);
    raise exception 'FALLA: creó un sexto hogar en un día';
  exception when program_limit_exceeded then
    raise notice 'ok · como mucho 5 hogares nuevos al día por usuario';
  end;
  begin
    perform public.restore_household(hh, jsonb_build_array(mm), 'ml6');
    raise exception 'FALLA: restauró un sexto hogar en un día';
  exception when program_limit_exceeded then
    raise notice 'ok · restaurar también cuenta como hogar nuevo';
  end;
end $$;
do $$ begin
  perform 1 from public.usage_quota;
  raise exception 'FALLA: los contadores se pueden leer';
exception when insufficient_privilege then raise notice 'ok · los contadores no se leen directamente';
end $$;
reset role;
update public.usage_quota set day = current_date - 2 where true;
update public.household_creations set at = now() - interval '2 days' where true;
select public.purge_expired();
select pg_temp.check(not exists (select 1 from public.usage_quota)
  and not exists (select 1 from public.household_creations), 'los contadores se borran al día siguiente');
rollback;

-- Hogares sin uso (0.83): sync_pull apunta la conexión; a los 12 meses sin conexión se borra.
begin;
select pg_temp.as_user(:ana);
select public.sync_pull('h1', null);
reset role;
select pg_temp.check((select last_seen_at > now() - interval '1 minute' from public.household_activity
  where household_id = 'h1'), 'sincronizar apunta la última conexión del hogar');
select public.purge_expired();
select pg_temp.check(exists (select 1 from public.households where id = 'h1'), 'un hogar en uso no se borra');
update public.household_activity set last_seen_at = now() - interval '13 months' where household_id = 'h1';
select public.purge_expired();
select pg_temp.check(not exists (select 1 from public.households where id = 'h1')
  and not exists (select 1 from public.tasks where household_id = 'h1')
  and not exists (select 1 from public.household_activity where household_id = 'h1'),
  'un hogar sin conexión en 12 meses se borra entero');
select pg_temp.check((select reason = 'unused' from public.household_tombstones where household_id = 'h1'),
  'un hogar sin uso queda marcado como «sin uso» (se puede volver a crear desde cualquier móvil)');
do $$ begin
  insert into public.household_tombstones (household_id, reason) values ('x', 'otro');
  raise exception 'FALLA: aceptó un motivo desconocido';
exception when check_violation then raise notice 'ok · las marcas solo tienen motivos conocidos';
end $$;
rollback;

-- Sexta fase: las fechas del reparto tienen formato de fecha; las marcas no se leen desde la app.
begin;
reset role;
do $$ begin
  update public.tasks set auto_on = 'mañana' where id = 't1';
  raise exception 'FALLA: aceptó una fecha sin formato';
exception when check_violation then raise notice 'ok · auto_on solo acepta AAAA-MM-DD';
end $$;
select pg_temp.as_user(:ana);
do $$ begin
  perform 1 from public.household_tombstones;
  raise exception 'FALLA: la app puede leer las marcas de hogares borrados';
exception when insufficient_privilege then raise notice 'ok · las marcas no se leen desde la app';
end $$;
rollback;

-- «La hago yo» (0.83): el estado 'taken' se acepta en las peticiones.
begin;
reset role;
insert into public.task_requests (id, household_id, task_id, from_member_id, to_member_id, status,
  expires_at, created_at, updated_at)
  values ('rq-taken', 'h1', 't1', 'm-ana', 'm-ana', 'taken', '2026-12-02T00:00:00.000Z',
    '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z');
select pg_temp.check(exists (select 1 from public.task_requests where id = 'rq-taken'), 'el estado taken se guarda');
rollback;

-- Reparto automático (0.84): tipo de tarea con valores fijos y marca «a mano».
begin;
reset role;
update public.tasks set category = 'ropa', by_hand = 1 where id = 't1';
select pg_temp.check((select category = 'ropa' and by_hand = 1 from public.tasks where id = 't1'),
  'el tipo y la marca a mano se guardan');
do $$ begin
  update public.tasks set category = 'cualquiera' where id = 't1';
  raise exception 'FALLA: aceptó un tipo desconocido';
exception when check_violation then raise notice 'ok · solo se aceptan los tipos conocidos';
end $$;
rollback;

-- Revisión del reparto (0.86): día del cambio automático y último ajuste del hogar.
begin;
reset role;
update public.tasks set auto_on = '2026-11-05' where id = 't1';
select pg_temp.check((select auto_on = '2026-11-05' from public.tasks where id = 't1'),
  'el día del cambio automático se guarda');
select pg_temp.check(exists (select 1 from information_schema.columns
  where table_name = 'household_settings' and column_name = 'auto_rebalanced_on'),
  'el hogar guarda el último ajuste automático');
rollback;

-- Sin sesión no se puede llamar a nada.
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
do $$ begin
  perform public.sync_pull('h1', null);
  raise exception 'FALLA: anon pudo llamar';
exception when insufficient_privilege then raise notice 'ok · sin sesión no hay acceso';
end $$;
reset role;

-- Séptima fase: una fila no puede apuntar a tareas o personas de otro hogar. Si pudiera, quien
-- conociera un id de otro hogar (por ejemplo, porque vivió allí) impediría borrarlo.
begin;
\set g1 '\'00000000-0000-0000-0000-0000000000a7\''
insert into auth.users values (:g1);
select pg_temp.as_user(:g1);
select public.register_household('{"id":"hg","name":"Casa G","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}',
  '{"id":"m-g","name":"Gema","color":"#111111","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}');
do $$ begin
  perform public.sync_push('[{"table":"task_steps","row":{"id":"st-x","household_id":"hg","task_id":"t1","title":"x","position":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}}]');
  raise exception 'FALLA: guardó un paso que apunta a una tarea de otro hogar';
exception when insufficient_privilege then raise notice 'ok · no se apunta a tareas de otro hogar';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"expenses","row":{"id":"ex-x","household_id":"hg","paid_by":"m-ana","concept":"x","cost_cents":100,"spent_on":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}}]');
  raise exception 'FALLA: guardó un gasto que apunta a una persona de otro hogar';
exception when insufficient_privilege then raise notice 'ok · no se apunta a personas de otro hogar';
end $$;
select public.sync_push('[{"table":"rooms","row":{"id":"r-g","household_id":"hg","name":"Baño","type":"bano","sort_order":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}},
  {"table":"tasks","row":{"id":"t-g","household_id":"hg","room_id":"r-g","title":"Limpiar","frequency_days":7,"intensity":1,"mode":"rotating","est_minutes":10,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}},
  {"table":"task_steps","row":{"id":"st-g","household_id":"hg","task_id":"t-g","title":"Espejo","position":0,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z"}}]');
reset role;
select pg_temp.check(exists (select 1 from public.task_steps where id = 'st-g'), 'lo del propio hogar se sigue guardando');
-- Aunque hubiera quedado alguna de antes, borrar el hogar no se atasca.
alter table public.task_steps disable trigger user;
insert into public.task_steps (id, household_id, task_id, title, position, created_at, updated_at)
  values ('st-y', 'hg', 't1', 'y', 0, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z');
alter table public.task_steps enable trigger user;
select public.purge_household('h1', 'unused');
select pg_temp.check(not exists (select 1 from public.households where id = 'h1')
  and not exists (select 1 from public.task_steps where id = 'st-y'),
  'borrar un hogar quita también lo que otro hogar apuntaba a él');
rollback;
-- Séptima fase: lo que la app puede tocar directamente. Escribir, nunca (solo con las funciones);
-- leer, solo las tablas que se sincronizan (con RLS); y llamar, solo las funciones de esta lista.
-- Una migración que abra algo más hace fallar esta prueba.
select pg_temp.check(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace,
    unnest(array['anon', 'authenticated']) r,
    unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) pr
  where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p') and has_table_privilege(r, c.oid, pr)),
  'la app no escribe en ninguna tabla directamente');
select pg_temp.check(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')
    and (has_table_privilege('anon', c.oid, 'SELECT')
      or (has_table_privilege('authenticated', c.oid, 'SELECT')
          and not (c.relname = 'sync_events' and c.relrowsecurity)))),
  'la app no lee ninguna tabla directamente: todo llega por sync_pull (salvo Realtime, con RLS)');
select pg_temp.check(not exists (
  select 1 from unnest(public.synced_tables()) s
  join information_schema.columns c on c.table_schema = 'public' and c.table_name = s
    and c.column_name = 'updated_at'
  where not exists (select 1 from pg_trigger g where g.tgrelid = format('public.%I', s)::regclass
    and g.tgname = s || '_clamp_dates')),
  'toda tabla sincronizada recorta las fechas del futuro');
-- seguridad 0.90.3: toda columna de día exige AAAA-MM-DD.
select pg_temp.check(not exists (
  select 1 from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = any (public.synced_tables())
    and c.column_name ~ '(_date|_on|_until)$|^day$' and c.column_name not in ('updated_at', 'created_at')
    and not exists (select 1 from pg_constraint k where k.conname = c.table_name || '_' || c.column_name || '_day')),
  'toda columna de día de las tablas sincronizadas exige AAAA-MM-DD');
select pg_temp.check(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'todas las tablas tienen RLS');
select pg_temp.check(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  'sin sesión no se puede llamar a ninguna función');
select pg_temp.check(coalesce((
  select array_agg(p.proname::text order by p.proname::text)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
    and not p.proname = any (array['accept_invite', 'add_offline_member', 'create_device_invite',
      'create_invite', 'current_notice', 'delete_household', 'forget_me', 'is_household_admin',
      'is_member', 'my_devices', 'remove_device', 'set_device_label',
      'is_operator', 'record_usage', 'recover', 'register_household', 'restore_household',
      'schema_status', 'send_feedback', 'set_push_token', 'set_recovery', 'sync_pull', 'sync_pull_page', 'sync_push',
      'server_health', 'usage_errors', 'usage_funnel', 'usage_journeys', 'usage_summary'])), '{}') = '{}',
  'la app solo puede llamar a las funciones previstas');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.touch_household('h1');
  raise exception 'FALLA: la app puede marcar cambios en cualquier hogar';
exception when insufficient_privilege then raise notice 'ok · la app no marca cambios en hogares con touch_household';
end $$;
reset role;
-- 0.90.4: bajada por páginas. 450 registros con la misma hora (como tras restaurar) y páginas
-- de 100: salen todas las filas, sin repetir ninguna, igual que de una vez.
insert into public.completions (id, household_id, task_id, done_on, completed_at, minutes, timed,
  is_joint, created_at, updated_at, server_updated_at)
select 'pg' || g, 'h1', 't1', '2026-12-01', '2026-12-01T10:00:00.000Z', 5, 0, 0,
  '2026-12-01T10:00:00.000Z', '2026-12-01T10:00:00.000Z', '2026-12-15T00:00:00Z'
from generate_series(1, 450) g;
select pg_temp.as_user(:ana);
create temp table pg_paged (k text) on commit preserve rows;
grant all on pg_paged to tester;
do $$
declare r jsonb; page jsonb := null; pages int := 0;
begin
  loop
    r := public.sync_pull_page('h1', null, page, 100);
    insert into pg_paged select (x ->> 'table') || ':' || coalesce(x -> 'row' ->> 'id',
      (x -> 'row' ->> 'completion_id') || '|' || (x -> 'row' ->> 'member_id'))
    from jsonb_array_elements(r -> 'rows') x;
    pages := pages + 1;
    page := nullif(r -> 'next', 'null'::jsonb);
    exit when page is null or pages > 100;
  end loop;
  if pages < 5 then raise exception 'FALLA: no se ha bajado por páginas (% páginas)', pages; end if;
end $$;
select pg_temp.check((select count(*) = count(distinct k) from pg_paged)
  and (select count(*) from pg_paged) = (select count(*) from public.sync_pull('h1', null) p,
    jsonb_array_elements(p -> 'rows') x)
  and (select count(*) from pg_paged where k like 'completions:pg%') = 450,
  'la bajada por páginas da todas las filas una vez, también con la misma hora');
do $$ begin
  perform public.sync_pull_page('h1', null, '{"t":"99"}', 100);
  raise exception 'FALLA: se acepta una página no válida';
exception when invalid_parameter_value then raise notice 'ok · una página no válida se rechaza';
end $$;
reset role;
-- 0.90.4: máximo de filas por hogar en las tablas que crecen (aquí, 2000 ausencias).
insert into public.absences (id, household_id, member_id, start_date, end_date, created_at, updated_at)
select 'ab-tope' || g, 'h1', null, '2026-12-01', '2026-12-02', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z'
from generate_series(1, 2000) g;
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push('[{"table":"absences","row":{"id":"ab-una-mas","household_id":"h1","member_id":null,"start_date":"2026-12-01","end_date":"2026-12-02","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-01T00:00:00.000Z","deleted_at":null}}]');
  raise exception 'FALLA: no hay máximo de ausencias por hogar';
exception when program_limit_exceeded then raise notice 'ok · máximo de filas por hogar en las tablas que crecen';
end $$;
reset role;
delete from public.absences where id like 'ab-tope%';
-- 0.90.4: como mucho 6 personas por hogar.
select pg_temp.check((select count(*) < 6 from public.members where household_id = 'h1' and deleted_at is null),
  'el hogar de prueba tiene sitio');
do $$ begin
  insert into public.members (id, household_id, name, color, created_at, updated_at)
  select 'm-lleno' || g, 'h1', 'Lleno', '#3B5BA9', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z'
  from generate_series(1, 7) g;
  raise exception 'FALLA: el hogar admite más de 6 personas';
exception when program_limit_exceeded then raise notice 'ok · como mucho 6 personas por hogar';
end $$;
-- seguridad 0.90.3: como mucho 240 sincronizaciones por minuto y persona.
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1') on conflict do nothing;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
do $$ begin
  for i in 1..240 loop perform public.sync_push('[]'); end loop;
  begin
    perform public.sync_push('[]');
    raise exception 'FALLA: sync_push no tiene límite';
  exception when program_limit_exceeded then raise notice 'ok · sync_push tiene un límite por minuto';
  end;
end $$;
-- 0.92: gracias por un registro y quién eliminó; recuperar lo eliminado.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"completions","row":{"id":"c-gracias","household_id":"h1","task_id":"t1","done_on":"2026-12-09","completed_at":"2026-12-09T10:00:00.000Z","minutes":10,"timed":0,"is_joint":0,"thanks":"[\"m-ana\"]","created_at":"2026-12-09T10:00:00.000Z","updated_at":"2026-12-09T10:00:00.000Z"}}]');
-- Una versión anterior sube el mismo registro sin la columna: las gracias se quedan.
select public.sync_push('[{"table":"completions","row":{"id":"c-gracias","household_id":"h1","task_id":"t1","done_on":"2026-12-09","completed_at":"2026-12-09T10:00:00.000Z","minutes":12,"timed":0,"is_joint":0,"created_at":"2026-12-09T10:00:00.000Z","updated_at":"2026-12-09T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select thanks = '["m-ana"]' and minutes = 12 from public.completions where id = 'c-gracias'),
  'las gracias se guardan y una versión anterior no las borra');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push('[{"table":"completions","row":{"id":"c-gracias","household_id":"h1","task_id":"t1","done_on":"2026-12-09","completed_at":"2026-12-09T10:00:00.000Z","minutes":12,"timed":0,"is_joint":0,"thanks":"<script>","created_at":"2026-12-09T10:00:00.000Z","updated_at":"2026-12-09T12:00:00.000Z"}}]');
  raise exception 'FALLA: se aceptan gracias que no son una lista de ids';
exception when check_violation then raise notice 'ok · las gracias solo son una lista de ids';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"completions","row":{"id":"c-gracias","household_id":"h1","task_id":"t1","done_on":"2026-12-09","completed_at":"2026-12-09T10:00:00.000Z","minutes":12,"timed":0,"is_joint":0,"thanks":"[\"a\",\"b\",\"c\",\"d\",\"e\",\"f\",\"g\"]","created_at":"2026-12-09T10:00:00.000Z","updated_at":"2026-12-09T12:00:00.000Z"}}]');
  raise exception 'FALLA: se aceptan más de 6 gracias';
exception when check_violation then raise notice 'ok · como mucho 6 gracias por registro';
end $$;
select public.sync_push('[{"table":"tasks","row":{"id":"t-papelera","household_id":"h1","room_id":"r1","title":"Barrer","frequency_days":7,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","deleted_by":"m-ana","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-09T00:00:00.000Z","deleted_at":"2026-12-09T00:00:00.000Z"}}]');
select public.sync_push('[{"table":"tasks","row":{"id":"t-papelera","household_id":"h1","room_id":"r1","title":"Barrer","frequency_days":7,"intensity":1,"mode":"rotating","fixed_member_id":null,"est_minutes":10,"start_date":"2026-12-01","postponed_until":null,"pinned_date":null,"assigned_member_id":"m-ana","deleted_by":null,"created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-09T01:00:00.000Z","deleted_at":null}}]');
reset role;
select pg_temp.check((select deleted_at is null and deleted_by is null from public.tasks where id = 't-papelera'),
  'una tarea eliminada se puede recuperar');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push('[{"table":"rooms","row":{"id":"r1","household_id":"h1","name":"Cocina","type":"kitchen","sort_order":0,"deleted_by":"x y","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2026-12-09T02:00:00.000Z","deleted_at":null}}]');
  raise exception 'FALLA: se acepta un deleted_by que no es un id';
exception when check_violation then raise notice 'ok · deleted_by solo admite ids';
end $$;
reset role;
-- 0.93: duración puesta a mano.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"tasks","row":{"id":"t-dur","household_id":"h1","room_id":"r1","title":"Barrer","frequency_days":3,"intensity":2,"mode":"rotating","est_minutes":25,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-01-27T10:00:00.000Z","est_manual_at":"2027-01-27T10:00:00.000Z"}}]');
-- Una versión anterior sube la tarea sin la columna: la duración a mano se queda.
select public.sync_push('[{"table":"tasks","row":{"id":"t-dur","household_id":"h1","room_id":"r1","title":"Barrer","frequency_days":3,"intensity":2,"mode":"rotating","est_minutes":25,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-01-27T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select est_manual_at = '2027-01-27T10:00:00.000Z' and est_minutes = 25
  from public.tasks where id = 't-dur'), 'la duración a mano se guarda y una versión anterior no la borra');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push('[{"table":"tasks","row":{"id":"t-dur","household_id":"h1","room_id":"r1","title":"Barrer","frequency_days":3,"intensity":2,"mode":"rotating","est_minutes":25,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-01-27T12:00:00.000Z","est_manual_at":"ayer"}}]');
  raise exception 'FALLA: se acepta una fecha de duración a mano que no es ISO';
exception when check_violation then raise notice 'ok · est_manual_at solo admite fechas ISO';
end $$;
reset role;
-- 0.94: temporada y pausa.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"tasks","row":{"id":"t-temp","household_id":"h1","room_id":"r1","title":"Regar","frequency_days":2,"intensity":1,"mode":"rotating","est_minutes":10,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-02-03T10:00:00.000Z","season":"4,5,6,7,8,9","paused_at":"2027-02-03T10:00:00.000Z"}}]');
select public.sync_push('[{"table":"tasks","row":{"id":"t-temp","household_id":"h1","room_id":"r1","title":"Regar","frequency_days":2,"intensity":1,"mode":"rotating","est_minutes":10,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-02-03T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select season = '4,5,6,7,8,9' and paused_at is not null
  from public.tasks where id = 't-temp'), 'la temporada y la pausa se guardan y una versión anterior no las borra');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push('[{"table":"tasks","row":{"id":"t-temp","household_id":"h1","room_id":"r1","title":"Regar","frequency_days":2,"intensity":1,"mode":"rotating","est_minutes":10,"start_date":"2026-12-01","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-02-03T12:00:00.000Z","season":"13"}}]');
  raise exception 'FALLA: se acepta un mes que no existe';
exception when check_violation then raise notice 'ok · la temporada solo admite meses 1–12';
end $$;
reset role;
-- 0.96: ausencias por horas.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"absences","row":{"id":"a-horas","household_id":"h1","member_id":null,"start_date":"2027-02-12","end_date":"2027-02-14","start_time":960,"end_time":1200,"created_at":"2027-02-10T00:00:00.000Z","updated_at":"2027-02-10T10:00:00.000Z"}}]');
select public.sync_push('[{"table":"absences","row":{"id":"a-horas","household_id":"h1","member_id":null,"start_date":"2027-02-12","end_date":"2027-02-14","created_at":"2027-02-10T00:00:00.000Z","updated_at":"2027-02-10T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select start_time = 960 and end_time = 1200
  from public.absences where id = 'a-horas'), 'las horas de la ausencia se guardan y una versión anterior no las borra');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push('[{"table":"absences","row":{"id":"a-horas2","household_id":"h1","member_id":null,"start_date":"2027-02-12","end_date":"2027-02-12","start_time":840,"end_time":540,"created_at":"2027-02-10T00:00:00.000Z","updated_at":"2027-02-10T10:00:00.000Z"}}]');
  raise exception 'FALLA: se acepta un tramo que acaba antes de empezar';
exception when check_violation then raise notice 'ok · el tramo de un día acaba después de empezar';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"absences","row":{"id":"a-horas3","household_id":"h1","member_id":null,"start_date":"2027-02-12","end_date":"2027-02-13","start_time":1440,"created_at":"2027-02-10T00:00:00.000Z","updated_at":"2027-02-10T10:00:00.000Z"}}]');
  raise exception 'FALLA: se acepta un minuto de salida fuera del día';
exception when check_violation then raise notice 'ok · las horas van de 0 a 1440 minutos';
end $$;
reset role;
-- 0.97: limpieza a fondo.
select pg_temp.as_user(:ana);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","deep_clean":"{\"plan\":null,\"done\":1}","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-02-17T10:00:00.000Z"}}]');
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-02-17T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select deep_clean like '%"done":1%'
  from public.household_settings where id = 'h1'), 'el plan a fondo se guarda y una versión anterior no lo borra');
select pg_temp.as_user(:ana);
do $$ begin
  perform public.sync_push(jsonb_build_array(jsonb_build_object('table', 'household_settings', 'row',
    jsonb_build_object('id', 'h1', 'household_id', 'h1', 'strictness', 'normal',
      'deep_clean', repeat('x', 9000), 'created_at', '2026-12-01T00:00:00.000Z',
      'updated_at', '2027-02-17T12:00:00.000Z'))));
  raise exception 'FALLA: se acepta un plan a fondo enorme';
exception when check_violation or sqlstate '54000' then raise notice 'ok · el plan a fondo tiene un tamaño máximo';
end $$;
reset role;
-- 0.98: mantenimiento con garantías.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"appliances","row":{"id":"ap1","household_id":"h1","room_id":"r1","kind":"lavavajillas","name":"Lavavajillas","brand":"Marca","model":"X1","bought_on":"2026-05-01","warranty_until":"2028-05-01","note":"Manual en el cajón","created_at":"2027-02-24T10:00:00.000Z","updated_at":"2027-02-24T10:00:00.000Z"}}]');
select public.sync_push('[{"table":"tasks","row":{"id":"tap1","household_id":"h1","room_id":"r1","title":"Limpiar el filtro","frequency_days":30,"intensity":1,"mode":"rotating","est_minutes":10,"start_date":"2027-02-24","appliance_id":"ap1","created_at":"2027-02-24T10:00:00.000Z","updated_at":"2027-02-24T10:00:00.000Z"}}]');
select pg_temp.check((select count(*) = 1 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'appliances'), 'los aparatos se sincronizan');
select pg_temp.check((select appliance_id = 'ap1' from public.tasks where id = 'tap1'),
  'la tarea sabe de qué aparato es');
do $$ begin
  perform public.sync_push('[{"table":"appliances","row":{"id":"ap2","household_id":"h1","kind":"caldera","name":"Caldera","warranty_until":"pronto","created_at":"2027-02-24T10:00:00.000Z","updated_at":"2027-02-24T10:00:00.000Z"}}]');
  raise exception 'FALLA: se acepta una garantía sin fecha';
exception when check_violation then raise notice 'ok · la garantía es una fecha';
end $$;
do $$ begin
  perform public.sync_push(jsonb_build_array(jsonb_build_object('table', 'appliances', 'row',
    jsonb_build_object('id', 'ap3', 'household_id', 'h1', 'kind', 'caldera', 'name', 'Caldera',
      'note', repeat('x', 600), 'created_at', '2027-02-24T10:00:00.000Z',
      'updated_at', '2027-02-24T10:00:00.000Z'))));
  raise exception 'FALLA: se acepta una nota enorme';
exception when check_violation then raise notice 'ok · la nota del aparato tiene un tamaño máximo';
end $$;
reset role;
select pg_temp.as_user(:eva);
select pg_temp.check(not has_table_privilege('authenticated', 'public.appliances', 'SELECT'), 'los aparatos no se leen directamente');
do $$ begin
  perform public.sync_push('[{"table":"appliances","row":{"id":"ap1","household_id":"h1","kind":"caldera","name":"Hack","created_at":"x","updated_at":"9999"}}]');
  raise exception 'FALLA: Eva pudo escribir un aparato';
exception when insufficient_privilege then raise notice 'ok · Eva no puede tocar los aparatos ajenos';
end $$;
reset role;
select pg_temp.check((select 'appliances' = any (public.household_tables())),
  'los aparatos se borran con el hogar');
reset role;
-- 0.99: lo que no se ve y cómo repartimos.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"extra_work","row":{"id":"ew1","household_id":"h1","member_id":"m-ana","title":"Pedir cita del pediatra","minutes":15,"category":"gestiones","done_on":"2027-03-03","created_at":"2027-03-03T10:00:00.000Z","updated_at":"2027-03-03T10:00:00.000Z"}}]');
select pg_temp.check((select count(*) = 1 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'extra_work'), 'lo que no se ve se sincroniza');
do $$ begin
  perform public.sync_push('[{"table":"extra_work","row":{"id":"ew2","household_id":"h1","member_id":"m-ana","title":"Mucho","minutes":5000,"done_on":"2027-03-03","created_at":"2027-03-03T10:00:00.000Z","updated_at":"2027-03-03T10:00:00.000Z"}}]');
  raise exception 'FALLA: se aceptan minutos imposibles';
exception when check_violation then raise notice 'ok · lo que no se ve tiene un máximo de minutos';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"extra_work","row":{"id":"ew3","household_id":"h1","member_id":"m-ana","title":"Sin día","minutes":5,"done_on":"ayer","created_at":"2027-03-03T10:00:00.000Z","updated_at":"2027-03-03T10:00:00.000Z"}}]');
  raise exception 'FALLA: se acepta un día mal escrito';
exception when check_violation then raise notice 'ok · lo que no se ve lleva un día AAAA-MM-DD';
end $$;
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","load_shares":"{\"m-ana\":40,\"_by\":\"m-ana\"}","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-03-03T10:00:00.000Z"}}]');
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-03-03T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select load_shares like '%"m-ana":40%'
  from public.household_settings where id = 'h1'), 'el reparto acordado se guarda y una versión anterior no lo borra');
-- Orden lógico (0.105, DL2/DL4): se guarda y una versión anterior (sin la columna) no lo borra.
select pg_temp.as_user(:ana);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","task_order":"{\"off\":[\"t1>t2\"],\"own\":[]}","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-04-15T10:00:00.000Z"}}]');
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-04-15T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select task_order like '%t1>t2%'
  from public.household_settings where id = 'h1'), 'el orden lógico se guarda y una versión anterior no lo borra');
do $$ begin
  update public.household_settings set task_order = 'no es json' where id = 'h1';
  raise exception 'FALLA: se acepta un orden lógico que no es un objeto';
exception when check_violation then raise notice 'ok · el orden lógico es un objeto JSON';
end $$;
-- Reto del hogar (0.107, GM3 B): se guarda y una versión anterior (sin la columna) no lo borra.
select pg_temp.as_user(:ana);
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","house_challenge":"{\"id\":\"casa\",\"start\":\"2027-04-29\"}","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-04-29T10:00:00.000Z"}}]');
select pg_sleep(0.002);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-04-29T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select count(*) = 11 from pg_indexes where schemaname = 'public'
  and indexname like '%\_fk' escape '\'), 'las claves foráneas de las tablas que crecen tienen índice');
select pg_temp.check((select house_challenge like '%casa%'
  from public.household_settings where id = 'h1'), 'el reto del hogar se guarda y una versión anterior no lo borra');
do $$ begin
  update public.household_settings set house_challenge = repeat('x', 300) where id = 'h1';
  raise exception 'FALLA: se acepta un reto del hogar que no es un objeto corto';
exception when check_violation then raise notice 'ok · el reto del hogar es un objeto JSON corto';
end $$;
select pg_temp.as_user(:eva);
select pg_temp.check(not has_table_privilege('authenticated', 'public.extra_work', 'SELECT'), 'lo que no se ve no se lee directamente');
do $$ begin
  perform public.sync_push('[{"table":"extra_work","row":{"id":"ew1","household_id":"h1","member_id":"m-ana","title":"Hack","minutes":5,"done_on":"2027-03-03","created_at":"x","updated_at":"9999"}}]');
  raise exception 'FALLA: Eva pudo escribir en otro hogar';
exception when insufficient_privilege then raise notice 'ok · Eva no puede tocar lo que no se ve de otro hogar';
end $$;
reset role;
select pg_temp.check((select 'extra_work' = any (public.household_tables())),
  'lo que no se ve se borra con el hogar');
-- 0.100: reportar un error, con sus apartados aparte (feedback.report).
update public.feedback set created_at = created_at - interval '2 days';
select pg_temp.as_user(:ana);
select public.send_feedback('h1', 'bug-00000001', 'fallo', 'Al marcar no se tacha', null, null,
  '{"where":"Hoy","doing":"Marcar","expected":"Hecha","result":"nada","platform":"android","app":"0.100.0","os":"15","model":"Pixel 8"}');
do $$ begin
  perform public.send_feedback('h1', 'bug-00000002', 'idea', 'Una idea', null, null, '{"where":"Hoy"}');
  raise exception 'FALLA: una idea lleva apartados de error';
exception when sqlstate '22023' then raise notice 'ok · solo los fallos llevan apartados';
end $$;
do $$ begin
  perform public.send_feedback('h1', 'bug-00000003', 'fallo', 'Raro', null, null, '{"nombre":"Ana"}');
  raise exception 'FALLA: se aceptan apartados desconocidos';
exception when check_violation then raise notice 'ok · el reporte solo admite sus apartados';
end $$;
select pg_temp.check(public.send_feedback('h1', 'bug-00000004', 'fallo', 'Desde una app antigua', null, null) is not null,
  'las apps antiguas siguen mandando sugerencias');
reset role;
select pg_temp.check((select report ->> 'where' = 'Hoy' and report ->> 'platform' = 'android'
  from public.feedback where client_id = 'bug-00000001'), 'el reporte guarda dónde y el dispositivo');
-- 0.101: quién puede hacerla (tasks.eligible_member_ids), lista de ids o null.
reset role;
do $$ declare tid text; begin
  select id into tid from public.tasks order by id limit 1;
  if tid is null then raise exception 'FALLA: no hay tareas para probar quién puede hacerla'; end if;
  update public.tasks set eligible_member_ids = 'm-ana,m-luis' where id = tid;
  begin
    update public.tasks set eligible_member_ids = 'm-ana; drop table tasks' where id = tid;
    raise exception 'FALLA: quién puede hacerla acepta cualquier texto';
  exception when check_violation then raise notice 'ok · quién puede hacerla solo admite ids separados por comas';
  end;
  update public.tasks set eligible_member_ids = null where id = tid;
end $$;
-- 0.101: priorizar en Hoy (tasks.prioritized_at), fecha ISO o null.
reset role;
do $$ declare tid text; begin
  select id into tid from public.tasks order by id limit 1;
  update public.tasks set prioritized_at = '2027-03-18T10:00:00.000Z' where id = tid;
  begin
    update public.tasks set prioritized_at = 'mañana' where id = tid;
    raise exception 'FALLA: priorizar acepta cualquier texto';
  exception when check_violation then raise notice 'ok · priorizar solo admite una fecha ISO';
  end;
  update public.tasks set prioritized_at = null where id = tid;
end $$;
-- 0.102: varias personas pagan y cuentas conjuntas (lienzo 40).
reset role;
insert into public.members (id, household_id, name, user_id, created_at, updated_at)
values ('m-pau', 'h1', 'Pau', '00000000-0000-0000-0000-0000000000c1', '2027-03-25T00:00:00.000Z',
  '2027-03-25T00:00:00.000Z') on conflict (id) do nothing;
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"expenses","row":{"id":"xs1","household_id":"h1","spent_on":"2027-03-25","concept":"Compra","cost_cents":4000,"paid_by":"m-ana","paid_split":"m-ana:2500,m-pau:1500","created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T10:00:00.000Z"}}]');
select pg_temp.check((select r -> 'row' ->> 'paid_split' = 'm-ana:2500,m-pau:1500'
  from public.sync_pull('h1', null) as p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'expenses' and r -> 'row' ->> 'id' = 'xs1'), 'lo que puso cada persona se sincroniza');
do $$ begin
  perform public.sync_push('[{"table":"expenses","row":{"id":"xs2","household_id":"h1","spent_on":"2027-03-25","concept":"Compra","cost_cents":4000,"paid_by":"m-ana","paid_split":"m-ana:4000","created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T10:00:00.000Z"}}]');
  raise exception 'FALLA: se acepta un reparto de una sola persona';
exception when check_violation then raise notice 'ok · el reparto entre quienes pagaron tiene dos personas o más';
end $$;
-- Ana administra el hogar: crea la cuenta de Ana y Pau.
select public.sync_push('[{"table":"joint_accounts","row":{"id":"ja1","household_id":"h1","name":"Cuenta de Ana y Pau","member_ids":"m-ana,m-pau","percents":"60,40","created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T10:00:00.000Z"}}]');
select pg_temp.check((select count(*) = 1 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'joint_accounts'), 'las cuentas conjuntas se sincronizan');
do $$ begin
  perform public.sync_push('[{"table":"joint_accounts","row":{"id":"ja2","household_id":"h1","name":"Mal","member_ids":"m-ana,m-pau","percents":"60,30","created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T10:00:00.000Z"}}]');
  raise exception 'FALLA: se aceptan porcentajes que no suman 100';
exception when check_violation then raise notice 'ok · los porcentajes de una cuenta suman 100';
end $$;
do $$ begin
  perform public.sync_push('[{"table":"joint_accounts","row":{"id":"ja3","household_id":"h1","name":"Sola","member_ids":"m-ana","created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T10:00:00.000Z"}}]');
  raise exception 'FALLA: se acepta una cuenta conjunta de una persona';
exception when check_violation then raise notice 'ok · una cuenta conjunta tiene dos titulares o más';
end $$;
reset role;
-- Pau no administra: cambia la cuenta de la que es titular, pero no crea una ajena.
update public.household_settings set admin_member_ids = '[]' where id = 'h1';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select public.sync_push('[{"table":"joint_accounts","row":{"id":"ja1","household_id":"h1","name":"Cuenta común","member_ids":"m-ana,m-pau","percents":null,"created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T11:00:00.000Z"}}]');
select public.sync_push('[{"table":"joint_accounts","row":{"id":"ja4","household_id":"h1","name":"Ajena","member_ids":"m-ana,m-abuela","created_at":"2027-03-25T10:00:00.000Z","updated_at":"2027-03-25T11:00:00.000Z"}}]');
reset role;
select pg_temp.check((select name = 'Cuenta común' and percents is null from public.joint_accounts where id = 'ja1'),
  'un titular cambia su cuenta conjunta');
select pg_temp.check(not exists (select 1 from public.joint_accounts where id = 'ja4'),
  'quien no es titular ni administra no crea una cuenta ajena');
select pg_temp.check((select 'joint_accounts' = any (public.household_tables())),
  'las cuentas conjuntas se borran con el hogar');
select pg_temp.check((select public.schema_status() ->> 'min_app' = '0.102.0'),
  'el servidor pide la 0.102 para no descuadrar el saldo');
-- 0.104: mensajes del hogar (lienzo 43). Cambios con fechas pasadas: una del futuro se recorta
-- a ahora y dos cambios seguidos empatarían (gana el más reciente).
reset role;
-- Apagados de entrada: no se aceptan mensajes.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select public.sync_push('[{"table":"messages","row":{"id":"ms0","household_id":"h1","member_id":"m-pau","body":"Hola","created_at":"2027-04-01T10:00:00.000Z","updated_at":"2026-06-01T10:00:00.000Z"}}]');
reset role;
select pg_temp.check(not exists (select 1 from public.messages where id = 'ms0'),
  'con los mensajes apagados no se aceptan mensajes');
-- Pau no administra: no puede encenderlos.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select pg_sleep(0.01);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","chat_days":90,"created_at":"2027-04-01T10:00:00.000Z","updated_at":"2027-04-01T10:01:00.000Z"}}]');
reset role;
select pg_temp.check((select chat_days is null from public.household_settings where id = 'h1'),
  'solo quien administra enciende los mensajes');
-- Ana administra: los enciende con 90 días.
select pg_temp.as_user(:ana);
select pg_sleep(0.01);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","chat_days":90,"created_at":"2027-04-01T10:00:00.000Z","updated_at":"2027-04-01T10:02:00.000Z"}}]');
reset role;
select pg_temp.check((select chat_days = 90 from public.household_settings where id = 'h1'),
  'quien administra enciende los mensajes');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select pg_sleep(0.01);
select public.sync_push('[{"table":"household_settings","row":{"id":"h1","household_id":"h1","strictness":"normal","chat_days":null,"created_at":"2027-04-01T10:00:00.000Z","updated_at":"2027-04-01T10:02:30.000Z"}}]');
reset role;
select pg_temp.check((select chat_days = 90 from public.household_settings where id = 'h1'),
  'quien no administra no apaga los mensajes al cambiar otros ajustes');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select public.sync_push('[{"table":"messages","row":{"id":"ms1","household_id":"h1","member_id":"m-pau","body":"¿Bajas tú la basura?","created_at":"2027-04-01T10:03:00.000Z","updated_at":"2026-06-01T10:03:00.000Z"}}]');
select public.sync_push('[{"table":"messages","row":{"id":"ms2","household_id":"h1","member_id":"m-ana","body":"Soy Ana, de verdad","created_at":"2027-04-01T10:03:00.000Z","updated_at":"2026-06-01T10:03:00.000Z"}}]');
select pg_temp.check((select count(*) = 1 from public.sync_pull('h1', null) as p,
  jsonb_array_elements(p -> 'rows') r where r ->> 'table' = 'messages'), 'los mensajes se sincronizan');
reset role;
select pg_temp.check(not exists (select 1 from public.messages where id = 'ms2'),
  'nadie escribe en nombre de otra persona');
do $$ begin
  insert into public.messages (id, household_id, member_id, body, created_at, updated_at)
  values ('ms3', 'h1', 'm-pau', repeat('a', 501), '2027-04-01T10:03:00.000Z', '2027-04-01T10:03:00.000Z');
  raise exception 'FALLA: se acepta un mensaje de más de 500 caracteres';
exception when check_violation then raise notice 'ok · un mensaje tiene 500 caracteres como mucho';
end $$;
-- Nadie edita: Ana (admin) intenta cambiar el texto de Pau y se queda como estaba.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"messages","row":{"id":"ms1","household_id":"h1","member_id":"m-pau","body":"Texto cambiado","created_at":"2027-04-01T10:03:00.000Z","updated_at":"2026-06-01T10:04:00.000Z"}}]');
reset role;
select pg_temp.check((select body = '¿Bajas tú la basura?' from public.messages where id = 'ms1'),
  'nadie edita un mensaje');
-- Quien administra lo oculta: el texto se vacía.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"messages","row":{"id":"ms1","household_id":"h1","member_id":"m-pau","body":"¿Bajas tú la basura?","created_at":"2027-04-01T10:03:00.000Z","updated_at":"2026-06-01T10:05:00.000Z","deleted_at":"2027-04-01T10:05:00.000Z"}}]');
reset role;
select pg_temp.check((select body = '' and deleted_at is not null and deleted_by = 'm-ana' from public.messages where id = 'ms1'),
  'quien administra oculta un mensaje y su texto se borra');
-- Pau borra el suyo; no puede borrar el de Ana.
select pg_temp.as_user(:ana);
select public.sync_push('[{"table":"messages","row":{"id":"ms4","household_id":"h1","member_id":"m-ana","body":"Hecho","created_at":"2027-04-01T10:06:00.000Z","updated_at":"2026-06-01T10:06:00.000Z"}}]');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select public.sync_push('[{"table":"messages","row":{"id":"ms5","household_id":"h1","member_id":"m-pau","body":"Me equivoqué","created_at":"2027-04-01T10:06:00.000Z","updated_at":"2026-06-01T10:06:00.000Z"}}]');
select public.sync_push('[{"table":"messages","row":{"id":"ms5","household_id":"h1","member_id":"m-pau","body":"Me equivoqué","created_at":"2027-04-01T10:06:00.000Z","updated_at":"2026-06-01T10:07:00.000Z","deleted_at":"2027-04-01T10:07:00.000Z"}}]');
select public.sync_push('[{"table":"messages","row":{"id":"ms4","household_id":"h1","member_id":"m-ana","body":"Hecho","created_at":"2027-04-01T10:06:00.000Z","updated_at":"2026-06-01T10:07:00.000Z","deleted_at":"2027-04-01T10:07:00.000Z"}}]');
reset role;
select pg_temp.check((select body = '' and deleted_by = 'm-pau' from public.messages where id = 'ms5'),
  'cada persona borra sus mensajes');
select pg_temp.check((select deleted_at is null and body = 'Hecho' from public.messages where id = 'ms4'),
  'quien no administra no borra mensajes ajenos');
-- Plazo: lo de hace más de 90 días se vacía y se marca borrado (la tarea diaria, sin sesión).
select set_config('request.jwt.claim.sub', '', false);
insert into public.messages (id, household_id, member_id, body, created_at, updated_at)
values ('ms6', 'h1', 'm-ana', 'Viejo', '2020-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z');
select public.purge_expired();
select pg_temp.check((select body = '' and deleted_at is not null from public.messages where id = 'ms6'),
  'los mensajes pasado el plazo del hogar se borran');
select pg_temp.check((select deleted_at is null from public.messages where id = 'ms4'),
  'los mensajes recientes se quedan');
select pg_temp.check((select 'messages' = any (public.household_tables())),
  'los mensajes se borran con el hogar');
select pg_temp.check((select public.schema_status() ->> 'min_app' = '0.102.0'),
  'los mensajes no suben la versión mínima');
reset role;
reset role;
reset role;
-- Varios dispositivos por persona (dispositivos 0.111, lienzo de UX 35, MD1 A).
\set tab '\'00000000-0000-0000-0000-000000000de1\''
\set tab2 '\'00000000-0000-0000-0000-000000000de2\''
\set pau '\'00000000-0000-0000-0000-0000000000c1\''
select pg_temp.as_user(:eva);
do $$ begin
  perform public.create_device_invite('h1');
  raise exception 'FALLA: quien no es del hogar añade un dispositivo';
exception when insufficient_privilege then raise notice 'ok · solo alguien del hogar añade un dispositivo';
end $$;
select pg_temp.as_user(:ana);
select public.create_device_invite('h1') as dtoken \gset
reset role;
select pg_temp.check((select expires_at < now() + interval '11 minutes' and kind = 'device' and member_id = 'm-ana'
  from public.invites where token_hash = encode(extensions.digest(:'dtoken', 'sha256'), 'hex')),
  'la invitación de dispositivo es de la misma persona y dura 10 minutos');
select pg_temp.as_user(:tab);
select pg_temp.check(public.accept_invite(:'dtoken', '{"label":"Tablet\nde la cocina"}') = 'h1',
  'la tablet entra con la invitación de dispositivo');
select pg_temp.check((select user_id = '00000000-0000-0000-0000-00000000000a' from public.members where id = 'm-ana'),
  'el dispositivo principal de Ana no cambia');
select pg_temp.check(public.is_member('h1'), 'la tablet es del hogar');
select pg_temp.check((select r -> 'row' ->> 'user_id' = '00000000-0000-0000-0000-000000000de1'
  from public.sync_pull('h1', null) p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'members' and r -> 'row' ->> 'id' = 'm-ana'),
  'la tablet recibe su persona con su propio usuario');
select pg_temp.check((select r -> 'row' ->> 'user_id' = '00000000-0000-0000-0000-0000000000c1'
  from public.sync_pull('h1', null) p, jsonb_array_elements(p -> 'rows') r
  where r ->> 'table' = 'members' and r -> 'row' ->> 'id' = 'm-pau'),
  'las demás personas llegan como siempre');
select public.sync_push('[{"table":"members","row":{"id":"m-ana","household_id":"h1","name":"Ana M.","color":"#2E7D5B","created_at":"2026-12-01T00:00:00.000Z","updated_at":"2027-05-06T10:00:00.000Z"}}]');
reset role;
select pg_temp.check((select name = 'Ana M.' from public.members where id = 'm-ana'),
  'desde la tablet Ana cambia su propia fila');
select pg_temp.as_user(:tab);
reset role;
create temp table rec_antes as select code_hash from public.member_recovery where member_id = 'm-ana';
select pg_temp.as_user(:tab);
select public.set_recovery('m-ana', 'ABCDEFGHJKLMNPQRSTUVWXYZ');
reset role;
select pg_temp.check((select r.code_hash is not distinct from (select code_hash from rec_antes)
  from (select 1) x left join public.member_recovery r on r.member_id = 'm-ana'),
  'la tablet no cambia el código de recuperación (sigue en el principal)');
select pg_temp.as_user(:tab);
reset role;
-- La misma invitación no vale dos veces (otro dispositivo).
select set_config('hogarin.prueba_token', :'dtoken', false);
select pg_temp.as_user(:tab2);
do $$ begin
  perform public.accept_invite(current_setting('hogarin.prueba_token'), '{}');
  raise exception 'FALLA: una invitación de dispositivo vale dos veces';
exception when raise_exception then
  if sqlerrm like 'FALLA%' then raise; end if;
  raise notice 'ok · la invitación de dispositivo es de un solo uso';
end $$;
-- Avisos: a todos los dispositivos de las demás personas, a ninguno de quien lo hizo.
select pg_temp.as_user(:ana);
select public.set_push_token('h1', 'token-movil-ana-000000000000');
select pg_temp.as_user(:tab);
select public.set_push_token('h1', 'token-tablet-ana-00000000000');
select pg_temp.as_user(:pau);
select public.set_push_token('h1', 'token-movil-pau-000000000000');
reset role;
select pg_temp.check((select array_agg(t order by t) = array['token-movil-ana-000000000000', 'token-tablet-ana-00000000000']
  from public.push_targets('h1', :pau) t), 'un cambio de Pau avisa al móvil y a la tablet de Ana');
select pg_temp.check((select array_agg(t) = array['token-movil-pau-000000000000']
  from public.push_targets('h1', :tab) t), 'un cambio desde la tablet no avisa al móvil de Ana');
-- Lista de dispositivos y quitar.
select pg_temp.as_user(:ana);
select public.create_device_invite('h1') as dtoken2 \gset
select pg_temp.as_user(:tab2);
select public.accept_invite(:'dtoken2', '{}');
select pg_temp.as_user(:tab);
select pg_temp.check((select jsonb_array_length(public.my_devices('h1')) = 3
  and public.my_devices('h1') -> 0 ->> 'main' = 'true'
  and (select count(*) = 1 from jsonb_array_elements(public.my_devices('h1')) e
       where e ->> 'this' = 'true' and e ->> 'label' = 'Tabletde la cocina')),
  'la lista tiene el principal, la tablet (con su nombre limpio) y el tercero');
select pg_temp.as_user(:pau);
do $$ begin
  perform public.remove_device('h1', '00000000-0000-0000-0000-000000000de2');
  raise exception 'FALLA: Pau quita un dispositivo de Ana';
exception when insufficient_privilege then raise notice 'ok · nadie quita dispositivos ajenos';
end $$;
select pg_temp.as_user(:ana);
do $$ begin
  perform public.remove_device('h1', '00000000-0000-0000-0000-00000000000a');
  raise exception 'FALLA: el principal se quita a sí mismo';
exception when invalid_parameter_value then raise notice 'ok · el principal no se quita desde él mismo';
end $$;
select public.remove_device('h1', :tab2);
select pg_temp.as_user(:tab2);
select pg_temp.check(not public.is_member('h1'), 'un dispositivo quitado pierde el acceso');
-- Quitar el principal desde la tablet: la tablet pasa a ser el principal.
select pg_temp.as_user(:tab);
select public.remove_device('h1', :ana);
reset role;
select pg_temp.check((select user_id = '00000000-0000-0000-0000-000000000de1' from public.members where id = 'm-ana')
  and not exists (select 1 from public.member_devices where member_id = 'm-ana')
  and not exists (select 1 from public.push_tokens where token = 'token-movil-ana-000000000000'),
  'al quitar el principal desde la tablet, la tablet pasa a ser el principal');
select pg_temp.as_user(:ana);
select pg_temp.check(not public.is_member('h1'), 'el móvil quitado pierde el acceso');
reset role;
-- Avisos web (0.114): solo servicios de avisos conocidos, por https.
select pg_temp.as_user(:pau);
select public.set_push_token('h1', 'webpush:https://fcm.googleapis.com/fcm/send/abcDEF123_-:APA91b');
reset role;
select pg_temp.check(exists (select 1 from public.push_tokens
  where token = 'webpush:https://fcm.googleapis.com/fcm/send/abcDEF123_-:APA91b'),
  'se guarda un aviso web de un servicio conocido');
select pg_temp.as_user(:pau);
do $$
declare e text;
begin
  foreach e in array array[
    'webpush:https://evil.example/fcm/send/abcdefghijklmnop',
    'webpush:http://fcm.googleapis.com/fcm/send/abcdefghijk',
    'webpush:https://fcm.googleapis.com.evil.example/x/abcdefg',
    'webpush:https://web.push.apple.com/a b c d e f g h i j']
  loop
    begin
      perform public.set_push_token('h1', e);
      raise exception 'FALLA: se aceptó %', e;
    exception when invalid_parameter_value then null;
    end;
  end loop;
  raise notice 'ok · los avisos web de otros sitios o sin https no se aceptan';
end $$;
reset role;
select pg_temp.check(public.web_push_endpoint_ok('https://web.push.apple.com/QGuQyavXutnMH')
  and public.web_push_endpoint_ok('https://wns2-db5p.notify.windows.com/w/?token=BQYAAAB')
  and public.web_push_endpoint_ok('https://updates.push.services.mozilla.com/wpush/v2/gAAAA'),
  'Apple, Microsoft y Mozilla son servicios de avisos web conocidos');
\o
\echo 'Todas las pruebas del servidor han pasado'
