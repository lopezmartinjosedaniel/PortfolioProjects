# Documento de arquitectura — Hogarín

_Versión del producto: 0.101.0 · diciembre de 2026 · Estado: vigente._

Este documento explica **cómo está construido Hogarín y por qué**: el contexto del sistema, sus
piezas, cómo se despliega, las decisiones de arquitectura y cómo cumple los requisitos de
calidad (sin conexión, seguridad, privacidad, accesibilidad). El detalle de cada componente y
los diagramas de secuencia están en el [documento técnico](02-tecnico.md).

## 1. Resumen

Hogarín es una app Android para repartir y llevar las tareas de casa entre las personas que
viven juntas. Está pensada **primero sin conexión**: todo se guarda y se calcula en el móvil
(SQLite) y un servidor Supabase solo sirve para **compartir** el hogar entre móviles, avisar al
momento y guardar lo mínimo. No hay cuentas: cada móvil tiene un usuario anónimo.

| Atributo          | Valor                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| Plataforma        | Android (APK propio, sin tienda)                                                    |
| App               | React Native 0.88 + Expo SDK 58, TypeScript, Expo Router                            |
| Datos en el móvil | SQLite (`expo-sqlite`) + Drizzle ORM, 22 tablas (5 solo locales)                    |
| Servidor          | Supabase: Postgres con RLS, funciones RPC, Realtime, Auth anónima, 2 Edge Functions |
| Sincronización    | Propia: cola de cambios (`outbox`) + «gana el último cambio»                        |
| Avisos al momento | Firebase Cloud Messaging (opcional), mensajes solo de datos                         |
| CI/CD             | GitHub Actions: pruebas → migraciones → APK → página de descarga (GitHub Pages)     |
| Tamaño objetivo   | Hogares de 1 a 6 personas; uso propio y pequeños grupos                             |

## 2. Contexto del sistema (C4 · nivel 1)

```mermaid
flowchart LR
  persona([Persona del hogar<br/>móvil Android])
  operador([Operador<br/>quien mantiene la app])
  hogarin[[Hogarín<br/>app Android]]
  supa[(Supabase<br/>Postgres · Auth · Realtime · Edge)]
  fcm[Firebase Cloud Messaging]
  resend[Resend<br/>correo]
  gh[GitHub<br/>Actions · Releases · Pages]
  bring[Bring!<br/>lista de la compra]
  drive[Almacenamiento del móvil<br/>Drive / Archivos]

  persona -- usa --> hogarin
  hogarin -- sincroniza, invita, recupera<br/>HTTPS + WebSocket --> supa
  supa -- «sincroniza ya» --> fcm -- push solo de datos --> hogarin
  supa -- sugerencias --> resend -- correo --> operador
  hogarin -- comprueba versión<br/>descarga APK --> gh
  hogarin -- abre la lista --> bring
  hogarin -- copia cifrada --> drive
  operador -- panel de análisis<br/>(rol operador) --> hogarin
  gh -- migraciones y alta de operador --> supa
```

**Actores y sistemas externos**

| Elemento          | Relación                                                                                      | Obligatorio |
| ----------------- | --------------------------------------------------------------------------------------------- | ----------- |
| Persona del hogar | Usa la app en su móvil. Puede no tener móvil («persona sin móvil», la gestiona un admin).     | —           |
| Operador          | Quien mantiene Hogarín: recibe sugerencias, consulta el análisis de uso y despliega.          | —           |
| Supabase          | Comparte el hogar entre móviles. Sin él la app funciona en un solo móvil.                     | No          |
| Firebase (FCM)    | Despierta a los demás móviles cuando hay cambios. Sin él, los cambios llegan al abrir la app. | No          |
| Resend            | Envía por correo las sugerencias al operador. Sin él, quedan guardadas en el servidor.        | No          |
| GitHub            | Compila y publica el APK, la página de descarga y `version.json`; aplica migraciones.         | Sí (build)  |
| Bring!            | La app abre su lista de la compra; no hay intercambio de datos.                               | No          |

