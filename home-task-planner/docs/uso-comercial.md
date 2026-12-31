# Uso comercial: qué supondría

Revisión de la 0.90.4 (28-12-2026) a partir de toda la documentación: arquitectura, pruebas de
requisitos, seguridad, cumplimiento, publicación y mercado. «Comercial» aquí es cualquier caso en
que Hogarín se ofrece a gente de fuera y se ingresa algo (apoyo voluntario, «Plus» o suscripción;
decisión M2 de [mercado y monetización](marketing/mercado-y-monetizacion.md)). Las cifras de
proveedores son las publicadas a finales de 2026: **confírmalas en sus páginas antes de decidir**.

## 1. Servidores y costes

Qué gasta cada hogar (medido con un hogar en los límites, `docs/pruebas-de-requisitos.md`):

| Recurso             | Por hogar normal (≈4 personas, 80 tareas, 12 hechas al día)                                           | Hogar en los límites           |
| ------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------ |
| Base de datos       | ≈ 3 MB por año de historial (≈ 600 B por registro con índices)                                        | 71 MB (100.000 registros)      |
| Usuarios (MAU)      | 1 por móvil (la sesión anónima cuenta como usuario)                                                   | 6                              |
| Tráfico de salida   | ≈ 3–5 MB al mes por móvil (sincroniza cada 5 min con la app abierta, más los cambios); unirse: 1–5 MB | Unirse: ≈ 70 MB en 102 páginas |
| Conexiones Realtime | 1 por móvil con la app abierta                                                                        | 6                              |
| Edge «avisar»       | 1 llamada por subida con cambios (≈ 20 al día por hogar)                                              | —                              |

| Proveedor            | Gratis                                                                                 | Hasta dónde llega                                        | Siguiente paso                                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase             | 500 MB, 5 GB de salida, 50.000 MAU; **se pausa tras 7 días sin uso y no tiene copias** | Unos cientos de hogares activos (el límite es la salida) | **Pro, 25 USD/mes**: 8 GB, 250 GB de salida, 100.000 MAU, copias diarias de 7 días; luego pago por uso (tope de gasto activado por defecto) |
| Firebase (avisos)    | Gratis sin límite práctico                                                             | —                                                        | —                                                                                                                                           |
| Resend (sugerencias) | 3000 correos al mes                                                                    | Sobra                                                    | —                                                                                                                                           |
| GitHub (CI, página)  | Gratis en un repositorio público                                                       | —                                                        | Si el repositorio pasa a privado, minutos de CI de pago                                                                                     |
| Google Play          | 25 USD una vez                                                                         | —                                                        | Comisión de Play sobre lo que se cobre                                                                                                      |

**Conclusión.** Un uso comercial real necesita **Supabase Pro desde el primer día**: el plan
gratuito se pausa y no guarda copias. Con Pro, el coste es casi fijo (25–40 USD al mes) hasta unos
**10.000 hogares**. El primer límite que se alcanzaría serían las conexiones Realtime simultáneas y
la potencia de la base de datos, no el espacio: cada hogar ocupa poco.

## 2. Rendimiento

- **Probado:** un hogar en los límites, en la app y en el servidor (CI, en cada cambio). Hoy con
  3000 tareas en 82 ms; sincronizar sin cambios en 7 ms; unirse por páginas de ≤ 1,3 MB.
- **Probado (0.90.5): muchos hogares a la vez.** 1000 hogares y 3000 sesiones con 32 conexiones
  simultáneas (`supabase/tests/carga.test.sh`, en la CI): unas 1600 sincronizaciones por segundo
  sin errores, el 95 % en menos de 35 ms, en un ordenador de 4 núcleos. Un móvil sincroniza cada
  5 minutos: equivale a cientos de miles de móviles abiertos. La base de datos más pequeña de
  Supabase Pro tiene menos potencia; aun con una cuarta parte, sobran decenas de miles.
- **Sin probar en un móvil real:** el móvil puede ir 5–10 veces más lento que el ordenador de
  pruebas (D1 y D8 de [pendientes](pendientes.md)), y Android 7 con un móvil de gama baja aún más.

## 3. Seguridad

Lo que ya hay: 59 hallazgos corregidos en 15 fases, cubriendo OWASP MASVS L1 y API Top 10
([seguridad](seguridad.md)); RLS y funciones con permisos mínimos; límites por hogar y por minuto;
registros sin datos personales; copias cifradas y restauración probada cada semana; SBOM,
auditoría de dependencias, CodeQL y `SECURITY.md`.

Lo que pediría un uso comercial:

