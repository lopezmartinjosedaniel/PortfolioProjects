-- Hogarín · peticiones: pedir a otra persona del hogar que haga una tarea (HU6.5).

-- Pendiente del hogar: sin responsable a propósito (petición rechazada o caducada).
-- Admite null para que las versiones anteriores de la app sigan pudiendo subir tareas.
alter table public.tasks add column open_to_all integer default 0;

create table public.task_requests (
  id text primary key,
  household_id text not null references public.households (id),
  task_id text not null references public.tasks (id),
  from_member_id text not null references public.members (id),
  to_member_id text not null references public.members (id),
  status text not null default 'open'
    check (status in ('open', 'accepted', 'declined', 'expired', 'cancelled', 'closed')),
  expires_at text not null,
  responded_at text,
  created_at text not null,
  updated_at text not null,
  deleted_at text,
  server_updated_at timestamptz not null default clock_timestamp()
);

create index task_requests_sync on public.task_requests (household_id, server_updated_at);
alter table public.task_requests enable row level security;
revoke all on public.task_requests from anon, authenticated;
grant select on public.task_requests to authenticated;
create policy task_requests_read on public.task_requests for select to authenticated
  using (public.is_member(household_id));

/** Tablas que suben y bajan con sync_push / sync_pull, en orden de dependencias. */
create or replace function public.synced_tables() returns text[]
language sql immutable as $$
  select array['households', 'members', 'rooms', 'tasks', 'completions', 'completion_members',
    'task_reminders', 'routines', 'routine_tasks', 'absences', 'profiles', 'household_settings',
    'task_requests']
$$;
