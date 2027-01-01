# Seguridad de Hogarín

Auditoría de la fase de seguridad (0.58.0, diciembre de 2026): servidor (Supabase: tablas, RLS,
funciones y Edge Functions), app Android, copia de seguridad, registro y CI. Cada hallazgo dice
su gravedad, cómo se comprobó y en qué quedó.

## Resumen

| #   | Hallazgo                                                                                     | Gravedad | Estado                                           |
| --- | -------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------ |
| 1   | Cualquier persona del hogar podía sacar a otra, también a quien lo creó, y pasar a ser admin | Alta     | Corregido (servidor y app)                       |
| 2   | Cualquier persona podía crear un «Nuevo móvil» de otra y quedarse con su identidad           | Alta     | Corregido (servidor y app)                       |
| 3   | El APK se firma con la clave de pruebas pública de la plantilla de Expo                      | Alta     | Preparado: falta crear la clave (ver abajo)      |
| 4   | Cualquier persona podía borrar el hogar entero                                               | Media    | Corregido: solo quien lo creó                    |
| 5   | Una fecha del futuro en una fila la dejaba bloqueada para los demás                          | Media    | Corregido: se recorta a «ahora»                  |
| 6   | «Quién la hizo» aceptaba personas de otro hogar                                              | Baja     | Corregido                                        |
| 7   | Sin límite de invitaciones                                                                   | Baja     | Corregido: 20 por hora                           |
| 8   | `search_path` de las funciones sin `pg_temp` al final                                        | Baja     | Corregido, con prueba que lo vigila              |
| 9   | Copia de Android en la nube sin exigir cifrado (lleva la sesión y la copia del código)       | Media    | Corregido: solo con cifrado de extremo a extremo |
| 10  | Permisos de Android que la app no usa (superponer ventanas, almacenamiento)                  | Baja     | Quitados                                         |
| 11  | El registro (Diagnóstico) podía guardar tokens, enlaces de invitación o códigos              | Baja     | Corregido: se tapan                              |
| 12  | El token de GitHub de la CI tenía los permisos por defecto en todos los trabajos             | Baja     | Corregido: solo lectura salvo donde hace falta   |
| 13  | Dependencias con avisos de `npm audit` (2 altas, 24 moderadas)                               | Baja     | Aceptado de momento (ver abajo)                  |

## Lo que ya estaba bien

- **RLS en todas las tablas** y ninguna escritura directa: todo pasa por funciones que comprueban
  que quien llama es del hogar. Sin sesión no se puede llamar a nada. (Desde la 0.90.1, tampoco
  hay lectura directa: todo llega por `sync_pull`.)
- **Invitaciones** de 128 bits, guardadas como hash, de un solo uso y con caducidad de 48 h.
- **Código de recuperación** de ~97 bits en el almacén seguro; el servidor guarda su SHA-256 y
  limita los intentos.
- **Edge Functions** (`avisar`, `sugerencia`): comprueban la sesión, solo tocan lo de quien llama
  y el correo es texto plano (nada de lo que escribe alguien se interpreta).
- **Copia de seguridad del usuario**: AES-256-GCM con clave derivada del código (scrypt).
- **Widgets**: sus receptores no se exportan; unirse a un hogar por enlace pide confirmación.

## Detalle

### 1, 2 y 4 · Personas, invitaciones y hogar (`20261228000000_seguridad.sql`)

`sync_push` aplicaba cualquier cambio de una persona o del hogar que mandara alguien del hogar.
Como quien creó el hogar es «la persona más antigua que sigue en él», sacarla convertía a la
siguiente en dueña y admin. Y `create_invite(hogar, persona)` dejaba crear el «Nuevo móvil» de
cualquiera: quien aceptaba pasaba a ser esa persona y su móvil perdía el acceso.

Ahora:

- Cada cual cambia su propia fila (nombre, color, salir del hogar). Las de los demás, solo un
  admin, y a quien creó el hogar no lo cambia ni lo saca nadie más.
- Si un cambio no está permitido, el servidor lo ignora y vuelve a marcar la fila buena como más
  nueva: el móvil que lo intentó la baja y deshace su cambio (no se queda la sincronización
  atascada).
- Borrar o recuperar el hogar, solo quien lo creó.
- «Nuevo móvil» y «Darle la app»: para uno mismo, siempre; para otra persona, solo un admin; para
  quien creó el hogar, solo ella. En la app, «Sacar», «Nuevo móvil» y «Darle la app» solo
  aparecen a quien puede usarlos.

### 3 · Firma del APK

La plantilla de Expo firma la versión «release» con `debug.keystore`, que es la misma en todos
los proyectos. Cualquiera podría firmar un APK falso que Android instalaría como actualización de
Hogarín, con acceso a sus datos. La CI ya está preparada (`plugins/withReleaseSigning.js` y el
paso «Clave de firma propia»): en cuanto existan los secretos, firma con la clave propia y
comprueba que el APK no salió con la de pruebas.

**Para activarlo** (en tu ordenador, nunca en un chat):

```sh
keytool -genkeypair -v -keystore hogarin.jks -alias hogarin -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 hogarin.jks > hogarin.jks.b64   # en macOS: base64 -i hogarin.jks -o hogarin.jks.b64
```

En GitHub › Settings › Secrets and variables › Actions › «New repository secret»:
`ANDROID_KEYSTORE_BASE64` (el contenido de `hogarin.jks.b64`), `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS` (`hogarin`) y, si pusiste otra para la clave, `ANDROID_KEY_PASSWORD`. Guarda
`hogarin.jks` y las contraseñas en un sitio seguro: sin ellos no se pueden publicar
actualizaciones.

**Ojo**: al cambiar de clave, Android no deja instalar la nueva versión encima de la anterior.
Hay que desinstalar e instalar; los datos vuelven con «Recuperar mi hogar» y el código de
recuperación (o la copia de seguridad cifrada). Hazlo una sola vez y cuanto antes.

