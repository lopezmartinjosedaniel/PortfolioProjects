# Hogarín · app Android

App de planificación de tareas del hogar para parejas. Ver la [especificación](../docs/especificacion-funcional.md) y la [arquitectura](../docs/arquitectura.md).

## Instalar en el móvil

1. En el móvil Android, abre la release **«Hogarín · último APK»** del repositorio (pestaña _Releases_) y descarga `hogarin.apk`.
2. Ábrelo y permite «Instalar apps desconocidas» para el navegador o el gestor de archivos.
3. Cada push que toca `home-task-planner/app/` genera un APK nuevo con GitHub Actions (workflow _Hogarín · Android_). También se puede lanzar a mano desde la pestaña _Actions_.

## Estado

| Fase                | Estado                                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 · Base            | Hecha                                                                                                                                         |
| 1 · Uso en un móvil | Hecha: bienvenida, habitaciones con plantillas, tareas, Hoy con urgencia, hecha / deshacer, aplazar                                           |
| 2 · Hábitos         | Hecha: avisos por tarea y hora por defecto, rutinas con modo recorrer, temporizador con notificación                                          |
| 3 · Pareja          | Hecha: Supabase con usuario anónimo, sync, invitación por QR o enlace, reparto por carga, conjuntas                                           |
| 4 · Visión          | Hecha: calendario semana y mes (historial, previsión, filtro por persona y «Ambos»), planificar día, hora y persona, estadísticas             |
| 5 · Personalización | Hecha: formulario de rutina y preferencias con sugerencias, ausencias y vacaciones, código de recuperación, copia cifrada                     |
| Mejoras             | Widget «Hoy» en la pantalla de inicio con «Hecha» en un toque; arreglos de previsión, sugerencias y restauración                              |
| Mejoras 0.7         | Errores explicados en español con qué hacer; corregir días pasados desde el calendario (borrar, cambiar quién o minutos, apuntar lo olvidado) |
| Mejoras 0.11        | Acceso a la lista de la compra de Bring! desde Hoy y las tareas de compra                                                                     |
| Mejoras 0.10        | Tareas puntuales («Una vez», con fecha opcional), que desaparecen al hacerlas                                                                 |
| Mejoras 0.9         | Resumen semanal (pantalla y aviso el domingo); la app avisa si al servidor le falta una migración o si ella misma está desactualizada         |
| Mejoras 0.8         | Pedir a otra persona que haga una tarea (aceptar, rechazar o caducar en 24 h y queda pendiente del hogar); peticiones y avisos con indicador  |

Los datos se guardan en SQLite en el móvil (`hogarin.db`) y, si el APK se compiló con Supabase, se sincronizan con el servidor: desinstalar la app no borra el hogar compartido, y con el **código de recuperación** (Hogar › Seguridad) se recupera en otro móvil desde «Recuperar mi hogar» en la bienvenida. Sin servidor, la **copia de seguridad cifrada** (Hogar › Copia de seguridad) guarda el hogar en un archivo.

## Widget

Mantén pulsada la pantalla de inicio › _Widgets_ › **Hogarín · Hoy**. Muestra lo que te toca hoy (las vencidas primero); el círculo ✓ marca la tarea como hecha sin abrir la app, y tocar el resto abre Hogarín. Se actualiza al cambiar algo en la app y cada 30 minutos.

## Compartir el hogar (Supabase)

Sin configurar nada, la app funciona sola en un móvil. Para compartir el hogar:

1. Crea un proyecto gratuito en supabase.com.
2. En _Authentication › Sign In / Providers_, activa **Allow anonymous sign-ins**.
3. En _SQL Editor_, ejecuta **en orden** cada archivo de [`../supabase/migrations/`](../supabase/migrations/) (uno por consulta). Cuando una versión nueva añada un archivo, ejecuta solo ese (o deja que lo haga la CI: ver «Migraciones automáticas»). Si se te olvida alguno, la app no sincroniza y en Hogar dice qué archivo falta; lo cambiado se guarda en el móvil y sube después.
4. En _Project Settings › API_ copia la **Project URL** y la clave **anon / publishable**.
5. En GitHub: _Settings › Secrets and variables › Actions › Variables_, crea `SUPABASE_URL` y `SUPABASE_ANON_KEY` con esos valores. La clave anon es pública (va dentro del APK); la seguridad la dan las reglas RLS y las funciones del servidor.
6. Lanza el workflow _Hogarín · Android_ (o haz un push): el APK nuevo ya sincroniza.

### Migraciones automáticas (opcional)

Para no ejecutar el SQL a mano en cada versión, la CI puede aplicarlo sola antes de publicar el APK:

