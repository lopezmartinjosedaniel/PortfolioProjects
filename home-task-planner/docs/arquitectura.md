# Arquitectura técnica — Hogarín

_Versión 0.5 · diciembre 2026 · implementa la [especificación funcional](especificacion-funcional.md) v0.3._

## 1. Decisiones

| Tema              | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Motivo                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Distribución      | **Uso propio**, sin tiendas: APK instalado directamente.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Sin costes ni revisión de tiendas.                                                                                                            |
| Plataforma        | **Solo Android**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Simplifica avisos, temporizador y pruebas.                                                                                                    |
| App               | **React Native + Expo**, en **TypeScript**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Sin experiencia previa: es la opción con más documentación, ejemplos y librerías; un único lenguaje para app, lógica y funciones de servidor. |
| Datos en el móvil | **SQLite** (`expo-sqlite`) + **Drizzle ORM**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Funciona sin conexión; las estadísticas son consultas SQL.                                                                                    |
| Servidor          | **Supabase** (Postgres, usuarios anónimos, RLS, Realtime).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Sin cuentas de usuario, SQL también en el servidor, plan gratuito suficiente para un hogar.                                                   |
| Sincronización    | Propia y sencilla: cola de cambios + «gana el último cambio».                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2–3 personas: los conflictos son raros. Se puede sustituir por PowerSync sin rehacer la app.                                                  |
| Builds            | **GitHub Actions** compila el APK (`expo prebuild` + Gradle) en cada push; solo desde `main` aplica las migraciones y lo publica en la release «hogarin-latest» y en una **página de descarga** en GitHub Pages (`descarga/`: plantilla y `generar.mjs`; las novedades están en `app/novedades.json`, que también lleva la app, y la CI falla si no empiezan por la versión de `app.json`). La página publica además `version.json`, que la app consulta para avisar de que hay una versión nueva (`lib/appUpdate.ts` y `UpdateBridge`: al abrir y al volver a la app, como mucho cada 6 h; sin conexión no pasa nada). **EAS Update** queda como opción futura para enviar cambios sin reinstalar. | Sin cuenta de Expo, sin ordenador ni Android Studio.                                                                                          |

## 2. Stack

| Capa                    | Librería                                                                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navegación              | Expo Router (pestañas Hoy · Calendario · Rutinas · Habitaciones · Hogar)                                                                                                                                                                                                                                       |
| Orientación             | `expo-screen-orientation` (0.110): vertical en el móvil; en tablets y plegables abiertos gira con la pantalla                                                                                                                                                                                                  |
| Web                     | 0.112: la misma app con `react-native-web`, exportada a `hogarin/app/` de GitHub Pages. `index.web.ts` aísla la página con `public/coi-sw.js` (COOP/COEP y CSP), abre SQLite en el navegador y no carga widgets, avisos ni tareas en segundo plano; `*.web.ts(x)` sustituyen lo que es solo de Android         |
| iOS                     | 0.113: el iPhone usa la web en la pantalla de inicio (PL5 B). `hogarin-ios.yml` compila la app nativa en macOS de GitHub Actions para el simulador y sin firmar (PL6 A), a mano o cuando cambian `app.json` o las dependencias; sin TestFlight hasta tener cuenta de Apple                                     |
| APK más pequeño         | 0.115 (RN2 A): R8 en modo completo reduce y ofusca el código (lo trae la plantilla de Expo 58) y `plugins/withShrinkResources.js` quita los recursos sin uso, protegiendo con `tools:keep` las imágenes del JavaScript, fuentes y raw. La CI comprueba que todas las imágenes del empaquetado siguen en el APK |
| Avisos web              | 0.114: Web Push con VAPID y sin contenido. La suscripción se guarda en `push_tokens` como `webpush:<dirección>` (solo servicios conocidos: `web_push_endpoint_ok`); «avisar» firma un JWT ES256 (`webpush.ts`) y el service worker enseña «Hay novedades» o sincroniza si la app está a la vista               |
| Base de datos local     | `expo-sqlite` + `drizzle-orm` (consultas reactivas con `useLiveQuery`) + migraciones de Drizzle                                                                                                                                                                                                                |
| Servidor                | `@supabase/supabase-js` (auth anónima, RPC, Realtime)                                                                                                                                                                                                                                                          |
| Avisos y temporizador   | `expo-notifications`: avisos locales programados y notificación fija del temporizador                                                                                                                                                                                                                          |
| Tareas en segundo plano | `expo-task-manager` (botones de notificación con la app cerrada) y `expo-background-task` (0.82: avisos, calendario y widget cada ≥ 6 h)                                                                                                                                                                       |
| Invitación              | `expo-linking` (enlace), `react-native-qrcode-svg` (mostrar QR), `expo-camera` (leer QR)                                                                                                                                                                                                                       |
| Secretos en el móvil    | `expo-secure-store` (código de recuperación, claves)                                                                                                                                                                                                                                                           |
| Copia de seguridad      | `expo-file-system` + selector de documentos de Android (Google Drive) y cifrado AES-GCM                                                                                                                                                                                                                        |
| Gráficos                | `react-native-gifted-charts` o `victory-native`                                                                                                                                                                                                                                                                |
| Calidad                 | ESLint, Prettier, `tsc --noEmit`, Jest + `jest-expo` + React Native Testing Library                                                                                                                                                                                                                            |
| CI                      | GitHub Actions (`.github/workflows/hogarin-android.yml`): tipos, lint, formato y tests en cada push; después, APK                                                                                                                                                                                              |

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

| Tabla                                                  | Campos principales                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `households`                                           | nombre                                                                                                                                                                                                                                                                                                    |
| `members`                                              | `user_id` (usuario anónimo de Supabase), nombre, color, `default_reminder_minutes` (hora de aviso por defecto)                                                                                                                                                                                            |
| `profiles`                                             | uno por persona (`id` = miembro): hora de levantarse y acostarse, días y horario fuera de casa, días de teletrabajo, preferencias por título de tarea (JSON: gusta · evitar), `completed_at`                                                                                                              |
| `household_settings`                                   | uno por hogar (`id` = hogar): exigencia (relajado · normal · exigente)                                                                                                                                                                                                                                    |
| `absences`                                             | `member_id` (null = vacaciones de todo el hogar), `start_date`, `end_date` (incluidos)                                                                                                                                                                                                                    |
| `member_recovery` (solo servidor)                      | `member_id`, hash del código de recuperación; `recovery_attempts` para el límite de intentos                                                                                                                                                                                                              |
| `member_devices`, `device_info` (solo servidor, 0.111) | Otros dispositivos de cada persona (`user_id` → `member_id`) y su nombre y último día de conexión. El principal sigue en `members.user_id`                                                                                                                                                                |
| `local_settings` (solo móvil)                          | ajustes de este móvil (copia diaria: carpeta, archivo, última copia). No se sincroniza.                                                                                                                                                                                                                   |
| `rooms`                                                | nombre, tipo, orden                                                                                                                                                                                                                                                                                       |
| `tasks`                                                | `room_id`, título, `frequency_days`, `intensity` (1–3), `mode` (rotating · fixed · joint), `fixed_member_id`, `est_minutes`, `open_to_all` (pendiente del hogar: sin responsable a propósito)                                                                                                             |
| `tasks.one_off`                                        | tarea puntual: se hace una vez; su fecha (opcional) es `pinned_date`                                                                                                                                                                                                                                      |
| `task_requests`                                        | `task_id`, `from_member_id`, `to_member_id`, `status` (open · accepted · declined · expired · cancelled · closed), `expires_at`, `responded_at`                                                                                                                                                           |
| `task_reminders`                                       | `task_id`, `member_id`, `time_minutes` (una hora por tarea y persona)                                                                                                                                                                                                                                     |
| `routines`                                             | nombre, `time_minutes` (null = sin aviso), `days_mask` (lunes = bit 0), `owner_member_id` (null = hogar), `enabled`                                                                                                                                                                                       |
| `routine_tasks`                                        | `routine_id`, `task_id`, `position`                                                                                                                                                                                                                                                                       |
| `occurrences`                                          | `task_id` o `routine_id`, `due_date`, `pinned_at` (fecha/hora fijada en calendario), estado, `postponed_to`. **Fases 1–2:** no existe todavía; la fecha se calcula al vuelo y `tasks` guarda `postponed_until` y `pinned_date`. Se materializa en la fase 3, cuando cada ocurrencia necesite responsable. |
| `occurrence_assignees`                                 | `occurrence_id`, `member_id`                                                                                                                                                                                                                                                                              |
| `completions`                                          | `task_id` (fases 1–2; `occurrence_id` desde la fase 3), `done_on`, `completed_at`, `minutes`, `timed` (minutos medidos con temporizador o escritos a mano), `is_joint`, `prev_postponed_until` / `prev_pinned_date` (para deshacer)                                                                       |
| `completion_members`                                   | `completion_id`, `member_id` (las conjuntas tienen varias filas; la carga cuenta entera para cada una)                                                                                                                                                                                                    |
| `invites` (solo servidor)                              | `token_hash`, `expires_at`, `used_at`, `member_id` (invitación de reingreso)                                                                                                                                                                                                                              |
| `active_timer` (solo móvil)                            | `task_id`, `routine_id`, `started_at`, `paused_at`, `paused_ms`. No se sincroniza ni lleva columnas de sincronización.                                                                                                                                                                                    |

