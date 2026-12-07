# Arquitectura técnica — Hogarín

_Versión 0.2 · diciembre 2026 · implementa la [especificación funcional](especificacion-funcional.md) v0.3._

## 1. Decisiones

| Tema | Decisión | Motivo |
|---|---|---|
| Distribución | **Uso propio**, sin tiendas: APK instalado directamente. | Sin costes ni revisión de tiendas. |
| Plataforma | **Solo Android**. | Simplifica avisos, temporizador y pruebas. |
| App | **React Native + Expo**, en **TypeScript**. | Sin experiencia previa: es la opción con más documentación, ejemplos y librerías; un único lenguaje para app, lógica y funciones de servidor. |
| Datos en el móvil | **SQLite** (`expo-sqlite`) + **Drizzle ORM**. | Funciona sin conexión; las estadísticas son consultas SQL. |
| Servidor | **Supabase** (Postgres, usuarios anónimos, RLS, Realtime). | Sin cuentas de usuario, SQL también en el servidor, plan gratuito suficiente para un hogar. |
| Sincronización | Propia y sencilla: cola de cambios + «gana el último cambio». | 2–3 personas: los conflictos son raros. Se puede sustituir por PowerSync sin rehacer la app. |
| Builds | **GitHub Actions** compila el APK (`expo prebuild` + Gradle) en cada push y lo publica en la release «hogarin-latest». **EAS Update** queda como opción futura para enviar cambios sin reinstalar. | Sin cuenta de Expo, sin ordenador ni Android Studio. |

## 2. Stack

| Capa | Librería |
|---|---|
| Navegación | Expo Router (pestañas Hoy · Calendario · Rutinas · Habitaciones · Hogar) |
| Base de datos local | `expo-sqlite` + `drizzle-orm` (consultas reactivas con `useLiveQuery`) + migraciones de Drizzle |
| Servidor | `@supabase/supabase-js` (auth anónima, RPC, Realtime) |
| Avisos | `expo-notifications` (avisos locales programados) |
| Temporizador en segundo plano | Servicio en primer plano de Android con notificación persistente (p. ej. `notifee`; a validar en la fase 2) |
| Tareas en segundo plano | `expo-background-task` (reprogramar avisos, copia de seguridad) |
| Invitación | `expo-linking` (enlace), `react-native-qrcode-svg` (mostrar QR), `expo-camera` (leer QR) |
| Secretos en el móvil | `expo-secure-store` (código de recuperación, claves) |
| Copia de seguridad | `expo-file-system` + selector de documentos de Android (Google Drive) y cifrado AES-GCM |
| Gráficos | `react-native-gifted-charts` o `victory-native` |
| Calidad | ESLint, Prettier, `tsc --noEmit`, Jest + `jest-expo` + React Native Testing Library |
| CI | GitHub Actions (`.github/workflows/hogarin-android.yml`): tipos, lint, formato y tests en cada push; después, APK |

## 3. Arquitectura

```
┌────────────── App Android (Expo) ──────────────┐
│  Pantallas (Expo Router)                        │
│      │ hooks (useHoy, useCalendario…)           │
│  Dominio: TypeScript puro y testeado            │
│   urgencia · próxima fecha · rotación · carga   │
│   · previsión diaria · sugerencias              │
│      │                                          │
│  Repositorios (Drizzle) ──► SQLite local        │
│      │                         ▲                │
│  Motor de sync ── outbox ──────┘                │
│  Planificador de avisos · Servicio temporizador │
└──────────────┬──────────────────────────────────┘
               │ HTTPS (RPC) + Realtime
┌──────────────▼──────────────────────────────────┐
│ Supabase: Postgres + RLS + funciones RPC        │
│ auth anónima · invitaciones · recuperación      │
└─────────────────────────────────────────────────┘
```