### 5, 6, 7 y 8 · Más límites en el servidor

- Una fila con `updated_at` más de un día en el futuro se guarda con la hora del servidor.
- `completion_members` solo acepta personas del mismo hogar.
- Máximo 20 invitaciones por hora y usuario.
- Todas las funciones `security definer` llevan `pg_temp` al final del `search_path`, y las
  funciones nuevas ya no se pueden ejecutar por defecto (`alter default privileges`). Las pruebas
  del servidor comprueban en cada CI que ninguna función se puede llamar sin sesión, que todas las
  tablas tienen RLS y que ninguna admite escritura directa.

### 9 y 10 · Android

- Auto Backup en la nube solo si va cifrado de extremo a extremo (`disableIfNoEncryption` en
  Android 12+, `requireFlags="clientSideEncryption"` en 9–11), porque la base de datos lleva la
  sesión y la copia del código. El paso directo a un móvil nuevo (cable o Wi-Fi) sigue igual. En
  un móvil sin bloqueo de pantalla no se hace copia en la nube: al reinstalar, se recupera con el
  código.
- Fuera `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` y `WRITE_EXTERNAL_STORAGE`: la copia usa el
  selector de documentos, que no necesita permisos.

### 11 · Registro

`lib/log.ts` pasa todo por `domain/redact.ts`, que tapa sesiones (JWT, `Bearer`), tokens y
enlaces de invitación y códigos de recuperación, con o sin guiones.

### 13 · Dependencias

`npm audit` (también con las de desarrollo) da 0 vulnerabilidades desde el 29-12-2026. Las
versiones arregladas de `css-select` (7, con `css-what` 8 y `domutils` 4), `minimatch` (11.0.33 o posterior desde la 0.106.1),
`glob` (15.0.14 o posterior desde la 0.106.1) y `parse5` (8) se fuerzan con `overrides` por paquete en `app/package.json` (solo para quien
pedía la versión vulnerable), porque Expo, Jest y `react-native-svg` aún piden las antiguas; `node-forge` se actualizó a la 1.5.0. Al actualizar
Expo o Jest se revisa si los `overrides` siguen haciendo falta.

## Segunda fase (0.62.0)

| #   | Hallazgo                                                                                    | Gravedad | Estado                                      |
| --- | ------------------------------------------------------------------------------------------- | -------- | ------------------------------------------- |
| 14  | Un cliente que no fuera la app podía subir textos o filas enormes y llenar la base de datos | Media    | Corregido: 4000 caracteres y 16 KB por fila |
| 15  | Sin máximo de filas por hogar (tareas, habitaciones, rutinas, pasos, gastos)                | Media    | Corregido: 3000 / 200 / 200 / 20000 / 20000 |
| 16  | `avisar` se podía llamar sin parar (avisos push a las demás personas)                       | Baja     | Corregido: 60 cada 10 minutos, responde 429 |
| 17  | Las acciones de GitHub de la CI iban por etiqueta (`@v4`), que su dueño puede mover         | Baja     | Corregido: fijadas por commit (SHA)         |
| 18  | Campos de texto de la app sin longitud máxima                                               | Baja     | Corregido: 120 caracteres por defecto       |

`20261229000000_limites.sql` añade a todas las tablas que sincronizan un disparador
(`guard_row`) que rechaza textos y filas demasiado grandes y, al crear filas nuevas, las que
pasan del máximo del hogar (cambiar las que ya existen sigue funcionando). `push_targets`
apunta cada aviso en `push_log` (sin acceso desde la app) y para a quien manda más de 60 en
10 minutos. Las pruebas del servidor comprueban los tres límites y que ninguna tabla que
sincroniza se queda sin ellos.

## Tercera fase (0.64.0)

Solo medidas automáticas, sin pasos manuales.

| #   | Hallazgo                                                                                                   | Gravedad | Estado                                                          |
| --- | ---------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------- |
| 19  | Si por error se configurara la clave de servicio de Supabase como `SUPABASE_ANON_KEY`, iría dentro del APK | Alta     | Corregido: la CI no compila y la app no la usa (`isPublicKey`)  |
| 20  | La URL de Supabase aceptaba `http://`                                                                      | Media    | Corregido: solo `https://`                                      |
| 21  | Nada impedía subir un secreto al repositorio                                                               | Media    | Corregido: `scripts/buscar-secretos.mjs` en la CI               |
| 22  | `sync_push` aceptaba envíos de cualquier tamaño                                                            | Media    | Corregido: 500 filas y 2 MB por envío                           |
| 23  | Las funciones `avisar` y `sugerencia` leían cuerpos de cualquier tamaño e ids sin validar                  | Baja     | Corregido: 1 KB e ids `[A-Za-z0-9_-]{1,64}`                     |
| 24  | `hogarin://widget` actuaba sobre cualquier id (cualquier app puede abrir el enlace)                        | Baja     | Corregido: solo tareas que existen                              |
| 25  | La página de descarga no limitaba qué podía cargar ni publicaba la huella del APK                          | Baja     | Corregido: CSP con huellas y SHA-256 del APK (página y release) |
| 26  | Los checkouts de la CI dejaban el token de GitHub en `.git/config`                                         | Baja     | Corregido: `persist-credentials: false`                         |

La revisión de protección de datos y normativa (RGPD, LOPDGDD, ePrivacy, CRA, Google Play,
OWASP MASVS) y el plan de las fases siguientes están en [`cumplimiento.md`](cumplimiento.md).

## Cuarta fase (0.65.0): datos y Ley de Ciberresiliencia