Las estadísticas (carga de 14 días, «Ambos», vista mes) son **consultas SQL sobre `completions` + `completion_members`** en el propio móvil.

## 5. Sincronización

1. **Escritura local**: cada cambio se guarda en SQLite; unos _triggers_ de SQLite apuntan la tabla y la clave de la fila en `outbox`. Mientras se aplican filas bajadas (`sync_state.applying = 1`) los triggers no actúan, para no devolverlas al servidor. Al subir se lee la fila actual (sin duplicados) y se quita `is_me`, que es solo local.
2. **Subida**: cuando hay red, la app envía el `outbox` en lotes a la función RPC `sync_push`, que aplica cada fila solo si su `updated_at` es más reciente que el guardado (gana el último cambio) y fija `server_updated_at = now()`.
3. **Bajada**: `sync_pull(hogar, cursor)` devuelve las filas de ese hogar (solo si quien llama pertenece a él) con `server_updated_at > cursor`; el móvil las aplica y guarda el nuevo cursor. Usar el reloj del servidor para el cursor evita problemas si los relojes de los móviles no coinciden.
4. **Tiempo real**: cada subida añade una fila a `sync_events`; la app escucha esa tabla con Realtime (filtrada por hogar) y sincroniza al momento. Además sincroniza al abrirse, 2 s después de cada cambio local y cada 5 minutos con la app abierta.
   El cursor se guarda con 5 s de solape para no perder filas escritas en transacciones simultáneas; aplicar dos veces la misma fila no cambia nada.
5. **Borrados**: lógicos (`deleted_at`), para que se propaguen.
6. **Excepción**: `completions` y `completion_members` solo se añaden, nunca se editan, así que no generan conflictos.
7. **Estado del servidor**: las migraciones se ejecutan a mano en el SQL Editor o, con el secreto `SUPABASE_DB_URL`, las aplica la CI (trabajo `migrar`, antes del APK) con `supabase/aplicar.sh`, que ejecuta solo las que `schema_status()` da por pendientes, cada una en una transacción, y comprueba al final que no falta ninguna. Antes de la primera sincronización de cada arranque, la app llama a `schema_status()`, que mira el esquema real (tablas y columnas) y devuelve las migraciones que conoce y las que faltan. Si falta alguna, o el servidor no conoce una que la app necesita (`sync/serverSchema.ts`), no sincroniza y dice qué archivos ejecutar; lo pendiente se queda en el `outbox` y sube al arreglarlo. Así, una migración olvidada no hace que el servidor descarte columnas en silencio. Cada migración nueva vuelve a crear `schema_status()` con su comprobación y se añade a `REQUIRED_MIGRATIONS`; las pruebas fallan si un archivo de `supabase/migrations` falta en alguno de los dos. `supabase/comprobar.sql` hace una revisión parecida a mano.
8. **Versiones distintas en cada móvil**: `sync_push` solo actualiza las columnas que trae la fila, así que una versión antigua que no conoce una columna nueva no la deja en blanco al subir. Además `schema_status()` dice la versión mínima de la app (`min_app`); desde la 0.9.1, una app más antigua no sincroniza y pide instalar el APK nuevo. Se sube `min_app` cuando una migración cambia algo que las versiones anteriores harían mal (p. ej. 0.8.0: sin conocer «pendiente del hogar», una 0.7 la volvería a asignar).

## 6. Identidad, invitación y seguridad

- **Sin cuentas**: al abrir la app por primera vez se crea un **usuario anónimo** de Supabase; su sesión se guarda en el móvil.
- **RLS** en todas las tablas: solo se **leen** filas cuyo `household_id` pertenece a un `member` con `user_id = auth.uid()`. Nadie escribe directamente en las tablas: todo pasa por las funciones `register_household`, `create_invite`, `accept_invite` y `sync_push`, que comprueban la pertenencia y fijan `user_id` (un móvil no puede hacerse pasar por otra persona).
- **Salir del hogar**: «Sacar» marca `deleted_at` en el miembro; desde ese momento sus llamadas se rechazan. Su historial se conserva, sus tareas fijas pasan a rotar y las suyas se reparten.
- **Invitación**: `create_invite()` genera un token aleatorio de 128 bits, guarda solo su hash, caduca en 48 h y es de un solo uso. Se comparte como enlace (`hogarin://unirse?t=…`) o QR. `accept_invite(token)` crea el miembro.
- **Código de recuperación**: 20 símbolos (alfabeto sin caracteres confundibles, ~98 bits) generados en el móvil y guardados en `expo-secure-store`. `set_recovery(miembro, código)` guarda solo su SHA-256 (solo lo puede llamar esa persona); al cambiarlo, el anterior deja de valer. `recover(código)` vincula el miembro al nuevo usuario anónimo y el móvil anterior pierde el acceso. Máximo 10 intentos por usuario y hora; un código incorrecto devuelve null (no un error) para que el intento quede apuntado.
- **Reinstalar o móvil nuevo (0.18.0)**: el plugin `withBackupRules` hace que la copia de seguridad de Android (Auto Backup y paso a otro móvil) guarde la carpeta `SQLite/` (hogar, sesión de Supabase y una copia del código en `local_settings`, clave `recuperacion.copia`) y las preferencias, pero no el almacén seguro (sus claves no salen del móvil). Si al sincronizar la sesión ya no es la de «yo» (`members.user_id` ≠ usuario actual), `reconnectInstall` llama a `recover()` con el código guardado de esa misma persona, una vez por arranque, y vuelve a bajar el hogar. Si no hay código o no vale, Hoy enseña el aviso con «Recuperar con el código».
- **Reingreso**: desde Hogar › Personas › «Nuevo móvil» se crea una invitación ligada a esa persona (`create_invite(hogar, miembro)`); al aceptarla, el nuevo móvil pasa a ser esa persona, con su historial, sin crear otra.
- **Permisos dentro del hogar (0.58.0)**: cada persona cambia su propia fila; las demás, solo un admin, y a quien creó el hogar nadie más (`sync_push` ignora lo no permitido y re-marca la fila buena como más nueva para que el móvil la baje). «Nuevo móvil» de otra persona, solo un admin (de quien creó el hogar, solo ella). Borrar el hogar, solo quien lo creó. Detalle y auditoría en `docs/seguridad.md`.

### Reparto (fase 3)

- Cada tarea tiene un modo: **rotar**, **siempre una persona** o **juntos**, y un responsable (`assigned_member_id`).
- Al completar una tarea que rota, pasa a quien menos **carga** lleva: minutos × factor de intensidad (1 · 1,25 · 1,5) de los últimos 14 días. Las conjuntas cuentan enteras para cada participante. La carga de quien entró hace menos de 14 días se escala a 14 días. Con menos de un 15 % de diferencia se considera empate y le toca a quien la hizo hace más tiempo.
- Reasignar a mano cambia el responsable hasta la próxima vez que se complete. Deshacer devuelve el responsable anterior (`prev_assigned_member_id`).
- En **Hoy**, cada persona ve primero lo suyo, lo conjunto y lo aún sin asignar, y debajo «De …» lo de la otra persona.

### Calendario y planificación (fase 4)

- **Historial**: los registros (`completions` + `completion_members`) de un rango de días; cada día muestra un punto por persona que hizo algo sola y uno ámbar si hubo conjuntas.
- **Previsión**: se calcula en el móvil (`domain/forecast.ts`) suponiendo que cada tarea se hace el día que toca: próxima fecha, y después cada `frequency_days`. Lo vencido sale hoy. La primera vez es del responsable actual; las siguientes son «por rotación» salvo en las fijas y las conjuntas.
- **Planificar**: fija `pinned_date` y, opcionalmente, `pinned_minutes` (hora) y el responsable. Manda sobre la frecuencia hasta que se hace; ese día el aviso pasa a esa hora. Hacerla la quita y deshacer la devuelve (`prev_pinned_minutes`).
- **Vista mes**: 5 tonos de un solo verde según los minutos hechos (≤15, ≤30, ≤60, ≤120, >120); los días futuros llevan borde discontinuo y los minutos previstos.
- **Estadísticas**: minutos y % del reparto (las conjuntas cuentan enteras para cada persona), apartado «Ambos», evolución de 8 semanas, medias por habitación y por tarea, % a tiempo (hecha antes o el día que tocaba) y racha (días seguidos con algo hecho). Aviso de reparto desequilibrado si la carga de 14 días difiere más de un 15 %.
- **Colores**: verde para quien crea el hogar, después azul, naranja y magenta; el ámbar es solo para «Ambos». Paleta comprobada para daltonismo.
- **Avisos en pareja**: cada móvil solo avisa de las tareas de su persona, las conjuntas y las aún sin asignar.

### Personalización (fase 5)