1. En Supabase, botón **Connect** (arriba) › _Connection string_ › **Session pooler** (la conexión directa no funciona desde GitHub, que solo usa IPv4). Copia la URI: `postgresql://postgres.<proyecto>:[YOUR-PASSWORD]@aws-0-<región>.pooler.supabase.com:5432/postgres`.
2. Pon tu contraseña de la base de datos en lugar de `[YOUR-PASSWORD]`, **quitando también los corchetes** `[` `]`: `…postgres.<proyecto>:MiClave123@aws-0-…`. Mejor una contraseña solo con letras y números (símbolos como `@ : / # ? %` rompen la dirección). Si no la recuerdas, _Project Settings › Database › Reset database password_.
3. En GitHub: _Settings › Secrets and variables › Actions_ › pestaña **Secrets** (no Variables) › _New repository secret_, nombre `SUPABASE_DB_URL` y la URI completa como valor. **Es secreta**: da acceso total a la base de datos; no la pegues en ningún chat ni la subas al repositorio.

Desde entonces, en cada push el trabajo _Aplicar migraciones en Supabase_ ejecuta los archivos que el servidor da por pendientes en `schema_status()` y los del repositorio que aún no conoce (los nuevos), cada uno en una transacción ([`supabase/aplicar.sh`](../supabase/aplicar.sh)); el APK no se publica si falla. Sin el secreto, el paso se salta y todo sigue como antes. A mano: `DATABASE_URL='…' supabase/aplicar.sh --comprobar` dice qué falta sin tocar nada.

Las pruebas del servidor corren en la CI contra un Postgres 16 (`supabase/tests/run.sh` y `supabase/tests/aplicar.test.sh`).

## Avisos al momento (Firebase, opcional)

Sin esto todo funciona; con esto, las peticiones y los cambios llegan en segundos a los demás móviles aunque tengan la app cerrada.

1. En [console.firebase.google.com](https://console.firebase.google.com) crea un proyecto (sin Analytics) y añade una app **Android** con el paquete `app.hogarin`. Descarga `google-services.json`.
2. En GitHub › Settings › Secrets and variables › Actions › **Variables**, crea `GOOGLE_SERVICES_JSON` y pega el contenido entero del archivo (no es secreto: va dentro del APK).
3. En Firebase › Configuración del proyecto › **Cuentas de servicio** › «Generar nueva clave privada». Se descarga un JSON: **es secreto**, no lo subas a GitHub ni lo pegues en ningún chat.
4. En Supabase › **Edge Functions** › «Deploy a new function» › «Via Editor», llámala `avisar` y pega `supabase/functions/avisar/index.ts`, `fcm.ts` y `webpush.ts` (tres archivos). Déjala con «Verify JWT» activado.
5. En Supabase › Edge Functions › **Secrets**, añade `FIREBASE_SERVICE_ACCOUNT` con el contenido entero del JSON del paso 3.
6. Las migraciones las aplica la CI al publicar. Instala el APK nuevo en todos los móviles: al abrir la app, cada móvil registra su token y desde ese momento los avisos llegan solos.
7. Avisos en la versión web (0.114, opcional): en tu ordenador, `node scripts/vapid.mjs`. Guarda `VAPID_PUBLIC_KEY` como variable del repositorio en GitHub y las dos claves (`VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`) como secretos de Edge Functions en Supabase. La opción aparece en Ajustes de la web en la siguiente publicación.

En Xiaomi, si no llegan con la app cerrada: Ajustes › Apps › Hogarín › «Inicio automático» activado y ahorro de batería «Sin restricciones».

## Desarrollo

Requisitos: Node.js 22.

```bash
npm install
npm start          # servidor de desarrollo (necesita un development build en el móvil)
npm run check      # tipos + lint + formato + tests (lo mismo que la CI)
npm test           # solo tests
npm run format     # formatear con Prettier
```

Instalar librerías siempre con `npx expo install <paquete>` para obtener versiones compatibles con el SDK.

## Estructura

```
src/
├── app/        # pantallas (Expo Router): index = Hoy, calendario, rutinas, habitaciones, hogar
├── backup/     # copia de seguridad cifrada: compartir, copia diaria en carpeta, restaurar
├── db/         # esquema Drizzle, migraciones SQL, repositorio, consultas y hooks
├── domain/     # reglas de negocio puras y testeadas (fechas, urgencia, avisos, temporizador…)
├── lib/        # utilidades (ids, fecha de hoy, reloj, iniciar temporizador, código de recuperación)
├── notifications/ # canales, avisos programados, notificación del temporizador y acciones
├── sync/       # cola de cambios, motor de sincronización, cliente de Supabase e invitaciones
├── test/       # base de datos SQLite en memoria para los tests
└── ui/         # tema y componentes compartidos
```

Las carpetas `android/` e `ios/` no se versionan: las genera `expo prebuild` a partir de `app.json`.