| #   | Qué                                                                                              | Por qué                                                                                     | Manual                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | **Auditoría o pentest externo**                                                                  | Todas las revisiones han sido internas                                                      | Sí (coste)                                                                                                                                                  |
| S2  | **CAPTCHA invisible al crear la sesión anónima** (Turnstile o hCaptcha, que Supabase admite)     | Un bot puede crear miles de usuarios: cuentan como MAU y se pagan («denegación de cartera») | Decidido (CP1): solo si la vigilancia ve abuso. La vigilancia diaria avisa si se disparan las sesiones nuevas                                               |
| S3  | **Informe de fallos**                                                                            | Enterarse de los cierres inesperados en móviles ajenos                                      | **Ya existía**: los errores y cierres de la app se envían con el permiso de «datos de uso» (0.70). Los cierres nativos los dará la consola de Play (gratis) |
| S4  | **Alertas del servidor**                                                                         | Enterarse sin mirar                                                                         | **Hecho (0.90.5, ampliado en 0.105)**: `supabase/vigilar.sh` cada día; en rojo, GitHub avisa por correo. Ver [monitorización](monitorizacion.md)            |
| S5  | **Entorno de pruebas**                                                                           | La CI aplicaba las migraciones directamente en producción                                   | **Hecho (0.90.5) sin otro proyecto**: `supabase/ensayo.sh` las aplica antes en una copia local con los datos del servidor; si fallan, no se toca            |
| S6  | Clave de firma propia y Play App Signing                                                         | Ya pendiente                                                                                | Sí                                                                                                                                                          |
| S7  | 2FA en GitHub, Supabase, Google y Play; quién más tiene acceso si quien mantiene la app no puede | Una sola persona lo controla todo                                                           | Sí                                                                                                                                                          |
| S8  | Play Integrity (rechazar apps modificadas)                                                       | Opcional (MASVS L2)                                                                         | Configuración                                                                                                                                               |

## 4. Normativa

| Norma                                | Qué cambia al ser comercial                                                                                                                                                                                                                                                                                                                               | Estado                                                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **RGPD / LOPDGDD**                   | Quien ofrece la app es **responsable del tratamiento** con nombre y contacto públicos; registro de actividades (art. 30); contratos de encargo (DPA) con Supabase, Firebase y Resend; transferencias a EE. UU. (Firebase, Resend) con el Marco UE-EE. UU.; responder a los derechos en un mes                                                             | Región UE de Supabase: **hecha** (Irlanda). Falta: DPA, contacto, registro                                                                 |
| **LSSI**                             | Aviso legal con la identidad del titular en la web                                                                                                                                                                                                                                                                                                        | Falta                                                                                                                                      |
| **DSA (Play)**                       | Quien cobra es «comerciante»: Play **publica nombre, dirección, correo y teléfono**                                                                                                                                                                                                                                                                       | Decisión M5                                                                                                                                |
| **Consumidores**                     | Precio claro, renovación y cancelación, desistimiento de 14 días, no quitar funciones gratuitas                                                                                                                                                                                                                                                           | Solo si se cobra                                                                                                                           |
| **Ley de Ciberresiliencia (CRA)**    | Producto comercializado: notificar a ENISA vulnerabilidades explotadas en 24 h (**ya obligatorio desde el 11-9-2026**); desde el 11-12-2027, **marcado CE** por autoevaluación (categoría por defecto), declaración UE de conformidad, documentación técnica guardada 10 años, **periodo de soporte declarado** (en general 5 años) con parches gratuitos | SBOM, auditoría y `SECURITY.md` hechos; falta el resto. Que el apoyo voluntario ya cuente como comercial hay que confirmarlo con un asesor |
| **Accesibilidad (EAA, Ley 11/2023)** | No aplica a esta app y las microempresas están exentas; WCAG AA como referencia                                                                                                                                                                                                                                                                           | Contraste probado; TalkBack pendiente (D2)                                                                                                 |
| **Hacienda y Seguridad Social**      | Alta censal antes del primer euro; RETA si la actividad es habitual                                                                                                                                                                                                                                                                                       | Asesor                                                                                                                                     |
| **Licencias de terceros**            | Las dependencias (MIT, Apache…) exigen incluir sus avisos en la app                                                                                                                                                                                                                                                                                       | Hecho (0.91): Ajustes › Versión › Licencias de código abierto, generada al compilar                                                        |
| **Propiedad del código**             | El repositorio es público y **sin licencia**: es tuyo, pero cualquiera puede leerlo y copiar ideas                                                                                                                                                                                                                                                        | Hecho (0.91): `LICENSE` «todos los derechos reservados»                                                                                    |
| **Marca**                            | Comprobar OEPM y EUIPO antes de invertir                                                                                                                                                                                                                                                                                                                  | M9                                                                                                                                         |

## 5. Compatibilidad con dispositivos

