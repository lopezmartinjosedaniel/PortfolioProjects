# Guía paso a paso para compartir Hogarín

Todo lo que necesita tus cuentas, en orden, con cada clic. Lo que va en **negrita** es lo que se
pulsa o se escribe. Los nombres de los menús pueden cambiar un poco con el tiempo: si no encuentras
uno, búscalo con la lupa de esa página.

Reglas para todos los pasos:

- Las claves, contraseñas y archivos JSON **nunca** se pegan en un chat, un correo ni un documento
  del repositorio. Solo en los sitios que dice cada paso.
- «Variable» (GitHub) = dato público. «Secret» (GitHub o Supabase) = dato secreto.
- Cuando un paso diga «Avisa a Claude», escribe en la sesión qué has terminado y Claude publica lo
  que haga falta.

**Dónde se guardan las cosas en GitHub.** Abre
`https://github.com/lopezmartinjosedaniel/PortfolioProjects`. Pulsa **Settings**: es la última
pestaña de la fila de arriba, con una rueda dentada; si no la ves, está en el menú **···**. En la
columna de la izquierda, despliega **Secrets and variables** y pulsa **Actions**. Verás dos
pestañas:

- **Secrets**: para lo secreto. Se añade con **New repository secret**.
- **Variables**: para lo público. Se añade con **New repository variable**.

En las dos, pones el nombre en **Name**, el valor en **Secret** o en **Value**, y pulsas **Add
secret** o **Add variable**.

**Dónde se guardan las cosas en Supabase.** Abre `https://supabase.com/dashboard` y entra en el
proyecto de Hogarín. En la barra de la izquierda, pulsa **Edge Functions** (el icono de rayo). Arriba
verás **Functions** y **Secrets**.

---

## Fase 1 · Antes de compartir (imprescindible)

### Paso 1 · Clave de firma propia (unos 20 minutos)

Hoy el APK va firmado con una clave de pruebas que es pública. Cualquiera podría firmar una app
falsa que el móvil aceptaría como actualización de Hogarín.

**1.1 · Prepara tu móvil**

1. Abre Hogarín y ve a **Ajustes › Sincronización** (usa el índice de arriba). Pulsa **Sincronizar
   ahora** y espera a que diga que está al día.
2. Ve a **Ajustes › Seguridad › Código de recuperación** y apúntalo en papel o en tu gestor de
   contraseñas. Lo necesitarás en el paso 1.6.

**1.2 · Instala Java, si no lo tienes**

1. Abre una terminal:
   - **Windows:** botón Inicio, escribe **PowerShell** y ábrelo.
   - **macOS:** Spotlight (⌘ + espacio), escribe **Terminal**.
   - **Linux:** tu terminal.
2. Escribe `keytool -help` y pulsa Intro.
   - Si sale una lista de opciones, ya lo tienes: salta a 1.3.
   - Si dice que no encuentra el comando, ve a `https://adoptium.net`, descarga **Temurin JDK** (la
     versión LTS de tu sistema), instálalo con las opciones por defecto, cierra la terminal, ábrela
     otra vez y repite `keytool -help`.

**1.3 · Crea la clave**

1. En la terminal, ve a una carpeta tuya que no sea la del repositorio. Por ejemplo, el Escritorio:
   `cd Desktop` (en Windows también vale `cd $HOME\Desktop`).
2. Copia y ejecuta:
   ```sh
   keytool -genkeypair -v -keystore hogarin.jks -alias hogarin -keyalg RSA -keysize 4096 -validity 10000
   ```
3. Te pregunta:
   - **Contraseña del almacén:** invéntate una larga, de 16 caracteres o más. Mientras escribes no
     se ve nada: es normal. Te la pide dos veces.
   - **Nombre y apellidos:** escribe `Hogarin`.
   - **Unidad, organización, ciudad, provincia, código de país:** pulsa Intro en cada una para
     dejarlas vacías, o pon `ES` en el país.
   - **¿Es correcto?:** escribe `sí` (o `yes`) y pulsa Intro.
   - Si pregunta por otra contraseña para la clave, pulsa Intro para usar la misma.