- **Formulario inicial** (opcional, se puede saltar y rehacer desde Hogar): hora de levantarse y acostarse, días y horario fuera de casa, teletrabajo, exigencia del hogar y «me gusta / prefiero evitar» por tarea.
- **Sugerencias** (`domain/suggestions.ts`), que se aplican solo si se marcan: frecuencias de las tareas de plantilla según la exigencia (×1,5 relajado, ×0,7 exigente), hora de aviso por defecto (al volver a casa o una hora después de levantarse) y rutinas «Mañana» y «Antes de cenar».
- **Avisos**: la hora por defecto se aparta del sueño y de las horas fuera de casa (pasa al final de la franja; si ya es hora de dormir, ese día no avisa). Las horas elegidas a mano (de la tarea, fijada en el calendario o de una rutina) se respetan.
- **Preferencias**: solo deshacen empates en el reparto (dentro del 15 %): primero quien la prefiere, después indiferente y por último quien la evita. No cambian quién lleva más carga.
- **Vacaciones del hogar**: la urgencia se congela (los días de vacaciones no cuentan; lo que tocaría durante ellas pasa al día siguiente de volver), el calendario no prevé nada y no hay avisos.
- **Ausencia de una persona**: no se le asigna nada esos días (lo suyo, también lo fijo, va a quien está), no recibe avisos y su carga se compara solo con los días que estuvo. Las conjuntas hechas en su ausencia cuentan solo para quien estaba.
- **Calendario y Hoy**: los días de vacaciones o ausencia llevan una franja gris (neutra, distinta de los colores de las personas); Hoy muestra un aviso mientras duran.

### Reparto de la semana (HU6.6, 0.20.0)

- `domain/weekPlan.ts` (`planWeek`): parte de la previsión (`forecastTasks`, hoy + 6 días) y simula la rotación con `pickAssignee`, sumando a la carga de 14 días lo que asigna en la semana y actualizando «quién la hizo por última vez». Orden de decisión: cambio a mano → pendiente del hogar → responsable actual (próxima vez) → fija → propuesta por carga.
- Cambios a mano: tabla sincronizada `plan_overrides` (id `tarea:día`, migración local 10 y `20261217000000_reparto.sql`). `overrideFor` empareja un cambio con la vez más cercana dentro de media frecuencia. `computeAssignee` lo usa al reasignar tras completar; `assignPending` lo aplica si el cambio es más nuevo que la última asignación (llegó de otro móvil). La próxima vez no se guarda como cambio: `setPlanAssignee` reasigna directamente.

### Personas sin móvil (HU6.7, 0.21.0)

- Una persona sin móvil es un `members` sin `user_id` (y sin `is_me`): `db/offline.ts`. La añade un admin con `addOfflineMember` (local) y, al sincronizar, `add_offline_member(hogar, persona)` la crea en el servidor (solo admins: `is_household_admin`, quien creó el hogar o los de `admin_member_ids`). Mientras no se registra, su id queda en `local_settings` (`miembros.sinMovil.pendientes`), así que funciona sin conexión.
- `completedBy` decide a quién cuenta una tarea marcada en este móvil: a la persona sin móvil si le tocaba y quien marca es admin. `requestTarget` no la elige.
- La invitación de «Nuevo móvil» (`create_invite(hogar, persona)`) le pone usuario al aceptarla: deja de ser «sin móvil» sin perder nada.

### Tareas en días concretos (HU4.5, 0.25.0)

- `tasks.recurrence` (texto): `w:1,4` (días de la semana, 0 = lunes), `mw:1:5` (1.º–4.º o último, `-1`, día de la semana de cada mes) o `md:15` (día del mes; si no existe, el último). `domain/recurrence.ts` lo lee, calcula si un día toca y la siguiente vez. Null en las «cada N días»; las puntuales y encadenadas no lo usan.
- `recurrenceDue` sustituye a `dueDate` con la misma prioridad (fijada → aplazada → patrón): nunca hecha, el primer día del patrón desde que se creó; hecha, el siguiente día del patrón (`nextAfterDone`: si se hizo un día que no toca y la siguiente vez está más cerca, a 2 días como mucho, se adelantó y cuenta esa). Los días de vacaciones del hogar se saltan. La urgencia es `1 + (hoy − fecha) / frecuencia aproximada`.
- `frequency_days` guarda la frecuencia aproximada (7 / nº de días a la semana; 30 al mes) para la carga, el reparto, las estadísticas y las versiones anteriores; `updateTask` la recalcula aunque el formulario mande otra (igual que la de las encadenadas, que copia la de la anterior). La previsión (`forecastTasks`) sigue el patrón en vez de sumar la frecuencia. El servidor pide la 0.25.0 (`min_app`).

### Gastos de la compra (HU6.8, 0.24.0)

- `completions.cost_cents` (céntimos, entero) y `completions.paid_by` (persona): se guardan al completar una tarea de compra (`isShoppingTask`). No hay tabla nueva: se sincronizan con el registro y deshacerlo (borrado lógico) quita el gasto. Las versiones anteriores no envían estas columnas y el servidor solo actualiza las que llegan, así que no las borran; no hace falta subir `min_app`.
- `useCostPrompt` (`ui/`) envuelve cada «hecha» interactiva: si la tarea es de compra abre `CostSheet` y solo completa al guardar. El widget (`widgetLink('cost')`) y la acción «Hecha» de los avisos abren Hoy con `?coste=<id>`. Lo que llega sin coste (comandos del temporizador) lo recoge `purchasesWithoutCost` (últimos 7 días) en una tarjeta de Hoy.
- `domain/expenses.ts`: `parseEuros`/`formatEuros`, `monthBalances` (total a partes iguales entre las personas activas; los céntimos sobrantes van a las primeras, para que los saldos sumen 0) y `settleUp` (pagos para quedar en paz, voraz). `db/expenses.ts` lee las compras del mes (`done_on` del mes, tareas de compra o con coste). Pantalla `app/gastos.tsx`.

### Gastos del hogar (HU6.9, 0.26.0)

- Tabla sincronizada `expenses` (fecha, concepto, céntimos, quién pagó y, en los pagos entre personas, `to_member_id`). Un pago no suma al total: en `monthBalances` suma a lo pagado por quien paga y resta a quien recibe. «Saldar el mes» (`settleMonth`) apunta los pagos de `settleUp`, con fecha de hoy o del último día del mes.
- `household_settings.expense_shares`: JSON {persona: porcentaje} o null (a partes iguales). `effectiveShares` normaliza a 100; quien no está en el JSON pone 0. Las partes se redondean al céntimo repartiendo los sobrantes a los decimales mayores, para que los saldos sumen 0.
- Las versiones anteriores ignoran la tabla (el servidor solo manda y la app solo aplica las tablas que conoce), así que no hace falta subir `min_app`.

### Experiencia y mascota (M14, 0.29.0)

- `lib/haptics.ts` envuelve `expo-haptics` (`performAndroidHapticsAsync`: efectos del sistema, sin permiso de vibración y respetando la «Respuesta táctil» del móvil).
- `ui/useCompleting.ts`: al marcar, vibra y deja la fila en «completing» 320 ms (el ✓ con un muelle de `Animated` y la fila atenuada) antes de completar o pedir el coste; mientras, la casilla no responde.
- `ui/Mascot.tsx`: la mascota en SVG (`react-native-svg`) en un lienzo de 100 × 100 con colores fijos del logo; las expresiones combinan ojos, cejas y boca. Es decorativa (oculta a TalkBack). `useMascotOn` (`db/hooks.ts`) lee el ajuste local `ui.mascot`.
- `ui/DoneCelebration.tsx` (racha: `achievementsData(...).totals.runs.current + 1`), `ui/SortSheet.tsx` y `EmptyState` con `mascot` y `actions`.

### Accesibilidad (HU4.13, 0.42.0)

- `src/ui/__tests__/contrast.test.ts` calcula el contraste WCAG de cada par texto/fondo y de cada marca sobre la tarjeta en `palettes.light` y `palettes.dark`; un color que no llegue rompe las pruebas.
- Los colores de las personas viven en `src/domain/memberColors.ts`. `memberColor` cambia al pintar los antiguos poco legibles (el rosa `#D946A8`); lo aplican `useMembers` y `MemberBadge`, sin tocar los datos sincronizados.
- `rowA11yLabel` (`src/ui/TaskRow.tsx`) arma lo que lee TalkBack en cada fila. La auditoría completa está en `docs/auditoria-accesibilidad.md`.

### Confeti (HU4.12, 0.41.0)

- `confetti(kind, screen, origin, rand)` (`src/domain/confetti.ts`) calcula las piezas de cada celebración (`done`, `allDone`, `routine`, `trophy`): punto de salida, desplazamiento, giro, tamaño, color, retraso y duración. `trajectory` da las curvas para `interpolate` (arco que frena al subir y acelera al caer; recta en la lluvia). Con `seeded` las pruebas son repetibles.
- `src/ui/celebrations.ts` es una cola fuera de React (como los trofeos): `celebrate(kind)`, `noteTouch(x, y)` desde `TaskRow` (el ✓ o el final del deslizamiento; vale 1,5 s) y `celebrateAllDone()`, que solo lanza la lluvia si se marcó algo en los últimos 4 s.
- `Confetti` (en `_layout`, sobre todo, `pointerEvents="none"` y oculto a TalkBack) anima cada pieza con un `Animated.Value` en el hilo nativo y quita cada celebración al acabar; como mucho 3 a la vez. Se salta con el ajuste local `ui.confetti` = `off` o con «Quitar animaciones».
- Lanzan confeti `useCompleting` (Hoy y habitación), la ficha, `Recorrido` (la última de la rutina llueve), `DoneCelebration` y `TrophyToast`.