- **Toda la lógica de negocio** (§4 de la especificación) vive en `src/domain` como funciones puras sin dependencias de React ni de la base de datos: es lo primero que se prueba.
- La UI **solo lee de SQLite**; nunca espera a la red. La sincronización ocurre en segundo plano.

## 4. Modelo de datos

Mismas tablas en SQLite y en Postgres. Columnas comunes en todas: `id uuid` (generado en el móvil), `household_id`, `updated_at` (reloj del cliente, para resolver conflictos), `server_updated_at` (lo pone el servidor, para la sincronización), `deleted_at` (borrado lógico).

| Tabla | Campos principales |
|---|---|
| `households` | nombre, `vacation_from`, `vacation_to` |
| `members` | `user_id` (usuario anónimo de Supabase), nombre, color, `recovery_hash`, `removed_at` |
| `member_profiles` | hora de levantarse y acostarse, días y horario fuera de casa, nivel de exigencia |
| `member_task_prefs` | `member_id`, tipo de tarea, preferencia (gusta · igual · evitar) |
| `absences` | `member_id`, desde, hasta |
| `rooms` | nombre, tipo, orden |
| `tasks` | `room_id`, título, `frequency_days`, `intensity` (1–3), `mode` (rotating · fixed · joint), `fixed_member_id`, `est_minutes` |
| `task_reminders` | `task_id`, `member_id`, hora |
| `routines` | nombre, hora, días (máscara L–D), `owner` (miembro u hogar) |
| `routine_tasks` | `routine_id`, `task_id`, orden |
| `occurrences` | `task_id` o `routine_id`, `due_date`, `pinned_at` (fecha/hora fijada en calendario), estado, `postponed_to`. **Fases 1–2:** no existe todavía; la fecha se calcula al vuelo y `tasks` guarda `postponed_until` y `pinned_date`. Se materializa en la fase 3, cuando cada ocurrencia necesite responsable. |
| `occurrence_assignees` | `occurrence_id`, `member_id` |
| `completions` | `task_id` (fases 1–2; `occurrence_id` desde la fase 3), `done_on`, `completed_at`, `minutes`, `timed` (bool), `is_joint`, `prev_postponed_until` / `prev_pinned_date` (para deshacer) |
| `completion_members` | `completion_id`, `member_id` (las conjuntas tienen varias filas; la carga cuenta entera para cada una) |
| `invites` (solo servidor) | `token_hash`, `expires_at`, `used_at` |

Las estadísticas (carga de 14 días, «Ambos», vista mes) son **consultas SQL sobre `completions` + `completion_members`** en el propio móvil.

## 5. Sincronización

1. **Escritura local**: cada cambio se guarda en SQLite y en una tabla `outbox` (tabla, id, fila).
2. **Subida**: cuando hay red, la app envía el `outbox` en lotes a la función RPC `sync_push`, que aplica cada fila solo si su `updated_at` es más reciente que el guardado (gana el último cambio) y fija `server_updated_at = now()`.
3. **Bajada**: `sync_pull(cursor)` devuelve las filas del hogar con `server_updated_at > cursor`; el móvil las aplica y guarda el nuevo cursor. Usar el reloj del servidor para el cursor evita problemas si los relojes de los móviles no coinciden.
4. **Tiempo real**: un canal de Supabase Realtime por hogar avisa de cambios y dispara una bajada.
5. **Borrados**: lógicos (`deleted_at`), para que se propaguen.
6. **Excepción**: `completions` y `completion_members` solo se añaden, nunca se editan, así que no generan conflictos.

## 6. Identidad, invitación y seguridad

- **Sin cuentas**: al abrir la app por primera vez se crea un **usuario anónimo** de Supabase; su sesión se guarda en el móvil.
- **RLS** en todas las tablas: solo se accede a filas cuyo `household_id` pertenece a un `member` con `user_id = auth.uid()`.
- **Invitación**: `create_invite()` genera un token aleatorio de 128 bits, guarda solo su hash, caduca en 48 h y es de un solo uso. Se comparte como enlace (`hogarin://unirse?t=…`) o QR. `accept_invite(token)` crea el miembro.
- **Código de recuperación**: se genera en el móvil y se guarda en `expo-secure-store`; el servidor solo guarda su hash. `recover(code)` vincula el miembro al nuevo usuario anónimo. Con límite de intentos.