4. En la carpeta aparece **hogarin.jks**.

**1.4 · Guarda la clave en dos sitios**

1. Copia **hogarin.jks** y la contraseña en tu gestor de contraseñas, como archivo adjunto y nota.
2. Haz una segunda copia en un disco externo o en un pendrive que guardes aparte.
3. **Si pierdes el archivo o la contraseña, nunca más podrás actualizar Hogarín** en los móviles
   donde esté instalada.

**1.5 · Súbela a GitHub como secretos**

1. Convierte la clave a texto. En la misma terminal y la misma carpeta:
   - **macOS:** `base64 -i hogarin.jks -o hogarin.jks.b64`
   - **Linux:** `base64 -w0 hogarin.jks > hogarin.jks.b64`
   - **Windows (PowerShell):**
     ```powershell
     [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\hogarin.jks")) | Out-File -Encoding ascii hogarin.jks.b64
     ```
2. Abre **hogarin.jks.b64** con el Bloc de notas o TextEdit. Es una sola línea muy larga.
   Selecciónalo todo (Ctrl + A o ⌘ + A) y cópialo.
3. En GitHub › Settings › Secrets and variables › Actions › pestaña **Secrets**, crea estos
   secretos con **New repository secret**, uno a uno:

   | Name                        | Valor                                                                            |
   | --------------------------- | -------------------------------------------------------------------------------- |
   | `ANDROID_KEYSTORE_BASE64`   | lo que copiaste de `hogarin.jks.b64`                                             |
   | `ANDROID_KEYSTORE_PASSWORD` | la contraseña del almacén                                                        |
   | `ANDROID_KEY_ALIAS`         | `hogarin`                                                                        |
   | `ANDROID_KEY_PASSWORD`      | solo si en 1.3 pusiste una contraseña distinta para la clave; si no, no lo crees |

4. Borra **hogarin.jks.b64** del ordenador y vacía la papelera. El `.jks` guardado en 1.4 es
   suficiente.
5. **Avisa a Claude:** «Ya están los secretos de la firma». Claude genera un APK nuevo y comprueba
   en la CI que sale «Firma con la clave propia».

**1.6 · Cambia tu móvil a la app firmada**

El móvil no deja instalar la versión con la clave nueva encima de la antigua: hay que desinstalar
primero.

1. Cuando Claude confirme que el APK está publicado, mantén pulsado el icono de Hogarín y pulsa
   **Desinstalar**. En algunos móviles se hace desde **Ajustes › Aplicaciones › Hogarín ›
   Desinstalar**.
2. Abre la página de descarga (`https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/`),
   pulsa **Descargar para Android** e instala el APK. Si el móvil lo pide, permite «instalar apps de esta
   fuente» para el navegador.
3. Abre Hogarín y pulsa **Recuperar mi hogar**. Escribe el código del paso 1.1 y pulsa **Recuperar
   mi hogar**.
4. Comprueba que están tus tareas y tu hogar. Si tienes una tablet u otro dispositivo, repite 1–2 en
   él y añádelo otra vez desde **Hogar** › toca tu nombre («(tú)») › **Tus dispositivos › Añadir otro dispositivo**.

### Paso 2 · Contacto de privacidad (5 minutos)

Las páginas de privacidad y de borrado de datos tienen que decir a quién escribir.

1. Crea un correo solo para Hogarín, por ejemplo una cuenta nueva de Gmail o Proton Mail. Así no
   expones tu correo personal.
2. En GitHub › Settings › Secrets and variables › Actions › pestaña **Variables** › **New
   repository variable**:
   - **Name:** `HOGARIN_CONTACTO`
   - **Value:** el correo nuevo
   - **Add variable**
3. Aparece en las páginas con la siguiente publicación. Basta con hacerlo antes del paso 1.5, para
   que salga con el APK firmado.

### Paso 3 · Contratos de tratamiento de datos (10 minutos)

Con personas reales, cada servicio que guarda sus datos tiene que tener firmado un contrato de
encargo del tratamiento (DPA).

**Supabase (obligatorio):**