### Búsqueda (HU4.11, 0.40.0)

- `searchTasks(query, items)` (`src/domain/search.ts`) pliega con `fold` (sin tildes ni mayúsculas), exige que cada palabra esté en el nombre, la habitación o algún paso, y ordena: empieza igual (0) > todas las palabras en el nombre con alguna al principio de palabra (1) > en el nombre (2) > habitación (3) > mezcla (4) > solo pasos (5), y después por título. Devuelve dónde coincidió y el paso.
- `useStepTitles` (`src/db/hooks.ts`) da los pasos de cada tarea con una consulta en vivo; `app/buscar.tsx` la cruza con `useTaskViews` y limita a 50 resultados.

### Progreso de habitaciones (0.39.2)

- `buildRoomViews` da `progress = doneToday / due` con `due = doneToday + pending` (vencidas y para hoy sin hacer), y `houseProgress` suma todas las habitaciones. Sustituye a `cleanliness` (urgencia media de todas las tareas, que mezclaba lo que aún no toca); `roomCleanliness` queda sin usar en las pantallas.
- Habitaciones ordena «necesitan atención» por vencidas y luego por progreso, solo entre las que tienen algo pendiente.

### Recalcular reparto (HU6.12, 0.39.0)

- `rebalanceWeek` (`src/domain/rebalance.ts`, sin base de datos) parte de la carga hecha desde el lunes, suma lo que no se mueve (`movable: false`: fijas, conjuntas para los presentes, cambios a mano y peticiones abiertas) y reparte lo movible en orden voraz (día, carga descendente, id) con `pickAssignee`, salvo que quien la tiene esté dentro del margen de empate (`LOAD_TIE_MARGIN`), que se la queda. Devuelve los cambios y los minutos de la semana por persona antes y después.
- `weekRebalance` (`src/db/rebalance.ts`) monta la entrada con `buildTaskViews` (vencido y hasta `planEnd(today)`, sin `waiting` ni `openToAll`), `plannedOverride`, `openRequestFor` y `loadRecords` filtrado desde `startOfWeek`. `applyRebalance` usa `setAssignee`, así que viaja por la sincronización como una reasignación a mano.
- A diferencia del reparto normal (carga de 14 días, una tarea cada vez al completarla), aquí se mira la semana natural y se reparte todo lo pendiente a la vez. Las veces siguientes que propone la pantalla siguen saliendo de la carga de 14 días.

### Círculo de quién la hizo (HU6.11, 0.38.1)

- `rowBadge(task, people)` (`src/ui/MemberBadge.tsx`) decide el círculo de una fila: en las hechas hoy, `doneTodayBy` (una persona con `label` «La hizo …» para TalkBack; varias, `'joint'`); si no, la asignación de siempre. Antes Hoy usaba solo la asignación, así que cambiar quién la hizo no se veía en la lista aunque el registro sí cambiaba.
- `TaskRow` enseña la nota también en las hechas; Hoy solo la da si la hizo alguien distinto de a quien le tocaba.

### Hogarín en el botón flotante y en el widget (HU14.12, HU14.13, 0.38.0)

- El dibujo de la mascota es un SVG en texto, `mascotSvg(expression, blink)` en `src/domain/mascot.ts` (con `Expression`, `EXPRESSIONS` y `MASCOT_KEY`). La app lo pinta con `SvgXml` (`ui/Mascot`) y el widget con `SvgWidget`, así que nunca se separan. Las «z» de dormida son trazos, porque el widget no tiene fuentes dentro del SVG.
- `mascotSvg(expression, blink, framed)`: con `framed` (botón de Hoy, 0.39.3) el `viewBox` se centra en el centroide de la silueta (`HOUSE_CENTER`, y ≈ 56, no en el centro de la caja, que la dejaba subida) con medio lado `HOUSE_RADIUS × (1 + 4/24)`, de modo que dibujada en el interior del círculo (56 dp) queda a unos 4 dp del borde; sin las «z» de dormida.
- `widgetExpression(pending, done, vacation)` (`src/db/widgetData.ts`) elige la cara del widget; `widgetData` la devuelve en `mascot` (null con `ui.mascot = off`). `WidgetBridge` redibuja también cuando cambia ese ajuste.
- `fabItems` (`src/domain/fabMenu.ts`) decide qué atajos salen y en qué orden. `MascotFab` (`src/ui/MascotFab.tsx`) va dentro de la vista de Hoy, no en un `Modal`, para quedar alineado con el botón; el fondo y las opciones se pintan encima de la lista. Usa `BackHandler` mientras está abierto, `AccessibilityInfo.isReduceMotionEnabled` para saltarse la animación y `anchorRef` para el paso del tutorial.
- «Hacer lo urgente» reutiliza el recorrido por habitación (`/habitacion/urgente`) y «Empezar una rutina», `/rutina/recorrer`; con más de una opción, Hoy abre una `OptionSheet` para elegir.

### Aplazadas y corregir lo hecho (HU4.10, HU6.11, 0.37.1)

- `postponedTasks(views, today)` (`src/db/todaySort.ts`) elige las de `postponedUntil > today` sin hacer hoy, ordenadas por fecha de vuelta; Hoy las pasa por el mismo `filterByPerson` y las pinta en una `CollapsibleSection` (clave `postponed` en `hoy.collapsed`). Quitar el aplazamiento es `setPostponedUntil(db, id, null)`.
- `DoneEditor` (`src/ui/DoneEditor.tsx`) es un borrador sin base de datos: `doneChanges` / `canSaveDone` (`src/domain/whoDid.ts`) deciden qué ha cambiado y si se puede guardar; quien lo usa le da `key` con id, minutos y personas del registro, así que tras guardar arranca de lo nuevo. La ficha lo pone en «Lo apuntado hoy» (con minutos); `useWhoDid` lo mete en una `BottomSheet` (solo personas) para el «Cambiar» del aviso.
- `saveDone` (`src/ui/useWhoDid.tsx`) llama a `changeDoneBy` o `changeCompletion` y, si lanzan, enseña el motivo con `Alert` en vez de tragárselo. Antes la hoja aplicaba al tocar una opción y no daba ninguna señal; la capa de datos ya funcionaba (prueba que encadena `changeDoneBy` y `buildTaskViews`).

### Quién la hizo y tareas repetidas (HU6.11, HU4.9, 0.37.0)

- `domain/whoDid.ts` (textos y opciones) y `ui/useWhoDid.tsx` (hoja con `OptionSheet`) llaman a `changeDoneBy` (`db/history.ts`), que reutiliza `changeCompletion`: borra el registro y crea uno igual con las personas nuevas, porque en el servidor las personas de un registro solo se añaden. `Snackbar` admite una segunda acción («Cambiar»); tras cambiar, el aviso se vuelve a enseñar con el id nuevo para que «Deshacer» siga funcionando.
- `domain/duplicates.ts`: `titleWords` (sin tildes, signos, palabras vacías y plurales simples), `similarTitles`, `findDuplicate`/`duplicateLookup` (formularios) y `duplicatePairs` (Hoy y `app/duplicados.tsx`). Las parejas descartadas se guardan en el móvil (`duplicados.descartados`).
- `db/duplicates.ts`: `mergeTasks` mueve los registros (`completions.task_id`), las encadenadas que iban detrás y los enlaces de rutinas a la que se queda, borra la otra con `deleteTask` y recalcula la duración. Sin migración: `sync_push` ya acepta cambiar `task_id` de un registro.

### Ausencias por días del calendario (0.36.0)

- 0.36.2: `ui/BottomSheet.tsx` es la hoja inferior común (antes cada hoja repetía `Modal` + fondo + estilos). Asa arriba y `PanResponder` en toda la hoja: baja con el dedo y se cierra al soltar pasado un tercio de su altura (mín. 80 dp) o con un gesto rápido (`isSheetDrag`, `sheetOffset`, `sheetDismiss` en `domain/swipe.ts`); si no, vuelve con un muelle. Una lista con scroll dentro (gastos) se queda el gesto, y la hoja se baja desde el asa o el título. La usan todas las hojas: ordenar/persona, aplazar, coste, minutos, reparto y gasto, confirmaciones y el menú «⋯».

- `domain/daySelection.ts`: `tapDay` (modos `days` y `range` con `anchor`), `toRuns` (días → tramos seguidos) y `formatRuns`. Sin cambios en el esquema: cada tramo se guarda con `addAbsence` como hasta ahora, así que el servidor y las versiones anteriores lo entienden igual.
- `ui/DayPicker.tsx`: mes con flechas, cada día es un `checkbox` (TalkBack dice la fecha, si está marcado y si ya hay ausencia). `app/ausencias.tsx` acepta `?day=`.

### Duración típica, filtro y orden de Hoy (0.35.0)

- 0.35.1: `Disclosure` y `DisclosureHeader` (`ui/components.tsx`) para lo que se despliega: fila con título, resumen y flecha, sin aspecto de botón; `accessibilityState.expanded` para TalkBack. Los usan «Más» en la ficha y «Más opciones» en el formulario.