| #   | Hallazgo                                                                     | Gravedad | Estado                                                                               |
| --- | ---------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| 27  | Lo borrado se quedaba en el servidor para siempre (`deleted_at`)             | Media    | Corregido: `purge_expired()` a los 90 días (pg_cron diario o al desplegar)           |
| 28  | No se podían borrar del servidor los datos de una persona ni el hogar entero | Media    | Servidor listo: `forget_me()` y `delete_household()`; pantallas en mockup            |
| 29  | Sugerencias e invitaciones sin plazo                                         | Baja     | Corregido: 12 meses y 30 días                                                        |
| 30  | Sin lista de componentes ni auditoría de dependencias en la CI               | Baja     | Corregido: SBOM CycloneDX y auditoría en cada compilación; falla si hay algo crítico |
| 31  | Sin política de divulgación de vulnerabilidades                              | Baja     | Corregido: `SECURITY.md`                                                             |

## Quinta fase (0.72.0)

Revisión de lo añadido desde la 0.65 (análisis de uso, panel de operador, restaurar un hogar) y
de la app. Solo medidas automáticas, sin pasos manuales.

| #   | Hallazgo                                                                                                         | Gravedad | Estado                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------- |
| 32  | `record_usage` limitaba por id de instalación, que elige el móvil: cambiándolo en cada envío se llenaba la tabla | Media    | Corregido: también 3000 eventos por cuenta y día                     |
| 33  | Sin límite de hogares nuevos (`register_household`, `restore_household`)                                         | Baja     | Corregido: 5 al día por cuenta; repetir un registro no cuenta        |
| 34  | El código de recuperación, mientras se ve, salía en capturas y en la miniatura de «Recientes»                    | Baja     | Corregido: sin capturas mientras se ve; se tapa al minuto o al salir |

`20270107000000_limites_uso.sql` añade dos contadores sin acceso desde la app que se borran al
día siguiente: `usage_quota` (cuenta, día y cuántos eventos; no dice cuáles ni de qué
instalación, así que el análisis sigue sin estar unido a la cuenta) y `household_creations`
(con un disparador en `households`). En la app, `lib/secureScreen.ts` activa `FLAG_SECURE`
(`expo-screen-capture`) en la tarjeta del código mientras está a la vista y en «Recuperar mi
hogar» mientras se escribe. Ese módulo trae permisos para detectar capturas que no se usan
(`READ_MEDIA_IMAGES`, `DETECT_SCREEN_CAPTURE`): se quitan del manifiesto con
`blockedPermissions`.

Revisado sin cambios: el panel de operador (solo `app_operators`, alta por workflow con el id
validado y pasado por variable), los textos de error que van al análisis (pasan por `redact` y
`cleanError`), `restore_household` (no se puede restaurar sobre un hogar que existe sin ser de
él) y la auditoría de dependencias (las mismas dos altas aceptadas, ninguna crítica).

### Revisado en la 0.73

La ficha de Ajustes rápidos (`HogarinTileService`) se exporta, como exige Android, pero solo la
puede enlazar el sistema (`BIND_QUICK_SETTINGS_TILE`) y solo abre `hogarin://ficha`, que enseña
una hoja sin hacer nada. «Ya lo hice» pasa a Hoy como `?hecha=<id>`: igual que los enlaces del
widget, cualquier app puede abrirlo, pero solo actúa sobre tareas que existen y sus ids son UUID
aleatorios. Los colores del móvil se leen del sistema y no salen del móvil.

### Cuentas y repositorio (diciembre de 2026)

Hecho a mano: verificación en dos pasos en GitHub, Supabase y Google; en el repositorio
(público), escaneo de secretos, bloqueo de secretos al subir (push protection), alertas y
actualizaciones de seguridad de Dependabot. Antes de cambiar la clave de firma, cada móvil guardó
su código de recuperación y una copia cifrada.

**Aplazado:** clave de firma propia (pasos 4 a 8 del apartado 3: crear la clave, los tres
secretos, guardarla en dos sitios, comprobar la firma en la CI y reinstalar en cada móvil).

## Sexta fase (0.87.0)

Revisión de lo añadido desde la 0.73 (grupo del hogar, calendario del móvil, segundo plano,
«La hago yo», hogares sin uso y su recreación, reparto automático). Solo medidas automáticas,
sin pasos manuales.

| #   | Hallazgo                                                                                                                                      | Gravedad | Estado                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------- |
| 35  | Un hogar que borró quien lo creó (o el último que se olvidó) volvía al servidor desde el móvil de otra persona, con ella como dueña (0.83)    | Alta     | Corregido: marca sin datos personales y `restore_household` la respeta                    |
| 36  | «Borrar mis datos» y «Borrar el hogar entero» dejaban en el calendario del móvil los eventos de Hogarín (nombres de tareas y habitaciones)    | Media    | Corregido: se quitan los eventos y el calendario «Hogarín» antes de borrar                |
| 37  | Las fechas nuevas del reparto (`auto_on`, `auto_rebalanced_on`) aceptaban cualquier texto; una fecha futura dejaba el ajuste en un solo móvil | Baja     | Corregido: formato AAAA-MM-DD en el servidor y una fecha futura cuenta como «sin ajustar» |

`20270112000000_seguridad_6.sql` añade `household_tombstones` (sin acceso desde la app): al borrar
un hogar, `purge_household` apunta su id, el motivo (`deleted` si lo borró quien lo creó, si se
olvidó la última persona o si caducó tras borrarlo; `unused` si nadie lo abrió en 12 meses) y el
id de persona de quien lo creó. `restore_household` no vuelve a crear un hogar `deleted` salvo
que lo restaure esa misma persona con su copia. Las marcas se borran a los dos años. Si el
móvil de otra persona lo intenta, la app dice que quien lo creó lo borró y que lo de ese móvil
sigue ahí.

Revisado sin cambios: el enlace del grupo (el servidor solo acepta enlaces de invitación de
WhatsApp, Telegram y Signal), «La hago yo» (personas del mismo hogar, riesgo aceptado), el
segundo plano (solo lee la base de datos local), los enlaces `hogarin://tarea/<id>` de los
eventos del calendario (solo abren la ficha) y la auditoría de dependencias: ninguna alta nueva
en lo que va dentro del APK. Las cinco altas nuevas (`jsdom`, `parse5` y relacionadas) vienen
de `jest-expo` y solo se usan en las pruebas, nunca en la app.