Hecho el 01-01-2027. Supabase incorpora su DPA a sus condiciones de servicio, así que no hay que
firmar nada: «No separate signed DPA is needed». Para tener la copia:

1. En `https://supabase.com/dashboard`, pulsa arriba a la izquierda el nombre de tu
   **organización** (no el del proyecto) › **Settings** › **Legal Documents** (apartado
   «Compliance»).
2. En **Data Processing Addendum (DPA)**, pulsa **View DPA** y guárdalo en PDF (Ctrl + P o ⌘ + P ›
   «Guardar como PDF»).
3. En **Transfer Impact Assessment (TIA)**, pulsa **View TIA in Trust Center** y descárgalo.
4. Guarda los dos PDF fuera del repositorio y anótalos en el registro de actividades (paso 4).
   SOC 2, ISO 27001 y HIPAA no hacen falta.

**Firebase (solo si haces el paso 6):** en `https://console.firebase.google.com`, abre el proyecto
› rueda dentada › **Configuración del proyecto** › pestaña **Privacidad** (o «Privacy»). En
**Términos de tratamiento de datos**, pulsa **Revisar y aceptar**.

**Resend (solo si haces el paso 8):** su DPA forma parte de las condiciones que aceptas al crear la
cuenta. Descárgalo desde el apartado legal de su web y guárdalo con los otros.

### Paso 4 · Registro de actividades (15 minutos)

1. Abre en GitHub `home-task-planner/docs/publicacion/registro-de-actividades.md` y pulsa
   **Download raw file** (el icono de descarga), o copia el texto.
2. En tu ordenador, completa los huecos entre corchetes: responsable (tu nombre o el de quien
   publica), dirección y contacto (el correo del paso 2).
3. Guárdalo en tu ordenador o tu nube privada, **no** en el repositorio, porque es público. Es un
   documento que tienes que poder enseñar si la AEPD te lo pide.

### Paso 5 · Que Supabase no se pause (2 minutos)

1. En `https://supabase.com/dashboard`, organización › **Billing**. Mira en qué plan estás.
2. En el plan gratuito, un proyecto sin uso durante unos días se pausa: la app deja de sincronizar
   hasta que lo reactivas.
3. Mientras haya pocas personas, entra en el panel una vez por semana. Si ves **Paused**, pulsa
   **Restore project**. Si va a usarla mucha gente, valora el plan de pago.

---

## Fase 2 · Muy recomendable

### Paso 6 · Avisos al momento en Android (30 minutos)

Sin esto, cada persona ve los cambios de las demás solo al abrir la app. Con esto, le llegan en
segundos aunque la tenga cerrada.

**6.1 · Crea el proyecto de Firebase**

1. Abre `https://console.firebase.google.com` con una cuenta de Google. Vale la del paso 2.
2. Pulsa **Crear un proyecto** (o **Añadir proyecto**). Nombre: `Hogarin`. **Continuar**.
3. En Google Analytics, **desactívalo**. Pulsa **Crear proyecto** y, al terminar, **Continuar**.

**6.2 · Añade la app Android**

1. En la página del proyecto, pulsa el icono de **Android**; si no lo ves, **Añadir app › Android**.
2. **Nombre del paquete de Android:** `app.hogarin` (exactamente así). Apodo: `Hogarín`. Deja el
   SHA-1 vacío. Pulsa **Registrar app**.
3. Pulsa **Descargar google-services.json**. Pulsa **Siguiente** hasta el final y **Ir a la
   consola**; esos pasos son para otro tipo de proyecto y no hacen falta.

**6.3 · Pon `google-services.json` en GitHub (es público)**

1. Abre `google-services.json` con el Bloc de notas o TextEdit, selecciónalo todo y cópialo.
2. En GitHub › Settings › Secrets and variables › Actions › pestaña **Variables** › **New
   repository variable**:
   - **Name:** `GOOGLE_SERVICES_JSON`
   - **Value:** el contenido entero
   - **Add variable**

**6.4 · Genera la clave del servidor (es secreta)**