- `domain/typicalMinutes.ts`: reglas por palabras del nombre (sin tildes), de lo más concreto a lo más general; `typicalMinutes` cae a `defaultMinutes(intensidad)`. `createTask` lo usa, y `refreshEstimate` lo pasa como valor sin mediciones a `estimateMinutes(medidas, fallback)`. También se recalcula al cambiar el nombre.
- `db/estimates.ts`: `recalcEstimatesOnce` recorre las tareas una vez por móvil (clave local `estimaciones.version`), al abrir la base en `db/client.ts`. `est_minutes` se sincroniza; como el cálculo es el mismo en cada móvil, los dos llegan al mismo valor.
- `db/todaySort.ts`: `TodayPerson` (`'me' | 'all' | {memberId}`, clave `hoy.persona`) y `filterByPerson` (mismo criterio que `splitByAssignee`). `ui/ListControls.tsx` son los chips; `ui/OptionSheet.tsx` (antes `SortSheet`) es la hoja genérica para elegir.

### Hacer lo urgente por habitación (HU3.1, 0.34.0)

- `domain/urgentRun.ts`: `urgentTasks` elige y ordena (vencidas primero, después urgencia y título); `roomRunId` guarda el recorrido en `active_timer.routine_id` como `habitacion:<id>` (la tabla es local y sin clave ajena, así que no se toca el esquema) y `roomOfRun` lo reconoce.
- `ui/Recorrido.tsx`: el recorrido con temporizador encadenado que antes era `rutina/recorrer.tsx`, ahora con la clave, la lista y los textos por props. Lo usan `rutina/recorrer.tsx` y `habitacion/urgente.tsx`.
- `nextRoutineTask` (`db/timerCommands.ts`), que usa «Hecha» de la notificación: para `habitacion:<id>` devuelve la urgente que quede en la habitación; para una rutina, la siguiente pendiente en su orden.

### Añadir rápido, formulario por capas y bot (HU4.7–4.8, HU14.10–14.11, 0.33.0)

- `domain/quickAdd.ts`: `parseQuickTask` trabaja sobre el texto sin tildes (`fold`, misma longitud que el original en NFC) y va quitando del nombre la habitación (la de nombre más largo primero) y la primera indicación de cuándo que entiende (reglas en orden, de la más concreta a la más general). `ui/QuickAdd.tsx` lo enseña mientras se escribe; `ui/useQuickAdd.tsx` crea con `createTask` y deshace con `deleteTask`; «Más opciones» pasa lo entendido a `tarea/nueva` por parámetros.
- `TaskForm`: estado `more`, abierto de entrada si la tarea tiene días concretos, cadena, pasos o intensidad distinta de media.
- `domain/coach.ts`: `coachMessage` elige un mensaje con reglas; el texto varía con el número de día (sin azar, para que no cambie en cada render). Hoy lo enseña con `ui/CoachCard.tsx`; `coach.oculto` guarda la fecha en que se cerró.
- `domain/faq.ts`: preguntas con claves; `searchFaq` puntúa 3 por clave (o prefijo) y 1 por palabra en el texto, sin palabras vacías. Pantalla `app/ayuda.tsx` (acepta `?q=`).

### Ajustes, hojas propias y buzón (HU14.8–14.9, 0.32.0)

- `app/ajustes.tsx` (pila, desde el engranaje de Hogar) con lo de este móvil; `(tabs)/hogar.tsx` queda con Tú, Personas y Logros. `resetTips` (`ui/useTip.ts`) borra las claves `tip.*`.
- `ui/confirm.tsx`: `SheetHost` (montado una vez en `app/_layout.tsx`) pinta la hoja que piden `showSheet`, `confirmSheet` o `alertSheet` (misma firma que `Alert.alert`, que ya no se usa). Estado en un almacén de módulo con `useSyncExternalStore`.
- **Buzón**: migración `20261224000000_sugerencias.sql` con la tabla `feedback` (RLS sin permisos para la app) y `send_feedback(...)` (`security definer`: miembro del hogar, idempotente por `client_id`, máximo 5 en 24 h por usuario, recorta el texto). La app (`lib/feedback.ts`) guarda el borrador en la cola local `sugerencias.cola`, llama a `send_feedback` y después a la Edge Function `sugerencia` con el id; la cola se reintenta tras cada sincronización. `domain/feedback.ts` limpia el texto y arma los datos técnicos sin el detalle de los errores.
- **Función `sugerencia`** (`supabase/functions/sugerencia`): comprueba quién llama, lee la sugerencia con la clave de servicio (solo si es de quien llama), la manda en texto plano con Resend (`email.ts`, con pruebas sin red en la CI) y marca `emailed_at`. Secretos de Supabase: `RESEND_API_KEY`, `SUGERENCIAS_PARA` (correo que las recibe) y, opcional, `SUGERENCIAS_DE` (remitente; por defecto `onboarding@resend.dev`, que solo puede enviar al correo de la propia cuenta de Resend). Sin secretos responde 501 y la sugerencia queda guardada.
- **Puesta en marcha** (una vez): crear la cuenta de Resend y su clave; en Supabase › Edge Functions, desplegar `sugerencia` con `index.ts` y `email.ts`; en Edge Functions › Secrets, añadir los secretos. La migración la aplica la CI. Las que se guardaron antes de desplegarla no se reenvían solas: están en la tabla `feedback` (`emailed_at` vacío).

### Gestos y ficha de la tarea (HU14.6–14.7, 0.31.0)

- `domain/swipe.ts`: umbral (un tercio de la fila, 80–140 dp), si un arrastre es horizontal y qué acción toca al soltar. `TaskRow` usa `PanResponder` (sin dependencias nativas nuevas): la fila se mueve con `translateX` sobre un fondo con las dos acciones; el gesto se crea una vez y lee las props más recientes de un objeto que se actualiza en un efecto. `accessibilityActions` en el cuerpo de la fila para TalkBack. El menú «⋯» es un `Modal` que solo se monta al abrirlo.
- `app/tarea/[id].tsx` es la ficha (sin formulario); `app/tarea/editar.tsx` el formulario con «Eliminar».

### Widgets «Racha» y «Tiempo de hoy» (0.50.0)

- Dos widgets más en el plugin de `app.json` (`Racha`, `Tiempo`, con su imagen de vista previa en `assets/`). `widget/StatWidgets.tsx` los dibuja; `widget/render.tsx` (`renderFor`, `WIDGET_NAMES`) elige el componente por `widgetInfo.widgetName` en `taskHandler` y en `refreshWidget`, que redibuja los tres.
- `widgetData` añade `streak` (racha de `achievementsData` + hoy si ya no queda nada), `pendingMinutes` y `doneMinutes`; `streakMessage` da la frase.

### Barra de urgencia (0.49.0)

- `domain/urgency.ts`: `urgencyLevel(valor, vencida)` → `low | mid | high | overdue` (cortes en `URGENCY_STEPS`: 0,5 y 0,8; rojo pasado 1 o con `status === 'overdue'`) y `URGENCY_LEGEND`. Colores `urgencyLow/Mid/High/Overdue` del tema, con 3:1 sobre la tarjeta (prueba de contraste). `ui/UrgencyLegend` la dibuja en la pista `tip.barra`.

### Tareas de toda la casa (HU4.17, 0.48.0)

- Columna `tasks.whole_house` (migración 18; servidor `20261227000000_toda_la_casa.sql`). `room_id` apunta a una habitación cualquiera (la primera al crearla; otra si se borra esa).
- `est_minutes` guarda lo de una habitación. La vista (`TaskView.estMinutes`) y `taskMinutes()` (al completar o apuntar) multiplican por las habitaciones; `refreshEstimate` divide lo cronometrado entre ellas. `TaskView.perRoomMinutes` es lo de una.
- `inRoom(view, roomId)` (views.ts) decide si cuenta en una habitación: `buildRoomViews`, la ficha de habitación y la lista de Habitaciones. En el reparto no hace afinidad de habitación.

### Hogarín en fiestas (HU14.12, 0.47.0)

- `domain/festive.ts`: `festiveCostume(fecha)` (Carnaval con `easterSunday`) y el ajuste local `ui.mascotFestive`. `mascotSvg(…, costume)` añade una capa bajo la cara (antifaz, corazones) o sobre el tejado (gorros, corona).
- `ui/CostumeBridge` (en el layout raíz) fija el disfraz del día en `ui/costume.ts`, que lee `Mascot`; sin puente (pruebas), ninguno. El widget lo recibe en `widgetData().costume`. Desde 0.101 el disfraz sale de `festiveCostume(día, readFestiveSettings(db))` (festivos del calendario del móvil o del país y fiestas elegidas) y, si se pidió, el puente pide también el icono de fiesta (`lib/festiveIcon.ts` → `LauncherIcon.kt`, que cambia de alias al salir de la app).

### Momento del día (HU4.16, 0.46.0)

- Columna `tasks.day_part` (`morning|afternoon|night`, null = cuando sea): migración 17 en la app y `20261226000000_momento.sql` en el servidor (no sube `min_app`: `sync_push` solo escribe las columnas que llegan).
- `domain/dayPart.ts`: etiquetas, `dayPartAt(minutos)` y `effectiveDayPart` (el elegido o el de la hora planificada hoy). `groupToday(..., 'dayPart', roomOrder, nowMinutes)` en `db/todaySort.ts`.