## Séptima fase (0.87.1)

Segunda pasada sobre el servidor, también sin pasos manuales.

| #   | Hallazgo                                                                                                                                                                                                                                                                                                                                      | Gravedad | Estado                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 38  | Las claves ajenas a tareas y personas (pasos, peticiones, gastos, planes, saltos, avisos, recuperación) no miraban el hogar. Quien conociera un id de otro hogar (por ejemplo, porque vivió allí) podía guardar en el suyo una fila que apuntara a él, y con eso bloquear el borrado de ese hogar y el borrado diario de lo caducado de todos | Media    | Corregido: un disparador exige que lo apuntado sea del mismo hogar y `purge_household` quita antes lo que otros hogares apunten al que se borra |

`20270113000000_seguridad_7.sql` crea los disparadores a partir de las claves ajenas que haya, así
que una tabla nueva con una clave ajena a tareas o personas queda cubierta al volver a aplicarla.

Revisado sin cambios: la sesión de Supabase se guarda en la base de datos de la app, que solo
entra en la copia de Android si va cifrada de extremo a extremo; los permisos de Android que no
se usan están bloqueados; las acciones de la CI van fijadas por su hash; los envíos al servidor
tienen tamaño máximo por fila, por campo y por lote; las referencias sin clave ajena (persona
asignada, habitación, tarea anterior…) a otro hogar no dan acceso a nada: la app no encuentra
la fila y la trata como si no existiera.

## Octava fase (0.87.2)

Las pruebas del servidor ahora empiezan con los mismos permisos por defecto que Supabase (todo
lo nuevo de `public` nace con todos los permisos para la app), y comprueban que la app solo pueda
llamar a una lista cerrada de funciones. Al hacerlo salió un hallazgo:

| #   | Hallazgo                                                                                                                                                                                                                                                                                                                                              | Gravedad | Estado                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------- |
| 39  | Supabase da a la app permiso de ejecutar toda función nueva, y las migraciones solo se lo quitaban a `public` y `anon`. La app podía llamar a cinco funciones internas; con `touch_household` y el id de cualquier hogar, sus móviles se ponían a sincronizar una y otra vez. Las demás solo decían quién creó un hogar o no hacían nada por sí solas | Media    | Corregido: sin permiso en esas cinco, y las funciones nuevas nacen sin él (cada una que use la app lo concede a propósito) |

## Novena fase (0.88.0)

Revisión exhaustiva de la app, el servidor, las funciones, la página de descarga, la CI y las
dependencias. Todo automático, sin pasos manuales.

| #   | Hallazgo                                                                                                                                                                      | Gravedad | Estado                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 40  | El enlace de invitación llevaba el token en la consulta (`?t=`), que el navegador manda al servidor: quedaba en los registros de GitHub Pages durante sus 48 horas de validez | Media    | Corregido: va tras «#» (`#t=`), que no sale del navegador; los enlaces antiguos siguen valiendo y el registro de la app también lo tapa |
| 41  | Al restaurar una copia, los parámetros de scrypt salían del propio archivo: uno manipulado con N enorme colgaba o cerraba la app                                              | Baja     | Corregido: solo se aceptan los de Hogarín (N entre 2¹⁰ y 2¹⁶, r = 8, p ≤ 2)                                                             |
| 42  | Las exportaciones (CSV o JSON con todos los datos del hogar) se quedaban en la caché del móvil                                                                                | Baja     | Corregido: se borran antes de cada exportación y al borrar los datos del móvil                                                          |
| 43  | Los avisos enseñaban con el móvil bloqueado la tarea, la habitación y quién pide qué                                                                                          | Baja     | Nuevo ajuste «En la pantalla bloqueada» (HU9.10): «Mostrar todo», «Sin nombres» o «No mostrar»                                          |
| 44  | La CI ponía el nombre de la rama dentro de un script (`${{ github.ref_name }}`)                                                                                               | Baja     | Corregido: pasa por una variable de entorno y nunca se ejecuta                                                                          |
| 45  | Una vulnerabilidad alta nueva en lo que va dentro del APK solo daba un aviso en la CI                                                                                         | Baja     | Corregido: ahora la para, como las críticas; las aceptadas siguen en la lista con su motivo                                             |

Revisado sin cambios:

- **Entradas de fuera**: enlaces `hogarin://` (solo tareas que existen; unirse pide confirmación),
  QR y códigos pegados (solo 32 caracteres hexadecimales), aviso de incidente (solo `https://`),
  enlace del grupo (solo WhatsApp, Telegram y Signal, en la app y en el servidor) y avisos push
  (sin contenido: solo «sincroniza»).
- **Exportación CSV**: sin fórmulas (una celda que empieza por `=`, `+`, `-` o `@` se escapa).
- **Copia de seguridad**: AES-256-GCM con clave scrypt del código de recuperación (~97 bits).
- **Página de descarga**: CSP con el hash de su único script, sin referrer, y la app se abre con
  `intent://` dirigido a su paquete (otra app no puede quedarse la invitación).
- **Servidor**: invitaciones de 128 bits que caducan a las 48 horas, 10 intentos de recuperación
  por hora, límites de envío, de hogares nuevos, de sugerencias y de avisos, y la lista cerrada
  de funciones que la app puede llamar (octava fase).
- **Dependencias**: ninguna alta nueva en lo que va dentro del APK.

## Décima fase (0.88.1)

Cadena de suministro, CI y funciones del servidor.