## 3. Contenedores (C4 · nivel 2)

```mermaid
flowchart TB
  subgraph Movil[Móvil Android]
    UI[UI · Expo Router<br/>pantallas y hojas]
    DOM[Dominio<br/>TypeScript puro]
    REPO[Repositorios Drizzle]
    DB[(SQLite<br/>datos + outbox + ajustes + registro)]
    SYNC[Motor de sincronización]
    BG[Tareas en segundo plano<br/>notificaciones · widget · push]
    WID[Widgets de inicio<br/>Hoy · Racha · Tiempo]
    UI --> DOM
    UI --> REPO
    REPO --> DB
    DOM -.reglas.- REPO
    SYNC --> DB
    BG --> REPO
    BG --> SYNC
    WID --> REPO
  end
  subgraph Supabase
    AUTH[Auth anónima]
    RPC[Funciones RPC<br/>security definer]
    PG[(Postgres + RLS)]
    RT[Realtime<br/>sync_events]
    EF1[Edge «avisar»]
    EF2[Edge «sugerencia»]
  end
  SYNC -- sync_push / sync_pull --> RPC --> PG
  SYNC -- escucha --> RT
  SYNC -- avisar --> EF1 -- FCM --> BG
  UI -- send_feedback --> RPC
  UI -- sugerencia --> EF2
  RPC --> AUTH
```

| Contenedor              | Responsabilidad                                                                                        | Tecnología                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| UI                      | 48 pantallas, hojas inferiores, tutorial, mascota; lee siempre de SQLite (consultas reactivas).        | Expo Router, React Native                 |
| Dominio                 | Reglas puras: urgencia, rotación, carga, previsión, recurrencias, sugerencias, estadísticas, análisis. | TypeScript sin dependencias (63 módulos)  |
| Repositorios            | Leer y escribir el modelo; cada cambio queda en la `outbox` por triggers.                              | Drizzle ORM                               |
| SQLite                  | Fuente de verdad del móvil: datos del hogar, cola de cambios, ajustes locales, registro, temporizador. | `expo-sqlite`                             |
| Motor de sincronización | Sube la `outbox`, baja lo nuevo, escucha Realtime, comprueba el esquema del servidor.                  | `supabase-js`                             |
| Segundo plano           | Botones de notificaciones y del widget, push de datos, reprogramar avisos.                             | `expo-task-manager`, `expo-notifications` |
| Widgets                 | Tres widgets dibujados desde JavaScript.                                                               | `react-native-android-widget`             |
| Postgres + RLS          | Copia compartida del hogar; nadie escribe directo en las tablas.                                       | Supabase Postgres                         |
| Funciones RPC           | Única puerta de escritura: comprueban pertenencia, permisos y límites.                                 | PL/pgSQL `security definer`               |
| Realtime                | Notifica a los móviles abiertos que hay cambios en su hogar.                                           | Supabase Realtime                         |
| Edge «avisar»           | Envía un push FCM solo de datos a los demás móviles del hogar.                                         | Deno, Web Crypto                          |
| Edge «sugerencia»       | Envía por correo una sugerencia guardada.                                                              | Deno, Resend                              |

## 4. Despliegue y entrega

```mermaid
flowchart LR
  dev[Commit en la rama] --> check[check<br/>tipos · lint · formato · tests]
  dev --> server[server<br/>pruebas SQL en Postgres]
  check & server --> migrar[migrar<br/>aplica migraciones pendientes<br/>y plazos de conservación]
  migrar --> apk[apk<br/>prebuild + Gradle<br/>SBOM y auditoría]
  apk --> page[page<br/>página de descarga<br/>+ version.json]
  migrar -.manual con id.-> operador[operador<br/>alta en app_operators]
```

- **Un solo workflow** (`.github/workflows/hogarin-android.yml`) en cada push que toca la app,
  el servidor o la página. Acciones fijadas por SHA y permisos mínimos por trabajo.