1. En Firebase, pulsa la rueda dentada › **Configuración del proyecto** › pestaña **Cuentas de
   servicio**.
2. Pulsa **Generar nueva clave privada** y confirma con **Generar clave**. Se descarga un archivo
   `.json`. **Es secreto.**

**6.5 · Crea la función `avisar` en Supabase**

1. En el repositorio de GitHub, abre la carpeta `home-task-planner/supabase/functions/avisar/`.
   Tendrás que copiar tres archivos: **index.ts**, **fcm.ts** y **webpush.ts**. Para cada uno,
   ábrelo y pulsa el icono **Copy raw file** (dos cuadraditos, arriba a la derecha del archivo).
2. En Supabase › **Edge Functions** › **Functions**, pulsa **Deploy a new function** › **Via
   Editor**.
3. Arriba, cambia el nombre de la función a `avisar`.
4. El editor trae un archivo `index.ts` de ejemplo: borra todo su contenido y pega el `index.ts` del
   repositorio.
5. Pulsa **Add file** (o el **+** junto a los archivos), llámalo `fcm.ts` y pega su contenido.
   Repite con `webpush.ts`.
6. Comprueba que **Verify JWT** (o «Enforce JWT verification») está **activado**.
7. Pulsa **Deploy function** y espera a que diga que está desplegada.

**6.6 · Guarda la clave en Supabase**

1. Abre con el Bloc de notas el `.json` del paso 6.4, selecciónalo todo y cópialo.
2. En Supabase › **Edge Functions** › **Secrets** › **Add new secret**:
   - **Name:** `FIREBASE_SERVICE_ACCOUNT`
   - **Value:** el contenido entero
   - **Save**
3. Borra el `.json` del ordenador y vacía la papelera.

**6.7 · Publicar y comprobar**

1. **Avisa a Claude:** «Firebase listo». Genera un APK nuevo con los avisos.
2. Instálalo encima del que tengas (ya con la clave propia, no hay que desinstalar). Ábrelo una vez.
3. Pide a otra persona del hogar que marque una tarea: te debería llegar el aviso en segundos.
4. **Xiaomi, Redmi y POCO:** Ajustes › Aplicaciones › Administrar aplicaciones › Hogarín › activa
   **Inicio automático**, y en **Ahorro de batería** elige **Sin restricciones**.

### Paso 7 · Avisos en la versión web (10 minutos)

Necesita que la función `avisar` del paso 6.5 esté desplegada. Sirve también sin Firebase.

1. En tu ordenador, abre una terminal en la carpeta donde tengas el repositorio clonado. Si no lo
   tienes, descarga solo `home-task-planner/scripts/vapid.mjs` desde GitHub y guárdalo en una
   carpeta.
2. Necesitas Node.js 20 o superior: escribe `node -v`. Si no lo tienes, instálalo desde
   `https://nodejs.org` (versión LTS).
3. Ejecuta `node home-task-planner/scripts/vapid.mjs`, o `node vapid.mjs` si descargaste solo el
   archivo. Salen dos líneas:
   `VAPID_PUBLIC_KEY=…` y `VAPID_PRIVATE_KEY=…`.
4. En GitHub › Settings › Secrets and variables › Actions › pestaña **Variables** › **New
   repository variable**: **Name** `VAPID_PUBLIC_KEY`, **Value** lo que va después del `=` de la
   primera línea.
5. En Supabase › **Edge Functions** › **Secrets** › **Add new secret**, añade los dos:
   - `VAPID_PUBLIC_KEY`: lo de la primera línea, después del `=`.
   - `VAPID_PRIVATE_KEY`: lo de la segunda línea, después del `=`. **Solo aquí**, en ningún otro
     sitio.
6. Cierra la terminal; no guardes esas líneas en ningún archivo.
7. **Avisa a Claude:** «VAPID listo». Publica la web de nuevo.
8. Para comprobarlo, en la web ve a **Ajustes › Avisos en este navegador › Activar avisos** y acepta
   el permiso del navegador. En el iPhone, primero añade Hogarín a la pantalla de inicio desde
   Safari (**Compartir › Añadir a pantalla de inicio**) y ábrela desde el icono.

