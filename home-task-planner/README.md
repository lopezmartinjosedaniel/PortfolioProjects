# Hogarín — planificador sencillo de tareas del hogar

Punto de partida del proyecto: investigación de mercado, benchmarking y mock design.

- **Mock design (lienzo interactivo):** https://claude.ai/artifact/VzacEtJSFp5pD5XSC8QKuZ
- **Benchmarking completo:** [docs/benchmarking.md](docs/benchmarking.md)

## Alcance del MVP

| Pantalla | Qué resuelve |
|---|---|
| **Hoy** | Lista única de lo que toca hoy + vencidas; marcar en un toque; filtro por persona; progreso y racha. |
| **Habitaciones** | Estado (%) de cada estancia según la urgencia de sus tareas; plantillas al crear una habitación. |
| **Nueva tarea** | Nombre, habitación, frecuencia (diaria / semanal / cada X días / mensual), rotación automática, esfuerzo en puntos. |
| **Hogar** | Carga semanal por miembro, aviso de reparto equilibrado, invitaciones, recordatorios, modo vacaciones. |

**Fuera del MVP:** lista de la compra, gastos compartidos, recompensas con dinero, chat.

## Modelo de datos inicial (borrador)

- `Hogar` (id, nombre, código de invitación)
- `Miembro` (id, hogar, nombre, color)
- `Habitación` (id, hogar, nombre)
- `Tarea` (id, habitación, título, frecuencia_días, esfuerzo 1–3, rotación: bool, asignada_a, última_vez_hecha)
- `Registro` (id, tarea, miembro, fecha, puntos)

**Urgencia** = días desde `última_vez_hecha` / `frecuencia_días` (0–100 %; >100 % = vencida).
**Estado de una habitación** = 100 % − media de la urgencia de sus tareas.
**Rotación**: al completar, la tarea pasa al miembro con menos puntos en los últimos 7 días.