| #   | Hallazgo                                                                                                                                                                                            | Gravedad | Estado                                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 46  | `npm ci` ejecutaba los scripts de instalación de las dependencias, también en el trabajo que compila el APK con la clave de firma: una dependencia comprometida podía ejecutar código al instalarse | Media    | Corregido: `npm ci --ignore-scripts` en la CI. Ninguna dependencia instalada lo necesita (`@parcel/watcher` llega ya compilada); comprobado con las pruebas y el prebuild |
| 47  | Las funciones `avisar` y `sugerencia` devolvían a la app el mensaje de error de la base de datos                                                                                                    | Baja     | Corregido: mensajes genéricos; el detalle, solo en el registro de la función. Se aplica al desplegarlas (las funciones no las despliega la CI)                            |

Revisado sin cambios: los secretos de la CI solo llegan al paso que los usa y cada trabajo tiene
los permisos mínimos; los eventos de uso tienen formato fijo en el servidor (nombre, pantalla,
versión, tema…); el SQL local sin parámetros solo usa nombres de tabla de la propia app, nunca
del servidor; y lo que llega del servidor solo rellena columnas que existen en el móvil.

## Undécima fase (CI, sin cambios en la app)

| #   | Hallazgo                                                                                                                                                      | Gravedad | Estado                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 48  | No había análisis estático de seguridad: los fallos de patrón conocido (inyecciones, datos sin validar, workflows peligrosos) dependían de la revisión a mano | Baja     | Añadido `hogarin-codeql.yml`: CodeQL con las reglas ampliadas (las del análisis básico de GitHub, que ya estaba activo, y más) sobre la app, las funciones del servidor y los workflows, en cada cambio y cada lunes; para la CI si encuentra algo. Primera pasada: 0 avisos |

Revisado sin cambios: el manifiesto de Android generado. Solo la actividad principal se puede
abrir desde fuera (enlaces `hogarin://`, ya validados); los receptores de los widgets no; los
permisos que no se usan (micrófono, superposición, almacenamiento, imágenes, capturas) están
quitados, y las librerías no añaden permisos delicados (ubicación, contactos, teléfono).

## Duodécima fase (0.90.1, sin pasos manuales)

| #   | Hallazgo                                                                                                                                          | Gravedad | Estado                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 49  | Las tablas del hogar se podían leer directamente (con RLS) aunque la app nunca lo hace: una sesión del hogar se saltaba lo que filtra `sync_pull` | Baja     | Corregido: sin lectura directa de las tablas del hogar; todo llega por `sync_pull`, que comprueba la pertenencia. Solo queda `sync_events` (Realtime, con RLS). Las pruebas lo comprueban para cualquier tabla nueva |
| 50  | Ocultar la conexión (0.89) solo hacía que la app no enseñara la de los demás; el servidor se la seguía mandando                                   | Baja     | Corregido: `sync_pull` no manda el día de la conexión de las demás personas a quien oculta la suya                                                                                                                   |
| 51  | Ocultar la conexión se perdía si otra persona (un admin) editaba tu fila más tarde, y un valor raro hacía fallar el envío entero                  | Baja     | Corregido: se aplica aparte de «la última escritura gana», solo con 0 o 1 y solo en tu fila                                                                                                                          |

## Decimotercera fase (0.90.2, sin pasos manuales)

| #   | Hallazgo                                                                                                                                                                                                                                                                                                            | Gravedad | Estado                                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 52  | Las filas que crean funciones distintas de `sync_push` (aceptar una invitación, añadir una persona sin móvil, registrar o restaurar un hogar) guardaban la fecha de cambio tal cual: quien se uniera con una fecha del futuro ya no podía ser cambiado ni sacado del hogar, ni por un admin (gana el último cambio) | Media    | Corregido: un disparador en cada tabla sincronizada deja en ahora una fecha de más de un día en el futuro (o que no es una fecha), venga de donde venga, y la migración corrige las que ya hubiera. Las pruebas lo comprueban para cualquier tabla nueva |

Revisado sin cambios: las invitaciones (token de 128 bits guardado solo como hash, 48 horas, un
uso, máximo 20 por persona y hora) y el código de recuperación (al menos 20 letras y números,
10 intentos por hora y sesión).

## Decimocuarta fase (0.90.3, sin pasos manuales)

Primero se revisó esta documentación (ver «Cobertura» más abajo): no había un repaso por
categorías de vulnerabilidades habituales, y el resumen de «Lo que ya estaba bien» se había
quedado viejo. Después se probaron las categorías que faltaban, empezando por los datos que un
móvil del hogar puede mandar a los demás.

| #   | Hallazgo                                                                                                                                                                                                                                                                                                                                                                        | Gravedad | Estado                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 53  | Las fechas de las filas sincronizadas eran texto sin formato (el servidor solo pedía en las ausencias fin ≥ inicio, comparando texto). Una ausencia con el fin «zzzz» la mandaba cualquier persona del hogar (o una sesión robada) y dejaba la app colgada en un bucle sin fin en todos los móviles del hogar, también en versiones anteriores, sin poder abrirla para borrarla | Alta     | Corregido en las dos partes: el servidor exige AAAA-MM-DD (años 2000–2199) en cada columna de día y arregla las filas que ya estuvieran mal; la app no guarda filas con fechas mal formadas (del servidor o de una copia) y el cálculo de vacaciones ya no puede quedarse en bucle. Pruebas: la ausencia «zzzz» se rechaza y no cuelga; toda columna de día nueva debe tener su comprobación |
| 54  | `sync_push` y `sync_pull` no tenían límite: un móvil (o una sesión robada) podía llamarlas sin parar y, con cada envío, despertar a los demás móviles del hogar (batería, datos y carga del servidor)                                                                                                                                                                           | Media    | Corregido: 240 por minuto y persona cada una (la app hace muchas menos); la app lo explica y reintenta sola                                                                                                                                                                                                                                                                                  |
| 55  | El nombre y el color de una persona no se comprobaban en el servidor (hasta 4000 caracteres; color cualquiera)                                                                                                                                                                                                                                                                  | Baja     | Corregido: el nombre se recorta a 120 y un color que no es `#RRGGBB` pasa a uno válido, venga de donde venga                                                                                                                                                                                                                                                                                 |
| 56  | Documentación: sin repaso por categorías de vulnerabilidades y con un apartado desactualizado                                                                                                                                                                                                                                                                                   | Baja     | Corregido: apartado «Cobertura» y «Lo que ya estaba bien» al día                                                                                                                                                                                                                                                                                                                             |