- **Ramas** (desde el 28-12-2026): se trabaja en ramas que van por PR a `develop`; cuando hay
  versión, un PR de `develop` a `main`. **`main` publica Hogarín**: migraciones en el servidor de
  producción, release `hogarin-latest` y página de descarga (`…/hogarin/`). **`develop` publica
  Hogarín Dev** (desde el 29-12-2026), donde se valida antes de pasar a `main`: otra app
  (`app.hogarin.dev`, icono «DEV», `HOGARIN_VARIANT=dev` en `app.config.js`) que se instala junto a
  la normal, con su propio proyecto de Supabase («Hogarín Dev»: secreto `DEV_SUPABASE_DB_URL`,
  variables `DEV_SUPABASE_URL`, `DEV_SUPABASE_ANON_KEY` y, para avisos push,
  `DEV_GOOGLE_SERVICES_JSON`), release `hogarin-develop` y página sin enlazar en
  `…/hogarin/develop/`. Sin esas variables, Hogarín Dev sale sin compartir, nunca contra producción.
  Pages es un solo sitio: cada publicación genera las dos páginas, la de la otra rama con su código
  y el APK de su release. En las ramas de trabajo solo se pasan las pruebas y el APK queda como
  archivo de Actions.
- **Migraciones antes del APK**: una app nueva nunca sale antes que su servidor. `aplicar.sh`
  ejecuta solo las que `schema_status()` da por pendientes, cada una en su transacción.
- **APK** publicado en la release `hogarin-latest`, con SBOM CycloneDX y auditoría de
  dependencias de producción (falla con vulnerabilidades críticas). Firma propia preparada con
  los secretos `ANDROID_KEYSTORE_*`.
- **Página de descarga** en GitHub Pages: versión, instrucciones, novedades
  (`app/novedades.json`), información de privacidad (`app/privacidad.json`) y `version.json`,
  que la app consulta para avisar de versiones nuevas.
- **Alta de operador**: el mismo workflow lanzado a mano con la entrada `operador` (id de cuenta
  validado como UUID) inserta la cuenta en `app_operators`.

**Secretos** (solo en GitHub, nunca en el repositorio): `SUPABASE_DB_URL`, URL y clave pública
de Supabase para el APK, `GOOGLE_SERVICES_JSON` (opcional), `ANDROID_KEYSTORE_*` (opcional). La
clave de servicio de Supabase, la cuenta de servicio de Firebase y la clave de Resend viven solo
en los secretos de las Edge Functions.

## 5. Decisiones de arquitectura (ADR)