### Lista de Habitaciones, reparto en la edición y logística (0.45.0)

- `ui/RoomTaskList.tsx`: lista agrupada por habitación a partir de `views`; ajuste local `ui.roomsView` = `list`. `taskHow` (TaskRow) da el «cada cuánto» sin la habitación.
- `ui/ShareEditor.tsx` en `tarea/editar` (estado del formulario; `shareChanges` decide si llamar a `setTaskMode` y `setAssignee` al guardar). `ShareCard` en la ficha queda solo con «La hicimos juntos».
- `domain/rebalance.ts`: `RebalanceTask` lleva `roomId` y `afterTaskId`; se apunta lo que cada persona tiene cada día (fijo o ya repartido) y, entre los empatados, gana la mayor afinidad (cadena 2, habitación 1). `RebalanceChange.with` explica el motivo (`changeWhy`).

### Eliminar tarea de Hoy (HU4.14, 0.44.0)

- Tabla sincronizada `task_skips` (id, hogar, tarea, persona, día, cuándo tocaba, motivo `no_time|not_needed|other`, nota). Migración 16 en la app y `20261225000000_eliminadas.sql` en el servidor.
- `db/skips.ts`: `skipTask` guarda el registro y quita aplazamiento y día fijado; `undoSkip` lo deshace. `buildTaskViews` recibe `skips` (`lastSkipQuery`, el último día por tarea) y usa como ancla de «cuándo toca» el máximo entre lo último hecho y lo último eliminado; lo último hecho que se muestra sigue siendo el real.
- `domain/skips.ts` (`skipStats`) resume el periodo para Estadísticas (`ui/SkipStats.tsx`); la hoja es `ui/SkipSheet.tsx`.

### Tutorial por pantallas (HU14.4, 0.43.0)

- Cada `TourStep` tiene `route` (la pestaña) y `target` (`hoy.row`, `hoy.add`, `hoy.fab`, `habitaciones.room`, `calendario.week`, `rutinas.new`, `hogar.people`). `tourSteps` recibe el título de la primera fila para hablar de ella.
- `src/ui/tourTargets.ts`: registro de anclas (`useTourAnchor(id, reveal?)` devuelve un `ref` de callback; `reveal` sube la lista de Hoy) y `measureAnchor`, que espera la transición y a que la pantalla marque el elemento (hasta ~2 s) antes de medir con `measureInWindow`. Guarda también el tutorial en curso (`startTour`, `updateTour`, `endTour`, `useTourRun`).
- `TourHost` (en el `_layout` de las pestañas) enseña `Tour` y, en cada paso, navega a su `route` y mide su ancla (`prepare`). Mientras tanto `Tour` solo oscurece, para que el bocadillo no salte. Al acabar vuelve a Hoy, que guarda `tour.hoy = done` y quita `?tour`. `bubblePlace` pone el bocadillo en el lado con más sitio (o abajo, encima, si no cabe en ninguno).
- Hoy arranca el tutorial (con `?tour=…`) y actualiza los pasos si cambian (llegan las tareas). `padRect` sigue igual; `tabRect` ya no hace falta.

### Tutorial y primer uso (HU14.4–14.5, 0.30.0)

- `domain/tour.ts`: `tourSteps` arma los pasos según haya fila a la vista, esté solo en el hogar o se haya unido; `padRect` y `tabRect` calculan el hueco (la barra de pestañas se sitúa al final de la pantalla de Hoy, 56 dp de alto, 5 pestañas iguales).
- `ui/Tour.tsx`: un `Modal` transparente con cuatro rectángulos oscuros alrededor del hueco y el bocadillo al otro lado. Recuerda el paso por su clave, así que no se pierde si llegan las tareas a mitad. Quien lo usa le pasa `measure`: Hoy mide con `measureInWindow` la primera fila (envuelta en una `View` con `ref`), el botón + y su propia vista.
- Se abre con `?tour=nuevo|unido` (tras `bienvenida` y `unirse`) o `?tour=otra` (Hogar › Tú); al cerrarlo se guarda `tour.hoy = done` en `local_settings` y se quita el parámetro.
- `ui/TipCard.tsx` y `ui/useTip.ts` (lectura síncrona de `tip.<id>` para que no parpadee). El del widget usa `getWidgetInfo` y `requestPinWidget` de `react-native-android-widget`.
- `perfil` y `sugerencias` con `inicial=1` vuelven atrás si pueden (ahora se abren desde Hoy).

### Pasos de una tarea (HU4.6, 0.28.0)

- Tabla sincronizada `task_steps` (tarea, título, `position`, `checked_at`). `checked_at` es la marca de la vez en curso: `completeTask` llama a `clearSteps`; `undoCompletion` no la restaura. `deleteTask` borra (lógicamente) los pasos.
- `domain/steps.ts`: `cleanSteps` (recorta y quita vacíos, máximo 20), `planSteps` (qué insertar, actualizar y borrar: los pasos que siguen conservan id y marca) y `stepProgress`. `db/steps.ts` los guarda; `useTaskSteps` y `useStepProgress` (`db/hooks.ts`) los leen en vivo.
- UI: `StepsEditor` en `TaskForm` y `StepsChecklist` en el detalle y el temporizador; `TaskRow` recibe el progreso (`steps`).
- Las versiones anteriores ignoran la tabla, así que no hace falta subir `min_app`.

### Resumen del mes (HU6.10, 0.27.0)

- `domain/monthly.ts`: `monthRange`, `monthlySummary` (sobre el historial, como el resumen semanal: las conjuntas cuentan enteras para cada persona), `monthlyMoney` (total, costes que faltan, saldos y pagos con `monthBalances`/`settleUp`) y `monthlyShareText`, el texto que se comparte con `Share.share`. Pantalla `app/resumen-mes.tsx` (`?mes=YYYY-MM`).
- Solo lee datos que ya existen: no hay tablas ni migraciones nuevas.

### Peticiones (HU6.5)

- **Pedir** (`db/requests.ts`): solo una tarea propia y no conjunta, con una petición abierta como mucho. Va a la otra persona si hay dos; con más, a quien tenga menos **carga restante** (minutos de lo que tiene asignado y vence en los próximos 7 días; en empate, menos carga en 14 días) (`domain/requests.ts`).
- Mientras espera, la tarea sigue siendo de quien la pidió. **Aceptar** la asigna a quien la recibe, como una reasignación a mano. **Rechazar** o **caducar** (24 h sin respuesta) la deja **pendiente del hogar**: `assigned_member_id` null y `open_to_all`, que el reparto automático respeta; la ve todo el mundo y «Me la quedo» la asigna. Al completarse vuelve a la rotación normal.
- Completar o borrar la tarea cierra la petición abierta (`closed`). Retirarla la cancela.
- **Caducidad perezosa**: no hay servidor que vigile el plazo; cualquier móvil caduca las vencidas al sincronizar y al volver a la app. Las dos escrituras son iguales, así que no importa cuál gane.
- **Peticiones y avisos** (`app/peticiones.tsx`, `domain/inbox.ts`): lo que te piden, lo que has pedido, las respuestas de los últimos 14 días y los pendientes del hogar. La campana de Hoy y la pestaña Hoy cuentan lo que espera respuesta y las respuestas no vistas (`local_settings` guarda cuándo se miró).
- **Notificaciones** (`notifications/RequestsBridge.tsx`, canal «Peticiones»): al llegar una petición o una respuesta con la sincronización. Sin servidor de notificaciones push, llegan cuando la app sincroniza (abierta o al volver a ella), no con el móvil sin usar. Lo que ya estaba al instalar no suena.
- Estadísticas: pedidas por persona y, de lo que le pidieron, aceptadas, rechazadas y caducadas (`requestStats`).
- **Archivar, aplazar y eliminar avisos** (0.78, HU6.5.1; `domain/inboxActions.ts`, `ui/SwipeNotice.tsx`): marcas locales en `local_settings` (`inbox.actions`, JSON por clave de aviso: `r:<petición>:<estado>` o `h:<tarea>:<día>`), así un cambio de estado vuelve a mostrar el aviso. No se sincronizan. `useInbox` filtra lo marcado y suma a la campana lo aplazado que ha vuelto; los avisos del sistema usan la bandeja sin filtrar. Eliminar una petición que te hacen es `declineRequest` y una tuya, `cancelRequest`. Lo de más de 14 días se poda al guardar.
- **Grupo del hogar** (0.79, HU6.5.2; `domain/groupChat.ts`, `ui/GroupChat.tsx`): sin chat propio. `household_settings.group_link` guarda el enlace de invitación del grupo de WhatsApp, Telegram o Signal y se sincroniza como el resto de ajustes del hogar; el servidor solo acepta esos tres dominios por https (restricción `household_settings_group_link`, migración `20270108000000_grupo.sql`). «Enviar al grupo…» usa `Share.share`; no hay mensajes en el servidor.
- **Encadenadas sin hacer la anterior** (0.80; `domain/chainWarning.ts`, `ui/ChainSheet.tsx`): `waitsFor`/`blocks`/`chainTag` usan `waiting` de la vista; `useChainGuard` envuelve el marcado en Hoy, habitación y detalle. «Hecha» desde un aviso usa `isChainWaiting` con las últimas fechas y, si espera, abre Hoy con `?encadenada=<id>` para preguntar.
- **Calendario del móvil** (0.81; `domain/calendarSync.ts`, `calendar/device.ts`, `calendar/CalendarBridge.tsx`, `ui/CalendarSettings.tsx`): `planCalendarEvents` toma las fechas de `forecastTasks` (14 días) y deja las mías y conjuntas; `diffEvents` compara con lo guardado en `local_settings` (`calendario.eventos`: clave tarea:fecha → id del evento y huella) para crear, actualizar o borrar solo lo necesario con `expo-calendar/legacy`. Calendario propio local «Hogarín» (`calendario.id`). Todo es local del móvil: ni servidor ni sincronización.
- **Puesta al día en segundo plano** (0.82; `background/task.ts`, `background/refresh.ts`, `background/snapshot.ts`): `expo-background-task` (WorkManager) ejecuta `hogarin-poner-al-dia` cada ≥ 6 h. `loadPlanInputs` lee de SQLite sin React lo mismo que los hooks; `buildReminderPlan` (`notifications/reminderPlan.ts`) y `desiredCalendarEvents` (`calendar/plan.ts`) son las mismas funciones que usan `NotificationBridge` y `CalendarBridge`, así que la app abierta y la tarea programan lo mismo. Espera la sincronización como mucho 20 s. Se registra al cargar el bundle (`index.ts`) si no lo estaba.