## Decimoquinta fase (0.90.4): pruebas de rendimiento

Con un hogar en los límites del requisito no funcional (6 personas, 200 habitaciones, 3000
tareas, 200 rutinas y 100.000 registros); detalle en `docs/pruebas-de-requisitos.md`.

| #   | Hallazgo                                                                                                                                                                                                                                      | Gravedad | Estado                                                                                                                                                                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 57  | `sync_pull` devolvía el hogar entero en una respuesta (4,5 s y 68 MB con un hogar en los límites, cerca del límite de tiempo de Supabase): unirse a un hogar algo mayor fallaría siempre, y cualquiera del hogar podía pedirlo una y otra vez | Media    | Corregido: `sync_pull_page`, por páginas de 2000 filas (≤ 1,3 MB y ≤ 75 ms cada una) con índices por (hora, clave); `sync_pull` se queda para versiones anteriores. Prueba en la CI (`rendimiento.test.sh`) |
| 58  | Registros, saltos, peticiones, planes, ausencias, avisos y tareas de rutinas no tenían máximo por hogar: una persona del hogar (o una sesión robada) podía llenar la base de datos                                                            | Media    | Corregido: máximos por hogar (p. ej. 200.000 registros, 2000 ausencias) comprobados una vez por envío (16 ms con 100.000 registros)                                                                         |
| 59  | El máximo de 6 personas por hogar solo lo comprobaba la app                                                                                                                                                                                   | Baja     | Corregido: también el servidor                                                                                                                                                                              |

## Decimosexta fase (0.105): monitorización para quien opera

Decisiones MO1–MO5 (lienzo de Arquitectura y seguridad, 1.1); detalle en
[monitorización](monitorizacion.md). SonarQube Cloud en cada cambio; `server_health()` solo para
operadores y solo con cifras agregadas (prueba en `tests.sql`: sin ser operador, se rechaza); la
vigilancia diaria avisa de picos de errores, sugerencias sin correo y funciones que no responden
(pruebas en `vigilar.test.sh`); los avisos de Supabase, cada semana. Los registros públicos solo
llevan nombres de comprobaciones y de avisos. El token de Supabase de la revisión semanal puede
gestionar toda la cuenta: solo lo usa ese trabajo, sin código de terceros salvo `curl` y `jq`.

### Orden lógico de las tareas (0.105, lienzo de UX 49.1)

- `household_settings.task_order` (migración `20270415000000_orden_logico.sql`): solo ids de tareas
  (órdenes incluidos quitados y órdenes propios), sin textos. Lo cambia cualquiera del hogar, como el
  reparto acordado; RLS y `sync_push` como el resto de la fila. Restricción: un objeto JSON de 4000
  caracteres como mucho (el máximo de un texto por `guard_row`); la app guarda como mucho 20 de cada.
  Las versiones anteriores no envían la columna y no la borran (prueba SQL).

### Reto del hogar y juego (0.107, lienzo de UX 52.1)

- `household_settings.house_challenge` (migración `20270429000000_reto_hogar.sql`): solo
  `{"id","start"}` de un catálogo fijo, sin textos libres; la app descarta cualquier otro valor. Lo
  cambia cualquiera del hogar; RLS y `sync_push` como el resto de la fila. Restricción: objeto JSON
  de 200 caracteres como mucho. Las versiones anteriores no la borran (prueba SQL).
- La vitrina de trofeos, las fechas de los logros y el accesorio de Hogarín se guardan solo en el
  móvil (`local_settings`), no se sincronizan y no llevan datos de personas.
- Revisión de la 0.107 (RN1 B): la misma migración añade índices a las claves foráneas de las tablas
  que crecen (mensajes, peticiones, pasos, saltos, cambios del plan, gastos y avisos push; aviso 0001
  de Supabase). Los demás avisos de Supabase siguen siendo por diseño (tablas sin políticas a las
  que solo se llega por funciones, acceso anónimo) o se corrigen con `seguridad_13`. Dependencias:
  parches de Expo 58 y supabase-js (DP1 A), `npm audit` sin vulnerabilidades; las 5 alertas de
  Dependabot (`glob`, `minimatch`) son de la versión de `main` y ya están corregidas en esta.

## Decimoséptima fase (0.106.1, sin pasos manuales)

Repaso de lo que ha cambiado desde la decimosexta (mensajes del hogar, pagos compartidos, reportar
un error, orden lógico, herramientas repartidas), de las dependencias y de los avisos de seguridad
de Supabase.

| #   | Hallazgo                                                                                                                                                                                                                                | Gravedad | Estado                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| 60  | Cinco avisos nuevos de Dependabot y `npm audit` en `glob` (< 15.0.14) y `minimatch` (< 11.0.25): coincidencias de rutas mal filtradas y consumo de CPU con patrones preparados. Solo los usan Jest y Expo al compilar; no van en el APK | Baja     | Corregido: `overrides` a `glob` ^15.0.14 y `minimatch` ^11.0.33. `npm audit` vuelve a 0                    |
| 61  | `recovery_hash`, `require_user` y `synced_tables` no fijaban su `search_path` (aviso 0011 de Supabase). Nadie de fuera puede llamarlas, pero las usan funciones con permisos del dueño                                                  | Baja     | Corregido (migración `seguridad_13`). Prueba nueva: todas las funciones de `public` fijan su `search_path` |
| 62  | `rls_auto_enable()`, que crea Supabase para activar RLS en las tablas nuevas, tenía permisos del dueño y se podía llamar desde la API con sesión (aviso 0029). Fuera de su disparador falla sin hacer nada                              | Baja     | Corregido: sin permiso de ejecución para `anon` ni `authenticated`; el disparador sigue funcionando        |