| Dispositivo                              | Estado                                                      | Qué haría falta                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Móviles Android 7.0+ (API 24)            | Soportado                                                   | Probar en uno de gama baja con Android 7–8                                                                                                                                                                                                                                                                                                                                                                                |
| Requisito de Play (API de destino)       | Cumple: API 36, obligatorio desde el 31-8-2026              | **Cada año** subir de versión de Expo para la API siguiente (agosto de 2027: API 37). Es mantenimiento obligado                                                                                                                                                                                                                                                                                                           |
| **Tablets, plegables y Chromebook**      | Solo vertical                                               | Desde Android 16, con API 36, **el sistema ignora el bloqueo de orientación en pantallas grandes**: la app saldrá en horizontal. Desde la 0.91, columna centrada desde 600 dp y lista y detalle en Hoy, Casa y Calendario desde 840 dp. Falta probarla en una tablet de verdad                                                                                                                                            |
| Móviles sin servicios de Google (Huawei) | Funciona sin avisos al momento: los cambios llegan al abrir | AppGallery y su sistema de avisos, si interesa                                                                                                                                                                                                                                                                                                                                                                            |
| **iPhone / iPad**                        | No (fuera de alcance, 03-funcional)                         | Cuenta de Apple (99 USD al año) y compilar en la nube (EAS); avisos con APNs; **widgets reescritos en Swift**, porque los actuales son solo de Android; tareas en segundo plano y avisos con la pantalla bloqueada muy limitados en iOS; recuperar la identidad con iCloud en vez de la copia de Android; revisión de la App Store. El servidor y la lógica sirven tal cual; la mayor parte del trabajo está en lo nativo |
| Web, relojes                             | No                                                          | Fuera de alcance                                                                                                                                                                                                                                                                                                                                                                                                          |
| Idiomas                                  | Solo español                                                | Plan de traducciones listo (T1–T8)                                                                                                                                                                                                                                                                                                                                                                                        |

## 6. Operación

- **Soporte:** hoy son las sugerencias por correo. Hace falta un plazo de respuesta y, con
  cobros, gestionar reembolsos (Play los tramita).
- **Copias:** semanal, cifrada y con restauración probada (falta `HOGARIN_COPIA_CLAVE`). Con
  Pro, además copias diarias de Supabase; para perder menos de un día, recuperación a un momento
  concreto (PITR, de pago aparte).
- **Retención:** el historial se guarda sin plazo (hasta 200.000 registros por hogar); los hogares
  abandonados aún no tienen plazo (pendiente en cumplimiento). Con muchos hogares, conviene
  decidirlo.
- **Versiones antiguas:** ya conviven (`schema_status`, versión mínima). Con Play, las
  actualizaciones llegan solas.

## 7. Hecho preventivamente (0.90.5, todo gratis)

- Ensayo de las migraciones con los datos del servidor antes de aplicarlas (S5).
- Vigilancia del servidor tras cada versión y cada día (S4): RLS, permisos, espacio, máximos por
  hogar, plazos de conservación y sesiones nuevas.
- Prueba de carga concurrente en la CI.
- Comprobación de páginas de 16 KB en el APK (requisito de Play; por ahora avisa).
- Licencias de las dependencias: la CI falla si aparece una con copyleft fuerte o sin licencia.
- Normativa: [Ley de Ciberresiliencia](publicacion/cra.md) (requisitos con sus pruebas y
  plantilla de declaración), aviso a ENISA en [brechas](publicacion/brechas.md), periodo de soporte y
  divulgación coordinada en `SECURITY.md`, [registro de actividades](publicacion/registro-de-actividades.md),
  [aviso legal y contratos de encargo](publicacion/aviso-legal.md).
- Bocetos y decisiones en el lienzo de UX, sección 27: pantalla de licencias (LC1), pantallas
  anchas (PA1), repositorio (RP1) y CAPTCHA (CP1).
- **0.91:** pantalla de licencias (LC1), pantallas anchas con lista y detalle (PA1) y `LICENSE`
  «todos los derechos reservados» (RP1). CAPTCHA (CP1): no por ahora; se añade si la vigilancia ve
  que se disparan las sesiones nuevas.

- **0.105:** [monitorización para quien opera](monitorizacion.md): SonarQube Cloud en cada
  cambio, salud del servidor en el panel, más comprobaciones diarias y avisos de Supabase cada
  semana (MO1–MO5).

**Ojo:** las tareas programadas de GitHub (copia semanal y vigilancia diaria) solo se ejecutan
desde la rama principal (`main`). Hasta que esta rama se integre en `main`, la vigilancia se
ejecuta con cada versión y la copia no se ejecuta sola.

**Lo gratuito que necesita tu mano:** verificación en dos pasos en GitHub, Supabase y Google;
aceptar los contratos de encargo; buscar «Hogarín» en la OEPM y la EUIPO; probar en un móvil real
con TalkBack (D1, D2); el secreto `HOGARIN_COPIA_CLAVE`; los secretos `SONAR_TOKEN` y
`SUPABASE_ACCESS_TOKEN` ([monitorización](monitorizacion.md)).

## 8. Resumen por orden

1. **Imprescindible para cualquier lanzamiento público** (gratis o no): Supabase Pro; clave de
   firma; DPA; contacto y aviso legal; prueba en móvil real (D1, D2); probar tablets y plegables en
   horizontal (la app ya se adapta desde la 0.91).
2. **Antes de crecer:** CAPTCHA en la sesión anónima (S2) si la vigilancia ve abuso; prueba de
   carga contra Supabase Pro de verdad (la de la CI es en local).
3. **Antes de cobrar:** asesor (Hacienda, RETA, CRA), datos de comerciante en Play, condiciones de
   compra; con «Plus», comprobar las compras en el servidor.
4. **Antes del 11-12-2027, si es comercial:** marcado CE (CRA), periodo de soporte y documentación
   técnica.
5. **Solo si se decide ampliar:** iPhone (proyecto grande, sobre todo en widgets y avisos),
   traducciones y AppGallery.