### Tareas puntuales (0.10.0)

- `tasks.one_off`: se hacen una vez. Con fecha, la fecha es `pinned_date` (planificar o editar la cambia) y después queda vencida; sin fecha tocan cada día (nunca vencidas) hasta hacerlas, y aplazarlas las deja para ese día.
- Al hacerlas siguen en «Hechas» ese día (para poder deshacer) y desde el día siguiente desaparecen de Hoy, Habitaciones, el calendario previsto y los avisos. No se borran: quedan en el historial y las estadísticas. Deshacer las devuelve.
- Entran en el reparto, las peticiones y los avisos como cualquier otra; no cuentan para el estado de la habitación ni para las sugerencias de frecuencia. Guardan `frequency_days = 1` para que las versiones anteriores no fallen, y el servidor pide la 0.10.0 (`min_app`).

### Tareas encadenadas (HU4.4, 0.23.0)

- `tasks.after_task_id` y `tasks.after_days`: la tarea toca `after_days` días después de que se haga la anterior. No hay ocurrencias guardadas: `buildTaskViews` lo calcula con `chainedDue` (`domain/schedule.ts`) a partir de la última vez de las dos tareas. Si la anterior se hizo después que la encadenada, toca `última de la anterior + N`; si no, **espera** (`waiting`): estado «próxima», urgencia 0 y fecha prevista `próxima de la anterior + N` (como pronto, mañana). Las cadenas se resuelven en orden (A → B → C) y un ciclo se corta.
- Las que esperan no salen en Hoy, el widget ni los avisos (`NotificationBridge` las filtra). Aplazar y planificar funcionan; planificarla la saca de la espera. Deshacer la anterior la devuelve a la espera sin guardar nada más.
- `frequency_days` copia la de la anterior (para la previsión del calendario y las versiones anteriores). `domain/chains.ts` evita ciclos (`canChain`) y da las opciones del formulario; borrar la anterior suelta las encadenadas. El servidor pide la 0.23.0 (`min_app`), porque una versión anterior no sabría que la tarea espera.

### Lista de la compra: Bring! (0.11.0)

- Bring! no tiene API pública, así que Hogarín no lee ni escribe su lista: solo la abre (`lib/bring.ts`, con `openApplication` de `expo-intent-launcher` y el paquete `ch.publisheria.bring`). Si no está instalada, abre su ficha en Google Play.
- Android 11+ solo deja abrir otra app declarada en `<queries>`: lo añade el plugin `plugins/withBringQuery.js`.
- Carrito en la cabecera de Hoy, en las filas de las tareas de compra (título con «compra», «comprar», «súper»…; junto al temporizador y aplazar) y en su detalle. Ajustes › Lista de la compra lo oculta en este móvil.

### Resumen semanal (0.9.0)

- `domain/weekly.ts` resume una semana (lunes a domingo): tareas y minutos hechos, comparación con la anterior, reparto por persona (las conjuntas cuentan enteras para cada una) y «Juntos», la habitación con más tiempo y la previsión de la semana siguiente con `forecastTasks` (por persona, juntos y por turnos).
- Pantalla `app/resumen.tsx` (Hogar › Resumen semanal), con flechas para ver semanas anteriores.
- Aviso el domingo a las 19:00 (se puede quitar en Ajustes › Avisos; no suena en vacaciones del hogar). Va en el mismo plan que los demás avisos, así que su texto se escribe con lo apuntado cuando la app lo programa (al abrirla o al cambiar algo); lo hecho después en el otro móvil se ve al tocarlo, que abre la pantalla con los datos al día. Nunca se programa una fecha ya pasada.

## 7. Avisos (Android)

### Avisos al momento (push, 0.19.0)

- **Opcional**: sin Firebase todo funciona igual; los cambios llegan al sincronizar (al abrir la app, con Realtime si está abierta, o cada cierto tiempo).
- **Token**: si el APK se compiló con `google-services.json` (variable `GOOGLE_SERVICES_JSON` en la CI; `app.config.js` lo activa), tras cada sincronización `sync/push.ts` registra el token FCM del móvil con `set_push_token(hogar, token)` (tabla `push_tokens`, sin acceso desde la app; un token por usuario).
- **Avisar**: tras subir cambios, la app llama a la Edge Function `avisar` (`supabase/functions/avisar`) con su sesión. La función comprueba quién llama, pide con la clave de servicio `push_targets(hogar, usuario)` (los tokens de las demás personas que siguen en el hogar) y manda a cada uno un mensaje FCM **solo de datos** (`{hogarin: 'sync'}`, prioridad alta, agrupados). Borra los tokens que Firebase da por muertos. Firma el JWT de la cuenta de servicio con Web Crypto (`fcm.ts`, con pruebas sin red en la CI).
- **Recibir**: el aviso no lleva texto ni datos del hogar. `notifications/backgroundTask.ts` (la misma tarea en segundo plano de las acciones) sincroniza, enseña las notificaciones de peticiones (`requestNotices.ts`, compartido con `RequestsBridge`, con la lista de avisados para no repetir) y redibuja el widget.
- Si la función no está desplegada o falla, la app lo apunta en el registro y no insiste hasta el siguiente arranque; la sincronización nunca falla por ello.

- **Ventana deslizante**: se programan los avisos de los **próximos 7 días** (máx. 60), suponiendo que nada se completa, y se recalculan cada vez que cambian tareas, avisos o rutinas, al abrir la app y al cambiar de día (`src/domain/reminders.ts`, `src/notifications/`). Con 7 días no hace falta tarea en segundo plano mientras se abra la app al menos una vez por semana; tras la sincronización (fase 3) se añadirá `expo-background-task` para recalcular cuando el otro miembro cambie algo.
- **Hora de cada aviso**: la propia de la tarea para esa persona; si no tiene, la hora por defecto de la persona (Ajustes › Avisos); si tampoco, no avisa. Las vencidas repiten un aviso al día.
- Las tareas dentro de una rutina usan el aviso de la rutina; se respetan las horas de sueño y fuera de casa salvo hora fijada a mano.
- Acciones en la notificación: «Hecha», «Aplazar a mañana», «Temporizador» (rutinas: «Empezar rutina»). Las acciones abren la app y se aplican al llegar, porque con la app cerrada del todo Android no entrega la respuesta a JavaScript.
- Permisos: notificaciones (Android 13+) y alarmas exactas (`SCHEDULE_EXACT_ALARM`, se concede desde Hogar; sin él los avisos pueden llegar unos minutos tarde). Algunos fabricantes (Xiaomi, Huawei, Samsung) cierran apps en segundo plano: la app guiará para quitarla de la optimización de batería.

### Corregir días pasados y errores

- Tocar un registro en el calendario permite cambiar quién lo hizo y los minutos, o borrarlo; «+ Apuntar algo que se hizo» registra una tarea en ese día (hasta hoy) (`db/history.ts`).
- Solo el registro más reciente de una tarea manda sobre su estado: borrarlo es como «Deshacer» (vuelven el aplazamiento, la fecha fijada y el responsable) y apuntar uno más reciente que el último hace que la tarea siga desde ese día. Tocar registros antiguos cambia el historial y las estadísticas, pero no lo que pasó después.
- Como `completion_members` solo se añade en el servidor, cambiar quién lo hizo sustituye el registro por uno nuevo (el viejo queda borrado).
- Los errores de sincronización, invitación, recuperación y copia se traducen en `sync/errors.ts` (qué ha pasado, qué hacer y el detalle técnico) y se muestran con `ui/ErrorCard.tsx`.

### Widget «Hoy»