Revisado sin cambios:

- **Resto de avisos de Supabase, esperados.** Son las tablas con RLS y sin políticas (sin acceso directo, solo por funciones), las funciones con permisos del dueño que llama la app (la lista permitida la vigilan las pruebas) y las políticas de lectura «para anónimos», que en realidad son para `authenticated` con `is_member()`, porque las sesiones de la app son anónimas. También las tablas de `cron`, que gestiona Supabase y no tienen permisos para `anon`, y la protección de contraseñas filtradas, que no aplica porque la app no usa contraseñas.
- **Mensajes del hogar.** Cada persona escribe solo como ella, nadie edita, se aceptan como mucho 20 por minuto y, con los mensajes apagados, no entra ninguno. Solo quien administra los enciende.
- **Enlaces que se abren.** El grupo del hogar solo con WhatsApp, Telegram o Signal por https, comprobado otra vez al leerlo. Los avisos de la app, solo https. Las guías abren una búsqueda de YouTube que monta la app.
- **Funciones de Edge.** Comprueban la sesión.
- **CI.** Todas las acciones fijadas por commit y con permisos mínimos.

## Decimoctava fase (0.111): varios dispositivos por persona

Revisión propia de «Tus dispositivos» (lienzo de UX 35, MD1 A), que cambia quién es quién en el
servidor. Cada dispositivo tiene su propio usuario anónimo; `members.user_id` sigue siendo el
principal y los demás van en `member_devices`.

| #   | Riesgo revisado                                                                        | Cómo queda                                                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 63  | Que alguien de fuera use un dispositivo para entrar como otra persona                  | La invitación de dispositivo solo la crea la propia persona (`create_device_invite` usa `my_member`), vale 10 minutos y una vez, y se guarda con su SHA-256 como las demás. Como mucho 5 dispositivos además del principal |
| 64  | Comprobaciones que miraban `members.user_id = auth.uid()` y dejarían fuera a la tablet | Todas pasan por `is_me` y `my_member` (17 funciones revisadas, ninguna política de tabla lo usaba). La migración comprueba las más sensibles en `schema_status`                                                            |
| 65  | Leer o cambiar la lista de dispositivos de otra persona                                | `member_devices` y `device_info` tienen RLS sin políticas y sin permisos: solo se usan con `my_devices` y `remove_device`, que solo dejan ver y quitar los propios. Pruebas: nadie quita dispositivos ajenos               |
| 66  | Que una tablet cambie el código de recuperación y deje sin él al móvil                 | El código sigue siendo del principal: `set_recovery` desde otro dispositivo no cambia nada (sin error, para las versiones anteriores de la app)                                                                            |
| 67  | Quitar el principal y quedarse sin ninguno                                             | El principal solo se quita desde otro dispositivo de la persona, que pasa a ser el principal. Sus tokens de avisos se borran                                                                                               |
| 68  | Avisos al dispositivo que hizo el cambio o a dispositivos de otro hogar                | `push_targets` excluye todos los dispositivos de quien avisa y solo mira tokens de personas del hogar                                                                                                                      |
| 69  | «Borrar mis datos» desde una tablet                                                    | Borra a la persona entera (como desde el móvil) y quita todos sus dispositivos                                                                                                                                             |

El identificador de sesión de la tablet solo lo recibe ella en su propia fila; las demás personas
siguen viendo el del principal (riesgo aceptado de la 0.88).

## Decimonovena fase (0.112): versión web

La misma app en el navegador (lienzo de UX 53, PL3 A y PL4 A), en GitHub Pages junto a la página
de descarga.

| #   | Riesgo revisado                            | Cómo queda                                                                                                                                                                                                                                   |
| --- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 70  | Scripts de fuera o inyectados en la página | Política de contenido en `index.html` y, como cabecera, desde el service worker: solo scripts propios (y WebAssembly para SQLite), conexiones solo a la propia web y a Supabase, sin formularios, sin `base` ni marcos. Sin scripts en línea |
| 71  | Cabeceras que GitHub Pages no deja poner   | `public/coi-sw.js` añade COOP, COEP, CORP y `nosniff` a lo que sirve la propia web, sin caché y sin tocar otras peticiones. El 404 de Pages conserva su propia política                                                                      |
| 72  | Redirecciones abiertas con «?ruta=»        | Solo se aceptan rutas de la app (letras, números, guiones y barras; nada de `//` ni de otro sitio), con `history.replaceState` en el mismo origen. Prueba en `src/web/__tests__`                                                             |
| 73  | Sin almacén cifrado en el navegador        | El código de recuperación y la sesión van en el almacenamiento local de la web, que solo lee este origen. Riesgo aceptado (abajo)                                                                                                            |
| 74  | Claves en la web                           | Solo la URL y la clave pública de Supabase, como en el APK; el servidor aplica las mismas reglas. Ningún secreto se compila en la web                                                                                                        |

### iOS (0.113)

- **Compilación en macOS** (`hogarin-ios.yml`): solo permiso de lectura, acciones fijadas por
  commit, sin secretos ni firma y sin scripts de instalación. No publica nada.
- **Web en el iPhone**: la misma que en el navegador (decimonovena fase). Al abrirse pide al
  navegador que no borre sus datos (`navigator.storage.persist`).

### Avisos web (0.114)

