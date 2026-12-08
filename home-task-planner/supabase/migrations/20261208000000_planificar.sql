-- Fase 4: hora fijada al planificar una tarea en el calendario (minutos desde las 00:00).
alter table public.tasks
  add column pinned_minutes integer check (pinned_minutes between 0 and 1439);
-- Para poder deshacer un «hecha» de una tarea planificada.
alter table public.completions add column prev_pinned_minutes integer;