## 7. Avisos (Android)

- **Ventana deslizante**: se programan solo los avisos de las próximas 48 h y se recalculan al abrir la app, tras cada sincronización y una vez al día en segundo plano.
- Las tareas dentro de una rutina usan el aviso de la rutina; se respetan las horas de sueño y fuera de casa salvo hora fijada a mano.
- Acciones en la notificación: «Hecha», «Aplazar», «Iniciar temporizador».
- Permisos: notificaciones (Android 13+) y alarmas exactas. Algunos fabricantes (Xiaomi, Huawei, Samsung) cierran apps en segundo plano: la app guiará para quitarla de la optimización de batería.

## 8. Temporizador

- Se guarda la **hora de inicio** (y las pausas) en SQLite, no un contador: el tiempo es correcto aunque Android cierre la app.
- Mientras corre, un **servicio en primer plano** muestra una notificación persistente con el cronómetro y botones Pausar / Terminar.

## 9. Copia de seguridad

- Desactivada por defecto. Al activarla: exportación cifrada (AES-GCM, clave derivada del código de recuperación) a un archivo que el usuario elige en Google Drive.
- Se hace automáticamente al abrir la app si la última tiene más de 24 h. Restaurar importa el archivo y sincroniza.

## 10. Estructura del proyecto

```
home-task-planner/app/
├── app/                 # pantallas (Expo Router)
│   └── (tabs)/          # hoy, calendario, rutinas, habitaciones, hogar
├── src/
│   ├── domain/          # reglas puras: urgencia, rotación, carga, previsión
│   ├── db/              # esquema Drizzle, migraciones, repositorios
│   ├── sync/            # outbox, push, pull, realtime
│   ├── notifications/   # planificador de avisos
│   ├── timer/           # servicio del temporizador
│   └── ui/              # componentes y tema (colores del mock)
├── supabase/
│   ├── migrations/      # SQL: tablas, RLS, funciones RPC
│   └── tests/
└── __tests__/
```

## 11. Plan por fases

| Fase | Contenido | Resultado |
|---|---|---|
| **0 · Base** | Proyecto Expo, TypeScript, lint, tests, CI, primer APK | App vacía instalada en tu móvil |
| **1 · Uso en un móvil** | SQLite, habitaciones con plantillas, tareas, Hoy, urgencia, completar y aplazar | Usable por una persona sin conexión |
| **2 · Hábitos** | Avisos por tarea y persona, rutinas, temporizador | Avisos y cronómetro reales |
| **3 · Pareja** | Supabase, usuario anónimo, sync, invitación QR, rotación por carga, tareas conjuntas | Dos móviles compartiendo hogar |
| **4 · Visión** | Calendario (semana y mes, planificación), estadísticas y «Ambos» | Historial y planificación |
| **5 · Personalización** | Formulario inicial y sugerencias, ausencias y vacaciones, recuperación, copia de seguridad | MVP completo |

Cada fase termina con un APK que se descarga de la release «hogarin-latest» y se prueba en el móvil.

## 12. Qué hace falta para empezar

- Un **móvil Android** con «Instalar apps desconocidas» permitido para el navegador o gestor de archivos.
- Nada más para las fases 0–2: el APK lo genera GitHub Actions. Una **cuenta de Expo** (gratis) solo si más adelante se usa EAS Update.
- Un **proyecto de Supabase** (gratis), a partir de la fase 3. En el plan gratuito, un proyecto sin actividad durante varios días se pausa; con uso diario no ocurre.
- Opcional: un ordenador con Node.js para ver cambios al instante con un _development build_. Sin ordenador, cada cambio llega como APK nuevo.