| #      | Decisión                                                                                  | Alternativas descartadas                    | Motivo y consecuencias                                                                                                                                                |
| ------ | ----------------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-1  | **Local primero**: la UI solo lee de SQLite.                                              | App conectada que consulta el servidor.     | Funciona sin red y responde al instante. Obliga a sincronizar y a resolver conflictos.                                                                                |
| ADR-2  | **Sincronización propia** con `outbox` y «gana el último cambio».                         | PowerSync, ElectricSQL, CRDT.               | 2–6 personas: conflictos raros; menos dependencias. Los registros de hecho solo se añaden (sin conflicto). Se puede cambiar por PowerSync sin rehacer la app.         |
| ADR-3  | **Sin cuentas**: usuario anónimo + código de recuperación.                                | Correo y contraseña, Google.                | Entrar en menos de 2 minutos y sin datos personales. La recuperación depende del código, la copia de Android o una invitación de reingreso.                           |
| ADR-4  | **Escritura solo por RPC** con `security definer`; lectura solo por `sync_pull` (0.90.1). | Escritura directa con políticas RLS.        | Un único punto para pertenencia, permisos (admin, quien creó el hogar), límites y auditoría. `sync_push` ignora filas no permitidas y re-marca la buena.              |
| ADR-5  | **Esquema comprobado en cada arranque** (`schema_status()`).                              | Confiar en que el servidor está al día.     | Una migración olvidada no descarta columnas en silencio: la app no sincroniza y dice qué falta. Cada migración redefine la función; los tests fallan si falta alguna. |
| ADR-6  | **Dominio puro** en `src/domain`.                                                         | Lógica en componentes o en SQL.             | Las reglas (urgencia, rotación, recurrencias…) se prueban sin React ni base de datos: más de 700 tests.                                                               |
| ADR-7  | **Push solo de datos** («sincroniza ya»).                                                 | Notificaciones con texto desde el servidor. | Google no ve nada del hogar; el texto se compone en el móvil tras sincronizar.                                                                                        |
| ADR-8  | **APK propio** y página de descarga.                                                      | Google Play.                                | Sin coste ni revisión. Avisos de versión propios (`version.json`). Play queda como fase 5.                                                                            |
| ADR-9  | **Tema elegido al cargar el JS** y recarga al cambiar.                                    | Estilos dinámicos en cada render.           | `StyleSheet.create` una vez por módulo: más simple y rápido; cambiar tema o tamaño de letra recarga la app un instante.                                               |
| ADR-10 | **Análisis de uso propio, con permiso** (0.70).                                           | SDK de terceros (Firebase Analytics, etc.). | Sin terceros ni datos personales; lista cerrada de eventos validada en el servidor; 90 días; lectura solo por funciones de resumen y rol operador.                    |
| ADR-11 | **Sin chat propio**: se abre el grupo del hogar (0.79).                                   | Chat dentro de la app.                      | Nada que moderar ni guardar en el servidor; el hogar ya tiene su grupo. Comentarios en tareas, cuando haya push.                                                      |
| ADR-12 | **Calendario solo de escritura y en el móvil** (0.81).                                    | Leer el calendario; enlace de suscripción.  | Un único permiso, nada sale del móvil; el mapa tarea→evento en `local_settings` permite quitar todo. Se recalcula con la app abierta (sin segundo plano).             |

## 6. Requisitos de calidad y cómo se cumplen

| Atributo       | Requisito                                                | Mecanismo                                                                                                                          |
| -------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Sin conexión   | Todo usable sin red; nada se pierde.                     | SQLite como fuente; `outbox` con reintento; avisos locales programados 7 días.                                                     |
| Rapidez        | Abrir y saber qué toca en 2 s; marcar en un toque.       | Consultas reactivas locales; nada espera a la red.                                                                                 |
| Consistencia   | Los móviles convergen.                                   | Cursor con reloj del servidor y 5 s de solape; aplicar dos veces no cambia nada; borrados lógicos.                                 |
| Compatibilidad | Móviles con versiones distintas conviven.                | `sync_push` solo toca las columnas que trae; `min_app` obliga a actualizar cuando hace falta.                                      |
| Seguridad      | Nadie lee ni escribe un hogar ajeno ni suplanta a nadie. | RLS, RPC con comprobaciones, invitaciones de 128 bits con hash y 48 h, límites de intentos y de tamaño. Ver `docs/seguridad.md`.   |
| Privacidad     | Mínimos datos, derechos en la app.                       | Sin cuentas; exportar y borrar; plazos de conservación (`purge_expired`); análisis con consentimiento. Ver `docs/cumplimiento.md`. |
| Disponibilidad | Un fallo del servidor no rompe la app.                   | Push, sugerencias y análisis son opcionales y nunca bloquean la sincronización.                                                    |
| Accesibilidad  | WCAG 2.1 AA.                                             | Contraste 4,5:1 probado en tests; 48 dp; TalkBack; letra grande; «Quitar animaciones».                                             |
| Observabilidad | Diagnosticar fallos sin acceso al móvil.                 | Registro local (`app_log`, 1000 entradas, con datos tapados) y errores agrupados en el análisis de uso.                            |
| Mantenibilidad | Cambios seguros y frecuentes.                            | CI con tipos, lint, formato, 700+ tests de app y pruebas SQL; documentación por versión.                                           |

## 7. Seguridad (vista de arquitectura)