- Hecho con `react-native-android-widget` (plugin de Expo; el widget se dibuja desde JavaScript con sus componentes `FlexWidget`, `TextWidget` y `ListWidget`).
- Muestra lo mismo que la pantalla Hoy sin lo de la otra persona (`db/widgetData.ts`); en vacaciones solo lo indica.
- Solo lista lo vencido y lo pendiente (0.28.1); lo hecho hoy solo se cuenta en «Todo al día». `ACTION_UNDO` se sigue atendiendo por si queda dibujado un widget de una versión anterior.
- Cada fila lleva un punto de estado (colores `statusOverdue` y `statusPending` del tema) y botones con iconos SVG (`widget/icons.ts`; el widget no puede usar la fuente de iconos). Temporizador, aplazar y Bring! abren la app con un enlace `hogarin://widget?action=…&task=…` (`app/widget.tsx`), que vuelve a Hoy y hace lo mismo que el botón de la fila: aplazar abre la misma hoja (`/?postpone=<id>`) y Bring! se abre desde la app porque Android no deja a una tarea en segundo plano abrir otra app.
- «Hecha» lo atiende una tarea en segundo plano (`widget/taskHandler.tsx`, registrada en `index.ts`) sin abrir la app: completa la tarea si no se hizo ya hoy, redibuja, quita el aviso de hoy de esa tarea e intenta sincronizar (máx. 10 s; si no, al abrir la app).
- Se redibuja cuando cambian las tareas en la app, al salir de ella y cada 30 min (cambio de día).

## 8. Temporizador

- Se guarda la **hora de inicio** (y las pausas) en SQLite, no un contador: el tiempo es correcto aunque Android cierre la app.
- Mientras corre o está en pausa se muestra una **notificación fija** que abre el temporizador (desde Android 14 se puede deslizar; el temporizador sigue contando igual). **Decisión de la fase 2:** no se usa un servicio en primer plano (`notifee`): como el tiempo se calcula desde los instantes guardados, no hace falta mantener la app viva, y se evita un permiso y una librería más. La contrapartida es que la notificación no muestra un cronómetro que avanza, sino la hora de inicio.
- **Botones en la notificación**: Pausar / Reanudar, Detener (descarta el tiempo) y Hecha (guarda los minutos medidos y marca la tarea; en una rutina pasa a la siguiente). Funcionan sin abrir la app, también con la app cerrada: los atiende una tarea en segundo plano de `expo-task-manager` registrada con `Notifications.registerTaskAsync` en `index.ts`, antes de arrancar la app. La notificación lleva una huella del estado del temporizador y un botón solo se aplica si el estado no ha cambiado, para que una pulsación repetida, o entregada a la vez a la tarea y a la app, no se aplique dos veces (`src/db/timerCommands.ts`).
- Al terminar desde la app se confirman o corrigen los minutos; también se pueden escribir a mano al completar. La duración estimada de la tarea se recalcula con la mediana de las 5 últimas mediciones válidas (`src/domain/timer.ts`).
- **Modo rutina**: recorre las tareas pendientes en orden; cada «Hecha · siguiente» guarda el tiempo y arranca el temporizador de la siguiente. Si se cierra la app, retoma en la tarea que se estaba cronometrando.

## 8 bis. Tema claro y oscuro

- Las dos paletas están en `src/ui/theme.ts` con los mismos nombres; un test comprueba que no falta ninguno y que los textos tienen contraste ≥ 4,5:1 sobre el fondo y las tarjetas.
- La paleta se elige **al cargar el JS**, porque los estilos (`StyleSheet.create`) se crean una sola vez por módulo. La preferencia (`auto` · `light` · `dark`) se guarda en el `localStorage` síncrono de `expo-sqlite` (instalado al principio de `index.ts`, también para la tarea del widget), no en SQLite, para poder leerla antes del primer render.
- `ThemeBridge` escucha los cambios de tema del sistema y la vuelta a primer plano; si el tema resultante cambia, recarga el JS con `Updates.reloadAsync()` de `expo-updates` (con las actualizaciones por OTA desactivadas: solo se usa para recargar). Fuera del APK (Expo Go) la recarga no está disponible y el cambio se ve al reabrir.
- `Appearance.setColorScheme` fija el tema nativo (diálogos, selector de fecha) y `expo-system-ui` el fondo de la ventana; la pantalla de arranque tiene versión oscura (`splash-icon-dark.png`, generada en `design/icono`).

## 9. Copia de seguridad

- Opcional y desactivada por defecto (Ajustes › Copia de seguridad). El archivo es un JSON con todas las tablas sincronizadas, cifrado con **AES-256-GCM** (`@noble/ciphers`) y una clave derivada del código de recuperación con **scrypt** (N = 2¹⁴, r = 8, p = 1, sal aleatoria). Sin el código no se puede leer, y un código equivocado se detecta (falla la autenticación de GCM).
- **Manual**: «Hacer una copia y guardarla…» abre el menú de compartir de Android (Drive, Archivos, correo…).
- **Diaria**: se elige una carpeta con el selector del sistema (Storage Access Framework; Android recuerda el permiso) y la app sobrescribe allí `hogarin-copia.json` al abrirse si la última copia tiene más de 24 h. Si Drive no aparece en el selector, se usa la copia manual.
- **Restaurar** (Bienvenida › Recuperar mi hogar, o desde la pantalla de copia): se elige el archivo, se descifra con el código y sustituye los datos del móvil. En un hogar compartido es mejor recuperar desde el servidor con el código, porque la copia puede estar desfasada.

## 9 bis. Registro, modo de prueba y trofeos

- **Registro** (`lib/log.ts`): tabla local `app_log` (migración local 8, no se sincroniza). `installLog.ts` se importa al principio de `index.ts`, así que también registra en las tareas en segundo plano. Envuelve `console.warn` / `console.error` y el manejador global de errores (`ErrorUtils`), y hay `log.info/warn/error` en sincronización, avisos, widget, versión y trofeos. Guarda las últimas 1000 entradas; si escribir falla, no hace nada (nunca rompe la app). En los tests no hay base de datos y no escribe.
- **Admin** (`db/admin.ts`): la persona con `created_at` más antiguo del hogar (`ownerMemberId`), siempre, más las que elija en `household_settings.admin_member_ids` (JSON; migración local 9 y `20261215000000_admins.sql`). Un trigger del servidor (`household_settings_admins`) conserva la lista anterior si la sube otra persona, así que nadie se hace admin a sí mismo.
- **Modo de prueba** (`app/pruebas.tsx`, `lib/testMode.ts`): solo escribe ajustes locales (`local_settings`) y avisos locales; nunca tablas sincronizadas.
- **Retos** (`domain/challenges.ts`, `db/challengesData.ts`): se calculan con los registros desde el lunes o el día 1 (lo que sea antes) y con los mismos «días al día» que los logros.
- **Trofeos**: `AchievementWatcher` (en el layout) compara logros y retos conseguidos con los vistos (`logros.vistos`, `retos.vistos`; estos últimos se podan al cambiar de periodo) y manda los nuevos a una cola (`ui/trophies.ts`) que enseña `TrophyToast`, encima de toda la navegación.

## 10. Estructura del proyecto

```
home-task-planner/app/
├── app/                 # pantallas (Expo Router)
│   └── (tabs)/          # hoy, calendario, rutinas, habitaciones, hogar
├── src/
│   ├── domain/          # reglas puras: urgencia, rotación, carga, previsión
│   ├── db/              # esquema Drizzle, migraciones, repositorios
│   ├── sync/            # outbox, push, pull, realtime, recuperación
│   ├── backup/          # copia cifrada: compartir, carpeta diaria, restaurar
│   ├── notifications/   # avisos programados, notificación del temporizador y acciones
│   └── ui/              # componentes y tema (colores del mock)
├── supabase/
│   ├── migrations/      # SQL: tablas, RLS, funciones RPC
│   └── tests/
└── __tests__/
```

## 11. Plan por fases

| Fase                    | Contenido                                                                                  | Resultado                           |
| ----------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------- |
| **0 · Base**            | Proyecto Expo, TypeScript, lint, tests, CI, primer APK                                     | App vacía instalada en tu móvil     |
| **1 · Uso en un móvil** | SQLite, habitaciones con plantillas, tareas, Hoy, urgencia, completar y aplazar            | Usable por una persona sin conexión |
| **2 · Hábitos**         | Avisos por tarea y persona, rutinas, temporizador                                          | Avisos y cronómetro reales          |
| **3 · Pareja**          | Supabase, usuario anónimo, sync, invitación QR, rotación por carga, tareas conjuntas       | Dos móviles compartiendo hogar      |
| **4 · Visión**          | Calendario (semana y mes, planificación), estadísticas y «Ambos»                           | Historial y planificación           |
| **5 · Personalización** | Formulario inicial y sugerencias, ausencias y vacaciones, recuperación, copia de seguridad | MVP completo                        |

Cada fase termina con un APK que se descarga de la release «hogarin-latest» y se prueba en el móvil.

## 12. Qué hace falta para empezar

- Un **móvil Android** con «Instalar apps desconocidas» permitido para el navegador o gestor de archivos.
- Nada más para las fases 0–2: el APK lo genera GitHub Actions. Una **cuenta de Expo** (gratis) solo si más adelante se usa EAS Update.
- Un **proyecto de Supabase** (gratis), a partir de la fase 3: los pasos están en el README de la app. En el plan gratuito, un proyecto sin actividad durante varios días se pausa; con uso diario no ocurre.
- Opcional: un ordenador con Node.js para ver cambios al instante con un _development build_. Sin ordenador, cada cambio llega como APK nuevo.
