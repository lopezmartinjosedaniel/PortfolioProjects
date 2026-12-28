-- Hogar en los límites de 03-funcional §10 (6 personas, 200 habitaciones, 3000 tareas, 200
-- rutinas) con 100.000 registros. Lo usa rendimiento.test.sh.
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000001' || lpad(g::text, 2, '0'))::uuid from generate_series(1, 6) g on conflict do nothing;
insert into households (id, name, created_at, updated_at) values ('hp', 'Grande', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z');
insert into members (id, household_id, name, color, user_id, created_at, updated_at)
select 'mp' || g, 'hp', 'P' || g, '#3B5BA9', ('00000000-0000-0000-0000-0000000001' || lpad(g::text, 2, '0'))::uuid,
  '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:0' || g || '.000Z' from generate_series(1, 6) g;
insert into rooms (id, household_id, name, type, sort_order, created_at, updated_at)
select 'rp' || g, 'hp', 'Habitación ' || g, 'otra', g, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z' from generate_series(1, 200) g;
insert into tasks (id, household_id, room_id, title, frequency_days, intensity, mode, est_minutes, start_date, assigned_member_id, created_at, updated_at)
select 'tp' || g, 'hp', 'rp' || (1 + g % 200), 'Tarea ' || g, 1 + g % 30, 1 + g % 3, 'rotating', 5 + g % 40, '2024-01-01', 'mp' || (1 + g % 6),
  '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z' from generate_series(1, 3000) g;
insert into routines (id, household_id, name, time_minutes, days_mask, enabled, created_at, updated_at)
select 'up' || g, 'hp', 'Rutina ' || g, 480, 127, 1, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z' from generate_series(1, 200) g;
insert into completions (id, household_id, task_id, done_on, completed_at, minutes, timed, is_joint, created_at, updated_at)
select 'cp' || g, 'hp', 'tp' || (1 + g % 3000), to_char(date '2024-01-01' + (g % 1090), 'YYYY-MM-DD'), '2024-01-01T10:00:00.000Z', 10, 0, 0,
  '2024-01-01T10:00:00.000Z', '2024-01-01T10:00:00.000Z' from generate_series(1, 100000) g;
insert into completion_members (completion_id, member_id, household_id) select 'cp' || g, 'mp' || (1 + g % 6), 'hp' from generate_series(1, 100000) g;
analyze;
