# Documento técnico — Hogarín

_Versión del producto: 0.115.1 · enero de 2027._

Componentes, modelo de datos, interfaces del servidor y **diagramas de secuencia** de los
flujos principales. La visión general y las decisiones están en el
[documento de arquitectura](01-arquitectura.md).

## 1. Estructura del código

```
home-task-planner/
├── app/                        # App Android (Expo)
│   ├── index.ts                # arranque: registro, tareas en segundo plano, widget
│   ├── app.json · app.config.js · plugins/   # configuración nativa (backup, accesos directos…)
│   ├── modules/hogarin-android/              # módulo nativo propio: colores del móvil y ficha de Ajustes rápidos
│   ├── novedades.json · privacidad.json      # textos compartidos con la página de descarga
│   └── src/
│       ├── app/                # 48 pantallas (Expo Router); (tabs)/ = Hoy, Calendario, Rutinas, Casa, Hogar
│       ├── domain/             # 63 módulos de reglas puras (sin React ni BD)
│       ├── db/                 # esquema Drizzle, migraciones locales, repositorios, consultas, hooks
│       ├── sync/               # motor de sincronización, cliente Supabase, invitaciones, push
│       ├── notifications/      # avisos programados, temporizador, acciones, tarea en segundo plano
│       ├── widget/             # widgets Hoy, Racha y Tiempo de hoy
│       ├── backup/             # copia cifrada (manual y diaria)
│       ├── lib/                # registro, análisis de uso, versión, privacidad, utilidades
│       └── ui/                 # componentes, tema, mascota, tutorial, hojas
├── supabase/
│   ├── migrations/             # 58 migraciones SQL (tablas, RLS, RPC)
│   ├── functions/avisar        # Edge Function: push FCM solo de datos
│   ├── functions/sugerencia    # Edge Function: correo de sugerencias (Resend)
│   ├── tests/                  # pruebas SQL y de aplicación de migraciones
│   ├── aplicar.sh              # aplica las migraciones pendientes
│   ├── ensayo.sh               # las ensaya antes con una copia de los datos (0.90.5)
│   ├── vigilar.sh              # comprobaciones diarias de solo lectura (0.90.5, 0.105)
│   └── copia.sh                # copia cifrada y restauración
├── descarga/                   # página de descarga (plantilla y generador)
├── scripts/                    # búsqueda de secretos, auditoría, licencias
└── docs/                       # documentación (esta carpeta: producto/)
```

## 2. Componentes de la app

### 2.1 Capas

```mermaid
flowchart TB
  subgraph Presentación
    screens[Pantallas src/app]
    ui[Componentes src/ui]
    bridges[Bridges en el layout<br/>Sync · Notification · Requests · Backup · Widget · Theme · Update · Usage · Costume]
  end
  subgraph Aplicación
    hooks[db/hooks · lib/use*]
    repo[db/repo y repositorios]
    sync[sync/manager · engine]
    notif[notifications/*]
    usage[lib/usage · lib/log]
  end
  subgraph Dominio
    domain[src/domain<br/>funciones puras]
  end
  subgraph Infraestructura
    sqlite[(SQLite · Drizzle)]
    supa[sync/supabase.ts]
    native[Expo: notificaciones, secure-store, file-system, widget]
  end
  screens --> ui
  screens --> hooks --> sqlite
  screens --> repo --> sqlite
  repo --> domain
  hooks --> domain
  bridges --> sync & notif & usage
  sync --> supa
  sync --> sqlite
  notif --> native
  usage --> sqlite
```

Reglas de dependencia: el **dominio no importa nada** de la app; los repositorios usan el
dominio; las pantallas nunca llaman a la red directamente salvo por `sync/*`.

### 2.2 Catálogo de componentes