```mermaid
flowchart LR
  app[App] -- JWT anónimo --> api[PostgREST / RPC]
  api -- auth.uid() --> f[Funciones security definer]
  f -- comprueban pertenencia,<br/>admin y límites --> t[(Tablas con RLS)]
  t -. lectura solo<br/>de mi hogar .-> app
  ef[Edge Functions] -- clave de servicio<br/>(solo en el servidor) --> t
```

- **Identidad**: un usuario anónimo por instalación. Ligado a una persona (`members.user_id`).
- **Autorización**: lectura solo por `sync_pull` (0.90.1; solo hogares donde soy miembro); escritura solo por
  funciones que fijan `user_id`, comprueban rol y aplican límites (tamaño de fila, filas por
  hogar, intentos de recuperación, invitaciones por hora, avisos por persona, hogares nuevos y
  eventos de uso por cuenta y día).
- **Secretos del móvil**: código de recuperación en `expo-secure-store`, sin capturas mientras
  se ve; copia de seguridad cifrada con AES-256-GCM y clave scrypt derivada del código.
- **Datos en tránsito**: HTTPS y WSS; push sin contenido.
- Auditoría detallada y hallazgos: [`docs/seguridad.md`](../seguridad.md).

## 8. Datos y ciclo de vida

| Dato                                        | Dónde               | Conservación                                  |
| ------------------------------------------- | ------------------- | --------------------------------------------- |
| Hogar, personas, tareas, registros, gastos… | Móvil y servidor    | Mientras exista el hogar; lo borrado, 90 días |
| Ajustes del móvil, registro, temporizador   | Solo móvil          | Hasta borrar datos o desinstalar              |
| Tokens push                                 | Servidor            | Hasta salir o que FCM los dé por muertos      |
| Sugerencias                                 | Servidor (+ correo) | 12 meses                                      |
| Invitaciones                                | Servidor (hash)     | 48 h de validez; se borran a los 30 días      |
| Eventos de uso (con permiso)                | Servidor            | 90 días; id de instalación que cambia cada 90 |

`purge_expired()` aplica los plazos: con `pg_cron` a diario si existe y siempre en cada
despliegue.

## 9. Riesgos y deuda técnica

| Riesgo                                                      | Impacto | Mitigación / plan                                                        |
| ----------------------------------------------------------- | ------- | ------------------------------------------------------------------------ |
| Proyecto Supabase gratuito pausado por inactividad          | Medio   | Con uso diario no ocurre; la app sigue sin conexión.                     |
| «Gana el último cambio» pierde una edición simultánea       | Bajo    | Raro con pocas personas; registros de hecho solo se añaden.              |
| Fabricantes que matan apps en segundo plano                 | Medio   | Avisos locales programados; guía para quitar la optimización de batería. |
| Firma del APK con clave de depuración si no hay keystore    | Medio   | Secretos `ANDROID_KEYSTORE_*` preparados (paso manual pendiente).        |
| Región del servidor y contratos (RGPD) si fuera comercial   | Alto    | Fase 5 de `docs/cumplimiento.md`.                                        |
| Sin pruebas automáticas de extremo a extremo en dispositivo | Medio   | Guion manual `docs/pruebas-moviles.md`.                                  |
| Avisos y calendario solo se recalculan con la app abierta   | Medio   | Ventana de 7 días (avisos) y 14 (calendario); tarea en segundo plano.    |
| Sin copia central programada del servidor                   | Medio   | Copia semanal cifrada con simulacro (`hogarin-copia.yml`).               |

## 10. Referencias

- [Documento técnico](02-tecnico.md) · [Documento funcional](03-funcional.md) ·
  [Historias de usuario](04-historias-de-usuario.md) · [Diseño UX](05-diseno-ux/README.md)
- Histórico por versión: [`docs/arquitectura.md`](../arquitectura.md),
  [`docs/especificacion-funcional.md`](../especificacion-funcional.md)
- Seguridad y cumplimiento: [`docs/seguridad.md`](../seguridad.md),
  [`docs/cumplimiento.md`](../cumplimiento.md)