### Paso 8 · Sugerencias y errores por correo (20 minutos)

Sin esto, los «Reportar un error» y las sugerencias se guardan en el servidor pero no te avisa
nadie.

**8.1 · Cuenta de Resend**

1. Abre `https://resend.com` y pulsa **Sign up**. Usa el correo del paso 2.
2. Confirma el correo desde el mensaje que te envían.
3. En el panel, menú **API Keys** › **Create API Key**. Nombre: `Hogarin`. Permiso: **Sending
   access**. **Add**.
4. Copia la clave, que empieza por `re_`. Solo se enseña una vez: pégala directamente en el paso
   8.3.

**8.2 · Crea la función `sugerencia` en Supabase**

1. En GitHub, abre `home-task-planner/supabase/functions/sugerencia/`. Son dos archivos:
   **index.ts** y **email.ts**.
2. En Supabase › **Edge Functions** › **Functions** › **Deploy a new function** › **Via Editor**.
3. Nombre: `sugerencia`. Borra el ejemplo y pega `index.ts`. Con **Add file**, crea `email.ts` y
   pega su contenido.
4. **Verify JWT** activado. Pulsa **Deploy function**.

**8.3 · Secretos de la función**

En Supabase › **Edge Functions** › **Secrets** › **Add new secret**:

| Name               | Valor                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `RESEND_API_KEY`   | la clave `re_…` del paso 8.1                                                                                                               |
| `SUGERENCIAS_PARA` | el correo con el que creaste la cuenta de Resend. Sin dominio propio, Resend solo deja enviar a ese correo                                 |
| `SUGERENCIAS_DE`   | **no lo crees** salvo que verifiques un dominio propio en Resend (menú **Domains**); entonces, por ejemplo `Hogarín <avisos@tudominio.es>` |

**8.4 · Compruébalo**

1. En la app: **Ajustes › Ayuda › Reportar un error**. Escribe «Prueba» y envíalo.
2. Después, **Ajustes › Ayuda › Enviar una sugerencia** con otra prueba.
3. En unos minutos te deberían llegar dos correos. Si no llegan, mira la carpeta de spam y luego,
   en Supabase, **Edge Functions › sugerencia › Logs**.

### Paso 9 · Monitorización (opcional, 10 minutos)

Sirve para que la CI te avise si el servidor o las funciones fallan.

**9.1 · SonarQube Cloud (calidad del código)**

1. Abre `https://sonarcloud.io` y entra con **GitHub**.
2. Arriba a la derecha, tu avatar › **My Account** › pestaña **Security**.
3. En **Generate Tokens**, escribe `Hogarin` y pulsa **Generate**. Copia el token.
4. En GitHub › pestaña **Secrets** › **New repository secret**: **Name** `SONAR_TOKEN`, **Secret**
   el token.

**9.2 · Token de Supabase (vigilar el servidor)**

1. En `https://supabase.com/dashboard`, arriba a la derecha tu avatar › **Account preferences** ›
   **Access Tokens** › **Generate new token**. Nombre: `Hogarin CI`. Copia el token.
2. En GitHub › pestaña **Secrets** › **New repository secret**: **Name** `SUPABASE_ACCESS_TOKEN`.

---

## Fase 3 · Pruébala tú antes de invitar (1–2 días de uso)

### Paso 10 · Recorrido en tu móvil

1. Abre en GitHub `home-task-planner/docs/pruebas-moviles.md`.
2. Haz como mínimo las secciones **0 a 5 ter** y las nuevas, de la **5.136 a la 5.150**. Marca lo
   que falle y cuéntaselo a Claude con el número de la prueba.
3. Prueba también:
   - **El widget con la app cerrada:** añade el widget «Hoy», cierra Hogarín desde la multitarea y
     marca una tarea desde el widget.
   - **TalkBack:** Ajustes del móvil › Accesibilidad › **TalkBack** › activar. Recorre Hoy y marca
     una tarea. Desactívalo con el mismo camino.
   - **Letra grande:** Ajustes del móvil › Pantalla › **Tamaño de fuente** al máximo. Revisa que
     nada se corte.
   - **Otro dispositivo:** en Hogarín, **Hogar** › toca tu nombre › **Tus dispositivos › Añadir otro dispositivo** y escanea el
     QR con una tablet o ábrelo en el ordenador.