| Componente                     | Ruta                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Responsabilidad                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout raíz                    | `app/_layout.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Tema de navegación, pila de pantallas y los _bridges_ (procesos sin interfaz).                                                                                                                                                                                                                                                                  |
| Pestañas                       | `app/(tabs)/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Hoy, Calendario, Rutinas, Casa (habitaciones), Hogar.                                                                                                                                                                                                                                                                                           |
| Esquema y migraciones locales  | `db/schema.ts`, `db/migrations.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 22 tablas Drizzle; 17 migraciones locales; triggers que llenan la `outbox`.                                                                                                                                                                                                                                                                     |
| Repositorio principal          | `db/repo.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Crear hogar, tareas, completar, aplazar, deshacer, reasignar; apunta eventos de uso clave.                                                                                                                                                                                                                                                      |
| Consultas y vistas             | `db/queries.ts`, `db/views.ts`, `db/hooks.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Consultas reactivas (`useLiveQuery`) y vistas de tarea para Hoy, habitaciones y widget.                                                                                                                                                                                                                                                         |
| Planificación y reparto        | `db/planning.ts`, `db/rebalance.ts`, `db/plan.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Fijar fechas, reparto de la semana, recalcular reparto.                                                                                                                                                                                                                                                                                         |
| Motor de sincronización        | `sync/engine.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `collectOutbox`, `applyRemote`, `syncOnce` (subir y bajar por lotes), estado.                                                                                                                                                                                                                                                                   |
| Gestor de sincronización       | `sync/manager.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Orquesta: usuario anónimo, esquema, registro del hogar, sync, peticiones, push, avisos de incidente, sugerencias y análisis.                                                                                                                                                                                                                    |
| Cliente Supabase               | `sync/supabase.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | RPC, Realtime (`sync_events`), Edge Functions, sesión.                                                                                                                                                                                                                                                                                          |
| Comprobación de esquema        | `sync/serverSchema.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `REQUIRED_MIGRATIONS`, versión mínima de la app.                                                                                                                                                                                                                                                                                                |
| Avisos programados             | `notifications/schedule.ts`, `domain/reminders.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Ventana de 7 días (máx. 60 avisos), rutinas, vencidas, horas de sueño.                                                                                                                                                                                                                                                                          |
| Tarea en segundo plano         | `notifications/backgroundTask.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Botones de notificación, push de datos, temporizador con la app cerrada.                                                                                                                                                                                                                                                                        |
| Temporizador                   | `db/timerStore.ts`, `db/timerCommands.ts`, `notifications/timerNotification.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Inicio y pausas guardados; huella para no aplicar dos veces un botón.                                                                                                                                                                                                                                                                           |
| Widgets                        | `widget/*`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Hoy, Racha, Tiempo de hoy; `taskHandler` marca «Hecha» sin abrir la app.                                                                                                                                                                                                                                                                        |
| Copia de seguridad             | `backup/service.ts`, `domain/backupCrypto.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | AES-256-GCM + scrypt; manual y diaria en carpeta elegida.                                                                                                                                                                                                                                                                                       |
| Registro                       | `lib/log.ts`, `lib/installLog.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `app_log` local (1000 entradas, datos tapados); avisa al análisis de los errores.                                                                                                                                                                                                                                                               |
| Análisis de uso                | `lib/usage.ts`, `domain/usage.ts`, `lib/UsageBridge.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Consentimiento, cola, sesiones, pantallas, envío por lotes.                                                                                                                                                                                                                                                                                     |
| Privacidad                     | `lib/privacy.ts`, `app/privacidad.tsx`, `app/exportar.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Exportar, borrar mis datos, borrar el hogar, aviso de incidente.                                                                                                                                                                                                                                                                                |
| Versión                        | `lib/appUpdate.ts`, `lib/UpdateBridge.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Consulta `version.json` (cada 6 h como mucho) y novedades.                                                                                                                                                                                                                                                                                      |
| Tema                           | `ui/theme.ts`, `ui/ThemeBridge.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Paletas claro, oscuro y negro puro; letra grande; recarga al cambiar.                                                                                                                                                                                                                                                                           |
| Pantallas anchas               | `ui/layout.ts`, `ui/TwoPane.tsx`, `ui/PaneDetail.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Clases de ancho (600 y 840 dp), columna centrada y lista con detalle; `TaskDetail` y `RoomDetail` sirven de pantalla y de panel.                                                                                                                                                                                                                |
| Licencias de terceros          | `app/licencias.tsx`, `domain/licenses.ts`, `legal/licencias.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | La CI genera el inventario al compilar (`scripts/licencias.mjs`); en el repositorio va vacío.                                                                                                                                                                                                                                                   |
| Tutorial y mascota             | `ui/Tour*.tsx`, `domain/tour.ts`, `ui/Mascot.tsx`, disfraces e icono de fiesta en `domain/mascot.ts` (`COSTUME_LAYERS`, `COSTUME_ICON_BACKGROUND`)                                                                                                                                                                                                                                                                                                                                                                                                 | Tutorial por pantallas; Hogarín con expresiones y disfraces.                                                                                                                                                                                                                                                                                    |
| Mi orden (0.92)                | `app/ordenar.tsx`, `domain/manualOrder.ts`, `db/todaySort.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Orden `manual`: lista de ids en `local_settings` (`hoy.orden`); arrastre con `PanResponder` y acciones de accesibilidad.                                                                                                                                                                                                                        |
| Recuperar lo eliminado (0.92)  | `db/trash.ts`, `app/eliminadas.tsx`, `ui/undoToast.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Borrado lógico con `deleted_by`; se recupera quitando `deleted_at` (el servidor ya lo admite). Purga a los 90 días, sin cambios.                                                                                                                                                                                                                |
| Cambiar varias (0.92)          | `db/bulk.ts`, `ui/BulkBar.tsx`, `app/varias.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Usa las mismas funciones de `repo.ts` tarea a tarea; cuenta las que no admiten el cambio.                                                                                                                                                                                                                                                       |
| Gracias (0.92)                 | `domain/thanks.ts`, `db/thanks.ts`, `notifications/thanksNotices.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `completions.thanks`: lista JSON de ids (máx. 6, comprobada en el servidor). Aviso local al sincronizar; `avisos.gracias` lo apaga.                                                                                                                                                                                                             |
| Duración a mano (0.93)         | `db/repo.ts` (`setTaskMinutes`), `ui/TaskDetail.tsx`, `ui/MinutesSheet.tsx`, `ui/TaskForm.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `tasks.est_manual_at`: mientras no haya un registro cronometrado creado después, `refreshEstimate` no toca `est_minutes`.                                                                                                                                                                                                                       |
| Temporada y pausa (0.94)       | `domain/season.ts`, `db/views.ts`, `domain/forecast.ts`, `ui/TaskForm.tsx`, `ui/TaskDetail.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `tasks.season` (meses `4,5,6`) y `tasks.paused_at`. Fuera de temporada o en pausa la vista sale como `waiting` (fuera de Hoy y del reparto) con `offSeason`/`paused`; el pronóstico salta a la temporada.                                                                                                                                       |
| Tope diario (0.94)             | `domain/dayCap.ts`, `db/dayCapData.ts`, `app/aligerar.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Ajuste local `hoy.tope`. `planOverflow` mueve lo que menos urge al día más ligero dentro de `min(6, frecuencia − 1)`; se aplica con `postponeTask` al confirmar.                                                                                                                                                                                |
| Accesos del icono (0.94)       | `plugins/withShortcuts.js`, `app/temporizador.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Añade `hogarin://temporizador`; sin temporizador, la pantalla deja elegir tarea. Aviso de peticiones apagable (`avisos.peticiones`).                                                                                                                                                                                                            |
| Importar tareas (0.95)         | `domain/importTasks.ts`, `db/importTasks.ts`, `app/importar.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Lista pegada (reusa `parseQuickTask` por línea) o CSV (`;` o `,`, con comillas; busca la cabecera Tarea/Habitación/Cada). Máx. 200. Habitaciones nuevas sin plantilla; `undoImport` borra tareas y habitaciones creadas.                                                                                                                        |
| Bajar el ritmo (0.95)          | `domain/rhythm.ts`, `db/rhythm.ts`, `app/ritmo.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | × 4/3 o × 2 (mín. +1 día, máx. 365) con `updateTask`; «Deshacer» restaura la frecuencia anterior.                                                                                                                                                                                                                                               |
| Imprimir la semana (0.95)      | `domain/printWeek.ts`, `lib/printWeek.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | HTML A4 apaisado con `forecastTasks` desde hoy; `expo-print` (MIT) abre la ventana de imprimir de Android.                                                                                                                                                                                                                                      |
| Silenciar una tarea (0.95)     | `domain/mutedTasks.ts`, `notifications/reminderPlan.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Ajuste local `avisos.silenciadas` (lista JSON de ids); `buildReminderPlan` las salta, con la app abierta y en segundo plano.                                                                                                                                                                                                                    |
| Ausencias por horas (0.96)     | `domain/absences.ts` (`awaySpan`, `isAwayFor`, `taskWindow`, `afterAway`, `awayMinutesOn`), migración 29, `20270210000000_ausencias_horas.sql`                                                                                                                                                                                                                                                                                                                                                                                                     | `absences.start_time`/`end_time` (minutos). `covers` = día entero; el reparto, la previsión y el plan usan `isAwayFor` con la ventana de la tarea (hora fijada o momento del día); los avisos se retrasan con `afterAway`; `capForDay` baja el tope.                                                                                            |
| Hogar solo con personas (0.96) | `app/(tabs)/hogar.tsx`, `app/tu.tsx`, `app/progreso.tsx`, menú ⋯ en `app/(tabs)/habitaciones.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Sin cambios de datos; rutas nuevas `/tu` y `/progreso`.                                                                                                                                                                                                                                                                                         |
| Limpieza a fondo (0.97)        | `domain/deepClean.ts` (`DEEP_CATALOG`, `planDeep`, `parseDeep`), `db/deepClean.ts`, migración 30, `20270217000000_a_fondo.sql`                                                                                                                                                                                                                                                                                                                                                                                                                     | `household_settings.deep_clean` (JSON con el plan y cuántos acabados; máx. 4000). Tareas puntuales normales; `settleDeep` al abrir Hoy arrastra lo atrasado y cierra el plan; familia de logros `afondo`.                                                                                                                                       |
| Días llenos (0.97)             | `domain/busyDays.ts` (`dayLoads`, `isFull`), `calendar/busyDays.ts` (`useBusyDays`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Lee con `getEventsAsync` los otros calendarios (no el de Hogarín) solo si `calendario.citas` = 1; guarda en memoria cuántas citas y minutos hay por día.                                                                                                                                                                                        |
| Frecuencia real (0.98)         | `domain/realFrequency.ts` (`realInterval`, `realFrequencyChanges`), `db/realFrequency.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Mediana de los 6 últimos huecos (≥ 4 hechas, ≥ 30 %). `applyRealFrequency` cambia las frecuencias, recalcula el reparto (`weekRebalance` + `applyRebalance`) y devuelve la carga antes/después y cómo deshacerlo. «Dejarlas así» en `frecuencia.dejar` (local).                                                                                 |
| Mantenimiento (0.98)           | `domain/appliances.ts` (catálogo, avisos de garantía), `db/appliances.ts`, migración 31, `20270224000000_mantenimiento.sql`                                                                                                                                                                                                                                                                                                                                                                                                                        | Tabla `appliances` sincronizada (sin acceso directo; `guard_row` 200, `clamp_dates`, `same_household_refs`, fechas AAAA-MM-DD, `household_tables`) y `tasks.appliance_id`. Garantías vistas en `garantia.vistas` (local).                                                                                                                       |
| Lo que no se ve (0.99)         | `domain/extraWork.ts`, `db/extraWork.ts`, `app/ya-lo-hice.tsx`, `app/no-se-ve.tsx`, migración 32, `20270303000000_lo_que_no_se_ve.sql`                                                                                                                                                                                                                                                                                                                                                                                                             | Tabla `extra_work` sincronizada (sin acceso directo; `guard_row` 50 000, `clamp_dates`, `same_household_refs` de `member_id`, `done_on` AAAA-MM-DD, 1–600 min, `household_tables`). `loadRecords` la suma a la carga con intensidad 1; resumen semanal y exportación.                                                                           |
| Cómo repartimos (0.99)         | `domain/loadShares.ts` (`shareWeights`, `weighLoads`, `stepShare`), `db/loadShares.ts`, `app/como-repartimos.tsx`, `ui/LoadSharesCard.tsx`                                                                                                                                                                                                                                                                                                                                                                                                         | `household_settings.load_shares` (JSON {persona: %, "_by"}; ≤ 2000). `decisionLoads`, `rebalanceWeek`, `planWeek` y `planImbalance` dividen la carga por el peso. Visto en `reparto.porcentaje.visto` (local) para el aviso de Hoy.                                                                                                             |
| Modo calma (0.99)              | `domain/calm.ts` (`overdueText`, `pastDay`), `ui/calm.ts` (`useCalm`, `loadCalm`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Ajuste local `apariencia.calma`, leído al abrir y guardado en memoria. `TaskRow`, `RoomTaskList`, buscar, Hoy (secciones sin recuento) y el widget (`WidgetItem.calm`).                                                                                                                                                                         |
| Reportar un error (0.100)      | `domain/bugReport.ts` (apartados, pantallas, correo), `lib/screenTrail.ts`, `app/reportar.tsx`, `lib/feedback.ts`, `20270310000000_reportar_error.sql`                                                                                                                                                                                                                                                                                                                                                                                             | Va por el buzón (`feedback`, tipo `fallo`) con `report` jsonb: solo sus apartados (`feedback_report_shape`, ≤ 4000). `send_feedback` de 7 parámetros; la de 6 la llama (apps antiguas). El texto del correo ya va por apartados, así que la Edge Function `sugerencia` no cambia. Rastro de pantallas en memoria (rutas sin ids, 8 como mucho). |
| Quién puede hacerla (0.101)    | `domain/eligible.ts`, `db/sharing.ts` (`setTaskEligible`, `computeAssignee`), `domain/weekPlan.ts`, `ui/ShareEditor.tsx`, `20270317000000_quien_puede.sql` (`tasks.eligible_member_ids`)                                                                                                                                                                                                                                                                                                                                                           |
| Priorizar en Hoy (0.101)       | `db/repo.ts` (`setTaskPriority`), `db/views.ts` (`isPrioritized`), `db/todaySort.ts` (orden `priority`, `onlyPrioritized`), `ui/TaskRow.tsx`, `ui/ListControls.tsx`, `20270318000000_priorizar.sql` (`tasks.prioritized_at`)                                                                                                                                                                                                                                                                                                                       |
| Fiestas e icono (0.101)        | `domain/festive.ts` (festivos, fiestas, hégira y tablas), `calendar/holidays.ts`, `db/festiveSettings.ts`, `app/fiestas.tsx`; icono: `plugins/withFestiveIcons.js` (alias de MainActivity), `LauncherIcon.kt`, `scripts/iconos-fiesta.mjs`                                                                                                                                                                                                                                                                                                         |
| Varios pagan y cuentas (0.102) | `domain/expenses.ts` (`paid_split`: «id:céntimos,…», `payersOf`), `domain/jointAccounts.ts`, `db/jointAccounts.ts`, `ui/PayerPicker.tsx`, `app/cuentas-conjuntas.tsx`, `20270325000000_pagos_compartidos.sql` (`joint_accounts`, trigger `joint_accounts_who`, `min_app` 0.102.0)                                                                                                                                                                                                                                                                  |
| Herramientas de Casa (0.103)   | `domain/casaTools.ts` (orden y avisos), `ui/CasaTools.tsx`; Hogarín menos a menudo en `domain/coach.ts` (`COACH_EVERY`, `coachQuiet`).                                                                                                                                                                                                                                                                                                                                                                                                             |
| Nada escondido (0.103)         | `ui/iconLabel.ts` (`showIconLabel`, `ToastAndroid`) en `IconButton` y en las cabeceras; `TaskRow` enseña «⋯» en todas las densidades; ayuda en `app/ayuda.tsx`.                                                                                                                                                                                                                                                                                                                                                                                    |
| Mensajes del hogar (0.104)     | `domain/chat.ts` (límites, sin leer, «Solo lo mío», horas de sueño, aviso agrupado), `db/messages.ts`, `app/chat.tsx`, `ui/MessagesThread.tsx`, `ui/ChatSettings.tsx`, `notifications/messageNotices.ts` y `MessagesBridge.tsx` (canal «mensajes»), `20270401000000_mensajes.sql` (`messages`, `household_settings.chat_days`, triggers `messages_who` y `household_settings_chat`, plazos en `purge_expired`, `forget_me`; sin subir `min_app`). Llegan por el mismo aviso en tiempo real (`sync_events`) y push «avisar»: sin conexiones nuevas. |

### 2.3 Módulos de dominio (selección)

| Módulo                                            | Qué decide                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `urgency.ts`                                      | Barra de urgencia (días desde la última vez ÷ frecuencia) y sus 4 tramos.      |
| `schedule.ts`, `recurrence.ts`                    | Próxima fecha: cada N días, días concretos, «después de otra tarea», una vez.  |
| `rotation.ts`, `rebalance.ts`                     | A quién le toca: menor carga de 14 días, preferencias, desempates.             |
| `forecast.ts`, `weekPlan.ts`                      | Previsión del día y reparto de la semana.                                      |
| `stats.ts`, `statsPanel.ts`                       | Estadísticas por periodo, comparación, calor, reparto por esfuerzo.            |
| `achievements.ts`, `challenges.ts`                | Logros y retos del hogar.                                                      |
| `onboarding.ts`, `suggestions.ts`, `templates.ts` | Plan de la bienvenida y tareas sugeridas.                                      |
| `quickAdd.ts`                                     | Entender «Regar las plantas cada 3 días en la terraza».                        |
| `timeBudget.ts`, `visitPlan.ts`, `urgentRun.ts`   | «Tengo X minutos», visitas, «Lo urgente».                                      |
| `expenses.ts`                                     | Saldos y pagos para quedar en paz.                                             |
| `backupCrypto.ts`, `recovery.ts`, `redact.ts`     | Cifrado, códigos de recuperación, tapar datos en el registro.                  |
| `usage.ts`                                        | Nombres de eventos, pantallas, sesiones, rotación del id, limpieza de errores. |

## 3. Modelo de datos

### 3.1 Entidades principales

```mermaid
erDiagram
  households ||--o{ members : tiene
  households ||--o{ rooms : tiene
  households ||--|| household_settings : configura
  rooms ||--o{ tasks : contiene
  tasks ||--o{ task_steps : pasos
  tasks ||--o{ task_reminders : avisos
  tasks ||--o{ completions : registros
  completions ||--o{ completion_members : quién
  members ||--o{ completion_members : hizo
  tasks ||--o{ task_requests : peticiones
  tasks ||--o{ task_skips : quitada_de_hoy
  tasks ||--o{ plan_overrides : reparto_a_mano
  tasks o|--o| tasks : despues_de
  households ||--o{ routines : tiene
  routines ||--o{ routine_tasks : incluye
  tasks ||--o{ routine_tasks : en
  members ||--o{ absences : ausencias
  members ||--|| profiles : rutina_y_preferencias
  households ||--o{ expenses : gastos
  households ||--o{ joint_accounts : cuentas_conjuntas
  households ||--o{ appliances : aparatos
  appliances |o--o{ tasks : revisiones
  members ||--o{ extra_work : lo_que_no_se_ve
```

Columnas comunes a las tablas que se sincronizan: `id` (UUID generado en el móvil),
`household_id`, `updated_at` (reloj del cliente, para el conflicto), `server_updated_at` (reloj
del servidor, para el cursor) y `deleted_at` (borrado lógico).

### 3.2 Tablas solo del móvil

| Tabla            | Uso                                                                 |
| ---------------- | ------------------------------------------------------------------- |
| `outbox`         | Cambios pendientes de subir (los llenan triggers).                  |
| `sync_state`     | Cursor, último error, `applying` (para que los triggers no actúen). |
| `local_settings` | Ajustes de este móvil (filtros, consejos vistos, cola de uso…).     |
| `active_timer`   | Temporizador en marcha (inicio y pausas).                           |
| `app_log`        | Registro de diagnóstico.                                            |

### 3.3 Tablas solo del servidor

| Tabla                                  | Uso                                                                              |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| `invites`                              | Hash del token, caducidad, uso, persona de reingreso.                            |
| `member_recovery`, `recovery_attempts` | Hash del código de recuperación y límite de intentos.                            |
| `member_devices`, `device_info`        | Otros dispositivos de cada persona (0.111) y su nombre y último día de conexión. |
| `sync_events`                          | Una fila por subida: dispara Realtime en los demás móviles.                      |
| `push_tokens`, `push_log`              | Tokens FCM y límite de avisos.                                                   |
| `feedback`                             | Sugerencias.                                                                     |
| `app_notices`                          | Avisos de incidente para los hogares.                                            |
| `usage_events`, `app_operators`        | Análisis de uso y operadores.                                                    |

## 4. Interfaz del servidor (RPC)

Todas son `security definer`, con `search_path` fijo, y comprueban `auth.uid()`.

| Función                                                              | Quién                   | Qué hace                                                                                                                                                          |
| -------------------------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `register_household(h, m)`                                           | Usuario anónimo         | Crea el hogar en el servidor con la primera persona.                                                                                                              |
| `sync_push(rows)` / `sync_pull(h, cursor)`                           | Miembro                 | Sube filas (gana el último `updated_at`, permisos por fila) / baja filas nuevas.                                                                                  |
| `sync_pull_page(h, cursor, page, limit)`                             | Miembro                 | Baja por páginas de hasta 5000 filas (la app pide 2000), ordenadas por (hora, clave); la usa la app desde la 0.90.4. `sync_pull` queda para versiones anteriores. |
| `create_invite(h, member?)` / `accept_invite(token, member)`         | Miembro / cualquiera    | Invitación de 48 h y un uso (máx. 20 por hora); unirse o reingresar.                                                                                              |
| `set_recovery(m, code)` / `recover(code)`                            | La propia persona       | Guarda el hash del código / vincula la persona al nuevo usuario (10 intentos por hora).                                                                           |
| `add_offline_member(...)`                                            | Admin                   | Persona sin móvil.                                                                                                                                                |
| `restore_household(h, personas, yo, admins)`                         | Usuario anónimo         | Vuelve a crear desde una copia un hogar que el servidor ya no tiene (0.71).                                                                                       |
| `set_push_token(h, token)` / `push_targets(...)`                     | Miembro / servicio      | Registrar token / tokens de los demás (solo la Edge Function).                                                                                                    |
| `send_feedback(...)`                                                 | Miembro                 | Guarda una sugerencia (máx. 5 al día).                                                                                                                            |
| `current_notice()`                                                   | Miembro                 | Aviso de incidente vigente.                                                                                                                                       |
| `forget_me()` / `delete_household(h)`                                | Persona / quien lo creó | Borrar mis datos y salir / borrar el hogar definitivamente.                                                                                                       |
| `schema_status()`                                                    | Cualquiera              | Migraciones conocidas y pendientes, `min_app`.                                                                                                                    |
| `record_usage(events)`                                               | Usuario anónimo         | Hasta 200 eventos de una instalación (máx. 3000 al día); valida nombres y pantallas.                                                                              |
| `is_operator()`                                                      | Usuario anónimo         | ¿Esta cuenta es operadora?                                                                                                                                        |
| `usage_summary` / `usage_journeys` / `usage_funnel` / `usage_errors` | Operador                | Agregados del análisis de uso.                                                                                                                                    |
| `purge_expired()`                                                    | Servicio (CI, cron)     | Aplica los plazos de conservación.                                                                                                                                |

## 5. Diagramas de secuencia

### 5.1 Arranque de la app

```mermaid
sequenceDiagram
  autonumber
  participant OS as Android
  participant I as index.ts
  participant L as Layout raíz
  participant DB as SQLite
  participant S as SyncBridge
  OS->>I: abrir app
  I->>DB: migraciones locales
  I->>I: installLogging + installUsage
  I->>I: registra tareas en segundo plano (notificaciones, widget)
  I->>L: monta la navegación
  L->>DB: ¿hay hogar?
  alt sin hogar
    L-->>OS: Bienvenida
  else con hogar
    L-->>OS: Hoy (lee de SQLite, sin esperar a la red)
    L->>S: arranca bridges
    S->>S: syncNow() + Realtime + cada 5 min
  end
```

### 5.2 Completar una tarea y sincronizar

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant UI as Hoy
  participant R as db/repo
  participant DB as SQLite
  participant M as sync/manager
  participant API as Supabase RPC
  participant RT as Realtime
  participant O as Otro móvil
  P->>UI: toca ✓ (o desliza)
  UI->>R: completeTask()
  R->>DB: completions + completion_members, siguiente responsable
  DB-->>DB: triggers → outbox
  R->>R: track('tarea.hecha') (si hay permiso)
  UI-->>P: confeti, «Deshacer» 5 s
  DB-->>M: cambio en outbox → syncSoon(2 s)
  M->>API: schema_status() (una vez por arranque)
  M->>API: sync_push(lote)
  API->>API: comprueba pertenencia y permisos, gana el último cambio
  API->>RT: inserta sync_events
  M->>API: sync_pull(cursor − 5 s)
  API-->>M: filas nuevas
  M->>DB: applyRemote (sin triggers)
  M->>API: Edge «avisar» (si hubo cambios)
  RT-->>O: cambio en el hogar
  O->>API: sync_pull
```

### 5.3 Crear el hogar (bienvenida)

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant B as Bienvenida (5 pasos)
  participant D as domain/onboarding
  participant R as db/repo
  participant M as sync/manager
  participant API as Supabase
  P->>B: hogar, nombre, quién vive
  B->>D: planRooms / planPreview
  D-->>B: «34 tareas · ~40 min al día»
  P->>B: habitaciones, mascotas, exigencia
  P->>B: Crear mi hogar
  B->>R: createHousehold(plan)
  R-->>B: hogar, habitaciones y tareas locales
  B-->>P: Hoy + tutorial corto + Primeros pasos
  M->>API: signInAnonymously
  M->>API: register_household(hogar, persona)
  M->>API: sync_push(todo) y set_recovery(código)
```

### 5.4 Invitar y unirse

```mermaid
sequenceDiagram
  autonumber
  actor A as Persona A
  participant MA as Móvil A
  participant API as Supabase
  participant W as Página de descarga
  actor B as Persona B
  participant MB as Móvil B
  A->>MA: Hogar › Invitar
  MA->>API: syncNow() y create_invite(hogar)
  API-->>MA: token (128 bits · se guarda solo su hash · 48 h)
  MA-->>A: QR y enlace https://…/hogarin/?t=token
  A->>B: comparte el enlace
  B->>W: abre el enlace
  W-->>B: descargar / «Abrir en Hogarín» / copiar código
  B->>MB: abre la app con el token
  MB->>API: signInAnonymously + accept_invite(token, persona)
  API-->>MB: id del hogar
  MB->>MB: borra lo local, código de recuperación nuevo
  MB->>API: sync_pull (todo el hogar) + set_recovery
  MB-->>B: Hoy + tutorial corto
```

### 5.5 Recuperar el hogar en un móvil nuevo

```mermaid
sequenceDiagram
  autonumber
  participant MB as Móvil nuevo
  participant API as Supabase
  alt copia de Android restaurada
    MB->>MB: SQLite y copia del código vuelven · la sesión no coincide
    MB->>API: recover(código guardado)
  else sin copia
    MB->>MB: Recuperar mi hogar › escribir código
    MB->>API: recover(código)
  end
  API->>API: máx. 10 intentos/hora · compara hash
  API-->>MB: persona vinculada al nuevo usuario (el móvil anterior pierde acceso)
  MB->>API: sync_pull (hogar completo)
```

### 5.6 Aviso al momento (push)

```mermaid
sequenceDiagram
  autonumber
  participant MA as Móvil A
  participant EF as Edge «avisar»
  participant API as Postgres
  participant F as FCM
  participant BG as Tarea en segundo plano (Móvil B)
  MA->>EF: invoke('avisar', hogar) con su sesión
  EF->>API: push_targets(hogar, usuario) con clave de servicio
  API-->>EF: tokens de los demás (máx. 60 avisos/10 min)
  EF->>F: mensaje solo de datos {hogarin: 'sync'}
  F-->>BG: entrega (app cerrada)
  BG->>API: sync
  BG->>BG: notificaciones de peticiones, redibujar widget
```

### 5.7 «Hecha» desde el widget

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant W as Widget Hoy
  participant H as widget/taskHandler
  participant R as db/repo
  participant N as Notificaciones
  participant S as Sync
  P->>W: toca «Hecha»
  W->>H: acción en segundo plano
  H->>R: completeTask (si no se hizo hoy)
  H->>W: redibuja
  H->>N: quita el aviso de hoy de esa tarea
  H->>S: intenta sincronizar (máx. 10 s)
  Note over H,S: si es una compra, abre Hoy con la hoja del coste
```

### 5.8 Temporizador con la app cerrada

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant T as Temporizador
  participant DB as SQLite (active_timer)
  participant N as Notificación fija
  participant BG as Tarea en segundo plano
  P->>T: Cronometrar
  T->>DB: started_at
  T->>N: notificación con huella del estado
  P->>N: Pausar / Hecha (app cerrada)
  N->>BG: acción + huella
  BG->>DB: ¿la huella coincide?
  alt coincide
    BG->>DB: aplica (pausa o completa con minutos medidos)
    BG->>N: actualiza o cierra
  else ya cambió
    BG-->>N: ignora (pulsación repetida)
  end
```

### 5.9 Copia de seguridad cifrada

```mermaid
sequenceDiagram
  autonumber
  participant BB as BackupBridge
  participant C as domain/backupCrypto
  participant SS as SecureStore
  participant FS as Carpeta elegida (SAF)
  BB->>BB: ¿última copia > 24 h?
  BB->>SS: código de recuperación
  BB->>C: scrypt(código, sal) → clave
  BB->>C: AES-256-GCM(JSON de las tablas)
  BB->>FS: sobrescribe hogarin-copia.json
```

### 5.10 Análisis de uso (0.70)

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant U as lib/usage
  participant DB as local_settings (cola)
  participant M as sync/manager
  participant API as record_usage
  actor Op as Operador
  participant A as Pantalla Análisis
  participant F as usage_* (servidor)
  P->>U: «Sí, vale» en Primeros pasos
  U->>DB: uso.permiso = si (pasos de la bienvenida en espera → cola)
  P->>U: navega y marca tareas
  U->>DB: eventos (lista cerrada, sin datos del hogar · máx. 300)
  M->>U: flushUsage() tras sincronizar o al salir
  U->>API: lotes ≤ 200 de una instalación
  API->>API: valida nombre y pantalla, ajusta la hora, máx. 3000/día
  Op->>A: Ajustes › Análisis de uso
  A->>F: is_operator()
  A->>F: usage_summary / journeys / funnel / errors
  F->>F: require_operator()
  F-->>A: agregados
```

### 5.11 Alta de operador

```mermaid
sequenceDiagram
  autonumber
  actor Op as Operador
  participant D as Ajustes › Sincronización
  participant GH as GitHub Actions
  participant PG as Postgres
  Op->>D: copia «Id de cuenta»
  Op->>GH: Run workflow (operador = id)
  GH->>GH: valida que es un UUID
  GH->>PG: insert into app_operators … on conflict do nothing
  Op->>D: vuelve a abrir Ajustes → «Análisis de uso (operador)»
```

### 5.12 Borrar mis datos

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant UI as Privacidad
  participant API as forget_me()
  participant DB as SQLite
  P->>UI: Borrar mis datos y salir (escribe BORRAR)
  UI->>API: forget_me()
  API->>API: saca y anonimiza a la persona, o borra el hogar si no queda nadie con móvil
  API->>API: borra tokens, sugerencias, invitaciones y el usuario anónimo
  UI->>DB: borra datos, ajustes, registro, avisos, código y sesión
  UI-->>P: Bienvenida (como recién instalada)
```

### 5.13 Comprobación de esquema y migraciones

```mermaid
sequenceDiagram
  autonumber
  participant CI as CI (migrar)
  participant PG as Postgres
  participant App as App
  CI->>PG: schema_status()
  PG-->>CI: pendientes
  loop cada migración pendiente
    CI->>PG: aplicar en una transacción
  end
  CI->>PG: purge_expired()
  App->>PG: schema_status()
  alt falta una migración o la app es antigua
    PG-->>App: missing / min_app
    App-->>App: no sincroniza · explica qué falta o pide actualizar
  else al día
    App->>PG: sync
  end
```

## 6. Sincronización: detalles

- **Lotes**: `collectOutbox` lee la fila actual (sin duplicados) y quita lo que es solo local.
- **Conflictos**: `sync_push` aplica una fila solo si su `updated_at` es más reciente; las filas de
  registros (`completions`, `completion_members`) solo se añaden.
- **Cursor**: `server_updated_at` con 5 s de solape; aplicar dos veces es inocuo.
- **Disparadores**: al abrir, 2 s tras un cambio local, al llegar un evento Realtime, cada 5
  minutos con la app abierta, por push y desde el widget.
- **Permisos por fila**: cada persona cambia su fila; las demás, un admin; a quien creó el hogar,
  nadie. Lo no permitido se ignora y la fila buena se re-marca para que el móvil la baje.
- **Límites**: filas ≤ 16 KB, textos ≤ 4000 caracteres; por hogar, 3000 tareas, 200 habitaciones,
  200 rutinas, 20 000 pasos y 20 000 gastos.

## 7. Pruebas y calidad

| Nivel                   | Herramienta                                        | Alcance                                                       |
| ----------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| Dominio y repositorios  | Jest + `jest-expo`, SQLite en memoria              | 700+ pruebas (reglas, sincronización, uso, contraste, 48 dp). |
| Servidor                | `supabase/tests/tests.sql` en Postgres             | RLS, permisos, límites, borrado, análisis de uso.             |
| Migraciones             | `tests/aplicar.test.sh`                            | Aplicar todas desde cero; `schema_status` las conoce.         |
| Edge Functions          | Pruebas sin red (`fcm.test.mjs`, `email.test.mjs`) | Firma JWT y correo.                                           |
| Estático                | `tsc`, ESLint, Prettier                            | En cada push.                                                 |
| Secretos y dependencias | `scripts/buscar-secretos.mjs`, auditoría, SBOM     | Antes de cada commit y en la CI.                              |
| Manual en móvil         | `docs/pruebas-moviles.md`                          | Guion por versión.                                            |

## 8. Configuración y entornos

| Variable / secreto              | Dónde             | Para qué                                               |
| ------------------------------- | ----------------- | ------------------------------------------------------ |
| URL y clave pública de Supabase | CI → APK          | Activar la sincronización (sin ellas, un solo móvil).  |
| `GOOGLE_SERVICES_JSON`          | CI → APK          | Activar push (opcional).                               |
| `SUPABASE_DB_URL`               | CI                | Migraciones, plazos de conservación, alta de operador. |
| `ANDROID_KEYSTORE_*`            | CI                | Firma propia del APK.                                  |
| Cuenta de servicio de Firebase  | Edge «avisar»     | Firmar el JWT de FCM.                                  |
| Clave de Resend                 | Edge «sugerencia» | Enviar el correo.                                      |