| #   | Riesgo revisado                                            | Cómo queda                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 75  | Que «avisar» mande peticiones a cualquier dirección (SSRF) | El servidor solo guarda direcciones https de Google, Mozilla, Apple y Microsoft (`web_push_endpoint_ok`) y la función lo vuelve a comprobar antes de enviar; las demás se borran. Pruebas en los dos lados |
| 76  | Contenido del hogar en servicios de avisos de terceros     | Los avisos van sin cuerpo: el servicio solo sabe que hay un aviso. El navegador enseña un texto fijo                                                                                                       |
| 77  | Clave privada VAPID                                        | Solo como secreto de la función en Supabase; se crea con `scripts/vapid.mjs` en el ordenador de quien opera. En la web y en el repositorio solo va la pública                                              |
| 78  | Leer las suscripciones de otras personas                   | Como los tokens de Android: `push_tokens` sin permisos para la app; cada dispositivo guarda solo el suyo con `set_push_token`                                                                              |

## Cobertura

Repaso por las categorías de OWASP MASVS (app móvil) y OWASP API Security Top 10 (servidor), con
dónde está cada cosa. Sirve para ver qué falta en cada fase.

| Categoría                                  | Estado                                                                                                                                                          | Dónde                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| MASVS-STORAGE · datos en el móvil          | Base de datos privada de la app; copia de Android solo cifrada; exportaciones fuera de la caché; registro sin secretos; nada en el portapapeles                 | 9, 11, 42                          |
| MASVS-CRYPTO                               | AES-256-GCM con scrypt (parámetros fijos); códigos e invitaciones con aleatoriedad criptográfica; `Math.random` solo en animaciones                             | 41                                 |
| MASVS-AUTH                                 | Sesión anónima por móvil; código de recuperación de ~97 bits con 10 intentos por hora; invitaciones de un uso y 48 h                                            | 2, 40                              |
| MASVS-NETWORK                              | Solo HTTPS (la URL `http://` se rechaza); sin tráfico en claro en la versión publicada                                                                          | 20                                 |
| MASVS-PLATFORM                             | Enlaces `hogarin://` validados; receptores de los widgets no exportados; avisos con la pantalla bloqueada configurables; sin WebView                            | 24, 43                             |
| MASVS-CODE · datos de fuera y dependencias | Fechas validadas al llegar (servidor, copia); límites de texto; auditoría de dependencias en la CI; CodeQL                                                      | 13, 18, 30, 45, 48, 53             |
| MASVS-RESILIENCE                           | No aplica (sin secretos en la app que proteger; la seguridad está en el servidor)                                                                               | —                                  |
| API1 · acceso a objetos de otro            | Pertenencia comprobada en cada función; claves ajenas del mismo hogar; sin lectura directa                                                                      | 6, 38, 49                          |
| API2 · autenticación                       | Sin sesión no se llama a nada; funciones de Edge comprueban la sesión                                                                                           | 39                                 |
| API3 · propiedades                         | Personas y hogar solo los cambia quien puede; ocultar la conexión solo cada cual; fechas del futuro recortadas                                                  | 1, 4, 5, 51, 52                    |
| API4 · consumo sin límite                  | Tamaño de envío, filas por hogar (todas las tablas que crecen), personas, invitaciones, avisos, hogares nuevos, sincronizaciones por minuto, bajada por páginas | 14, 15, 16, 22, 33, 54, 57, 58, 59 |
| API5 · funciones de otro rol               | Solo admins sacan personas; solo quien creó el hogar lo borra; operadores aparte                                                                                | 1, 4                               |
| API6 · flujos de negocio                   | Invitaciones y recuperación con límite; «Nuevo móvil» solo para uno mismo o un admin                                                                            | 2, 7                               |
| API7 · SSRF                                | No aplica: el servidor no pide URLs que mande la app                                                                                                            | —                                  |
| API8 · configuración                       | `search_path` fijo; permisos mínimos de funciones; errores genéricos; CI con permisos mínimos                                                                   | 8, 12, 39, 47                      |
| API9 · inventario                          | Lista de funciones permitidas vigilada por las pruebas; `schema_status` conoce cada migración                                                                   | 39                                 |
| API10 · servicios de terceros              | Firebase solo recibe «hay cambios»; Resend, texto plano                                                                                                         | 23, 43                             |

## Riesgos aceptados

- **Usuarios anónimos**: cualquiera puede crear una sesión. Sin un hogar no ve ni cambia nada;
  Supabase limita las altas por IP. Si hiciera falta, se puede activar un CAPTCHA.
- **Límite de intentos del código por usuario**: alguien podría crear usuarios nuevos para
  saltárselo, pero el código tiene ~97 bits: probarlos todos es inviable.
- **Avisos push**: alguien del hogar podría llamar a `avisar` muchas veces. Los avisos no llevan
  contenido (solo «sincroniza») y solo llegan a su propio hogar.
- **Personas del mismo hogar**: se confía en ellas para las tareas y los registros (las pueden
  cambiar todas); los límites de arriba solo impiden quitar a otra persona su acceso.
- ~~`domutils` / `css-select` (altas, vía `react-native-svg`)~~: arregladas el 29-12-2026 con
  `overrides` (ver §13); ya no hay ninguna aceptada y la CI se para con cualquier alta.
- **Identificador de sesión de cada persona** (0.88): las demás personas del hogar lo ven en su
  fila. No sirve para entrar como ella, y quitarlo cambiaría cómo se sincroniza.
- **Datos en el navegador** (0.112): la base de datos, la sesión y el código de recuperación de
  la versión web van sin cifrar en el almacenamiento del navegador, que solo lee este origen
  (`lopezmartinjosedaniel.github.io`, compartido con otras páginas de la misma cuenta de GitHub,
  todas propias). Quien use el ordenador con la misma cuenta del sistema podría leerlos. Se
  explica en la ayuda; para un ordenador compartido, mejor no usar la web.
- **Capturas de pantalla**: la app no las bloquea (tampoco en el código de recuperación), porque
  guardar una captura del código es una forma legítima de no perderlo.
- **Móviles sin conexión más de 90 días.** Lo que se borró definitivamente en el servidor
  mientras tanto se queda en ese móvil, ya marcado como borrado si llegó a sincronizarse antes.
