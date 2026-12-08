-- Pruebas de las funciones del servidor. Cada bloque lanza un error si algo falla.
\set ON_ERROR_STOP 1

create function pg_temp.as_user(p_user text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user, false);
  set role authenticated;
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

-- Nadie puede cambiarse el usuario de otra persona ni mover filas de hogar.
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis M.","color":"#3B5BA9","user_id":"00000000-0000-0000-0000-00000000000a","created_at":"x","updated_at":"2026-12-08T00:00:00.000Z"}}]');
select pg_temp.check((select name = 'Luis M.' and user_id = :luis::uuid from public.members where id = 'm-luis'),
  'se puede renombrar, pero el usuario no cambia');

-- El cursor solo devuelve lo nuevo (con 5 s de solape).
select (public.sync_pull('h1', null) ->> 'cursor')::timestamptz as cur \gset
select pg_temp.check(jsonb_array_length(public.sync_pull('h1', :'cur'::timestamptz + interval '10 seconds') -> 'rows') = 0,
  'sin cambios nuevos no baja nada');

-- Sacar a Luis le quita el acceso.
select public.sync_push('[{"table":"members","row":{"id":"m-luis","household_id":"h1","name":"Luis M.","color":"#3B5BA9","created_at":"x","updated_at":"2026-12-09T00:00:00.000Z","deleted_at":"2026-12-09T00:00:00.000Z"}}]');
select pg_temp.as_user(:luis);
do $$ begin
  perform public.sync_pull('h1', null);
  raise exception 'FALLA: Luis sigue teniendo acceso';
exception when insufficient_privilege then raise notice 'ok · quien sale del hogar pierde el acceso';
end $$;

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
\o
\echo 'Todas las pruebas del servidor han pasado'