### Paso 11 · Versión web

1. En el ordenador, abre la página de descarga y pulsa **Usar en el navegador**.
2. Si tienes un iPhone o un iPad: abre la página en **Safari**, pulsa **Compartir** › **Añadir a
   pantalla de inicio** y ábrela desde el icono.

---

## Fase 4 · Compartirla

### Paso 12 · Cambiar la forma de publicar

Escribe a Claude: «Vamos a abrir a más personas». A partir de ahí, los cambios se revisan en
`develop` antes de llegar a `main` y al APK, en vez de publicarse solos.

### Paso 13 · Invitar

1. Elige entre 5 y 12 personas, mejor hogares enteros y variados. Sugerencias en
   [prueba con conocidos](../prueba-con-conocidos.md) § 2.
2. Envíales el mensaje de la § 3 de esa misma guía, con el enlace
   `https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/probar/`.
3. Cada hogar: una persona crea el hogar y, desde **Hogar › Invitar a alguien**, envía la invitación al resto.

### Paso 14 · Seguimiento (14 días)

- **Día 1:** pregunta si han podido instalarla y crear el hogar.
- **Día 3–4:** «¿Qué tal? ¿Te llegan los avisos? ¿Usas el widget?».
- **Día 14:** las preguntas finales de la § 5 de la guía.
- Apunta cada problema en una hoja: persona (P1, P2…), qué pasó, versión (Ajustes › Versión) y
  gravedad (crítica, grave, leve). Pásaselos a Claude.

---

## Fase 5 · Más adelante (solo si das el salto)

- **Google Play:**
  1. En `https://play.google.com/console`, crea la cuenta de desarrollador (pago único de 25 $) y
     verifica tu identidad.
  2. Antes de publicar, consulta la marca en `https://www.oepm.es` (Localizador de marcas) y
     `https://euipo.europa.eu` (eSearch plus).
  3. Crea la app, sube la ficha de `docs/marketing/` y rellena el formulario de seguridad de datos
     con `docs/publicacion/seguridad-de-los-datos.md`.
  4. Haz la **prueba cerrada**: 12 personas durante 14 días. Pueden ser las de la fase 4. Pide a
     Claude que prepare el paquete para Play (AAB).
- **iPhone nativo:** cuenta de Apple Developer (99 $ al año) en `https://developer.apple.com`.
  Luego pide a Claude que prepare TestFlight.
- **Traducciones:** según [el plan](../i18n/plan-traducciones.md).

## Resumen de qué va en cada sitio

| Dato                        | Dónde                    | Tipo                                   |
| --------------------------- | ------------------------ | -------------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | GitHub                   | Secret                                 |
| `ANDROID_KEYSTORE_PASSWORD` | GitHub                   | Secret                                 |
| `ANDROID_KEY_ALIAS`         | GitHub                   | Secret                                 |
| `ANDROID_KEY_PASSWORD`      | GitHub (solo si es otra) | Secret                                 |
| `HOGARIN_CONTACTO`          | GitHub                   | Variable                               |
| `GOOGLE_SERVICES_JSON`      | GitHub                   | Variable                               |
| `VAPID_PUBLIC_KEY`          | GitHub **y** Supabase    | Variable en GitHub, Secret en Supabase |
| `VAPID_PRIVATE_KEY`         | Supabase                 | Secret                                 |
| `FIREBASE_SERVICE_ACCOUNT`  | Supabase                 | Secret                                 |
| `RESEND_API_KEY`            | Supabase                 | Secret                                 |
| `SUGERENCIAS_PARA`          | Supabase                 | Secret                                 |
| `SONAR_TOKEN`               | GitHub                   | Secret                                 |
| `SUPABASE_ACCESS_TOKEN`     | GitHub                   | Secret                                 |
