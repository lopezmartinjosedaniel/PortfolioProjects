# Protección de datos y normativa (revisión de la 0.64)

Hogarín no es comercial, pero se revisa **como si lo fuera**: como si se publicara en Google Play
para cualquier hogar de la Unión Europea. Esta revisión no es asesoramiento jurídico. Sirve para
diseñar la app de modo que cumplir sea fácil el día que haga falta.

## Qué datos trata Hogarín

| Dato                                                                                                                                    | Dónde                      | Quién lo ve           | Base (si fuera comercial)                   |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | --------------------- | ------------------------------------------- |
| Nombre y color de cada persona (también sin móvil)                                                                                      | Móvil y Supabase           | El hogar              | Contrato (art. 6.1.b RGPD)                  |
| Tareas, hechas, tiempos, notas, rutinas                                                                                                 | Móvil y Supabase           | El hogar              | Contrato                                    |
| Mensajes del hogar (0.104; apagados de entrada, 30/90/365 días)                                                                         | Móvil y Supabase           | El hogar              | Contrato                                    |
| Ausencias y vacaciones (fechas)                                                                                                         | Móvil y Supabase           | El hogar              | Contrato                                    |
| Día de la última conexión de cada persona (0.89; ocultable)                                                                             | Móvil y Supabase           | El hogar              | Contrato                                    |
| Gastos del hogar (importes, quién pagó)                                                                                                 | Móvil y Supabase           | El hogar              | Contrato                                    |
| Aparatos (0.98): marca, modelo, compra, garantía y nota                                                                                 | Móvil y Supabase           | El hogar              | Contrato                                    |
| Lo que no se ve (0.99): qué, minutos, tipo y quién; reparto acordado                                                                    | Móvil y Supabase           | El hogar              | Contrato                                    |
| Identificador anónimo de sesión (Supabase Auth)                                                                                         | Móvil (SQLite) y Supabase  | Nadie más             | Contrato                                    |
| Token de avisos push (Firebase)                                                                                                         | Supabase y Google          | Nadie más             | Contrato; ePrivacy: estrictamente necesario |
| Sugerencias y reportes de error (0.100: apartados, versión, sistema y modelo): texto, contacto opcional y datos técnicos (si se marcan) | Supabase y correo (Resend) | Quien mantiene la app | Consentimiento (art. 6.1.a)                 |
| Registro de avisos enviados (`push_log`, 1 día)                                                                                         | Supabase                   | Nadie                 | Interés legítimo (seguridad, art. 6.1.f)    |
| Datos de uso anónimos (`usage_events`, 90 días; desde la 0.70)                                                                          | Supabase                   | Quien mantiene la app | Consentimiento (art. 6.1.a; ePrivacy 5.3)   |

Hogarín no usa publicidad, ubicación, contactos, cámara ni micrófono, ni analítica de terceros.
Tampoco trata categorías especiales de datos (art. 9).

**Calendario del móvil (0.81).** Solo si se activa en Ajustes, con el permiso de calendario de
Android (lectura y escritura, que Android concede juntas). Hogarín escribe sus propios eventos (título
de la tarea, habitación, minutos) en un calendario local «Hogarín» o en el que se elija, y solo
lee los suyos para actualizarlos. Solo con «Tener en cuenta mis citas» (0.97, apagado de entrada)
cuenta cuántas citas y horas ocupadas hay cada día en los demás calendarios, en memoria, sin guardar ni
enviar título, lugar ni personas. Nada sale del móvil por Hogarín
(si se elige un calendario de una cuenta, lo sincroniza esa cuenta). En la ficha de seguridad de
datos de Play: no se recogen ni comparten datos del calendario (se tratan solo en el dispositivo);
declarar el permiso y su uso en la descripción.

**Análisis de uso (0.70).** Propio, en el mismo Supabase, y solo con permiso (desactivado hasta
que se responde; se pregunta una vez en «Primeros pasos» y se quita en Privacidad). Envía
nombres de eventos de una lista cerrada (el servidor rechaza texto libre), la pantalla (sin
ids), versión, Android, tema, letra grande, tramo de personas (1, 2, 3+) y errores sin lo que va
entre comillas. Nunca nombres, títulos, notas, gastos ni el id de la cuenta: un id aleatorio
de instalación que cambia cada 90 días, y los eventos se borran a los 90 días
(`purge_expired`). Nadie puede leer la tabla directamente: solo funciones de resumen, y solo los
operadores (`app_operators`, alta con el workflow). Antes de responder, los pasos de la
bienvenida esperan en el móvil y se borran si la respuesta es que no. Al quitar el permiso se
borra lo pendiente de enviar. Desde la 0.105 (lienzo de UX 48.1) el primer paso del alta lo
avisa («hasta que digas que sí, no se envía ninguno») con enlace a Privacidad, que ya se abre sin
hogar.

**Enlaces a otras apps (0.105).** El vídeo de una guía abre una búsqueda de YouTube en el navegador o su app, con solo el texto del botón («cómo fregar el suelo»), tras un aviso de que se sale de Hogarín. El grupo del hogar (WhatsApp, Telegram o Signal) y Bring! reciben solo lo que se elige compartir. Ninguno recibe ids ni datos de la cuenta. Explicado en Privacidad (app y web).

## Normas revisadas

### RGPD y LOPDGDD (España)

- **Exención doméstica (art. 2.2.c).** Lo que hace el hogar entre sí es doméstico. Quien
  ofrece la app (el servidor, el correo de sugerencias) **no** está exento. Si fuera comercial,
  sería responsable del tratamiento.
- **Principios (art. 5).** La minimización ya se cumple: sin email ni teléfono, sesión anónima
  y nombres que pone cada hogar. La **limitación del plazo** se cumple desde la 0.65:
  `purge_expired()` borra lo borrado a los 90 días, las sugerencias a los 12 meses y las
  invitaciones caducadas a los 30 días.
- **Transparencia (arts. 12–14).** Hay **información de privacidad** en Ajustes › Privacidad y tus
  datos y en la página de descarga (0.66). Falta publicarla en una URL propia para Play (fase 5).
- **Derechos (arts. 15–22).**
  - El acceso y la portabilidad se cubren en parte con la copia de seguridad (JSON).
  - **Supresión** (0.65–0.66): «Borrar mis datos y salir» (`forget_me()`) y «Borrar el hogar»
    (`delete_household()`, solo quien lo creó). Falta la página web de borrado que pide Play.
  - **Oposición o retirada** (0.66): las sugerencias explican para qué es el contacto y cómo pedir
    que se borre; el análisis de uso se quita con un interruptor (0.70).
- **Personas sin móvil (art. 14).** Otra persona del hogar mete sus datos. La información de
  privacidad debe decir que la app sirve para organizar el hogar con su conocimiento.
- **Menores (art. 8 RGPD y art. 7 LOPDGDD: 14 años en España).** Puede haber niños en el hogar
  como personas sin móvil, y «Premios del hogar» los atraería más. Es otro motivo para no pedir
  edad ni datos de contacto y para mantener esa función aplazada y opcional.
- **Protección desde el diseño y por defecto (art. 25).** Ya se aplica: RLS, sesión anónima,
  copia en la nube solo cifrada, registros sin datos personales (`redact.ts`) y sin analítica.
- **Encargados (art. 28).** Supabase (base de datos y sesión), Google Firebase (avisos push),
  Resend (correo) y GitHub (descarga del APK). Haría falta aceptar sus contratos de encargo
  (DPA) y elegir la **región UE** de Supabase.
- **Transferencias (arts. 44–49).** Firebase y Resend procesan en EE. UU. Necesitan el Marco de
  Privacidad de Datos UE-EE. UU. o cláusulas tipo. El aviso push no lleva contenido, solo
  «sincroniza ya» (ya es así), y eso reduce el riesgo.
- **Registro de actividades (art. 30).** La tabla de arriba es el borrador.
- **Seguridad (art. 32).** Ver `seguridad.md`, fases 1–3.
- **Brechas (arts. 33–34).** El aviso a los hogares existe (`app_notices`, 0.66). Falta el
  procedimiento escrito: cómo detectarla y cómo avisar en 72 h a la AEPD (fase 5).
- **Evaluación de impacto (art. 35).** No hace falta: no hay tratamiento a gran escala, perfiles
  ni datos sensibles.

### ePrivacy y LSSI (art. 22.2)

Hogarín no usa cookies ni rastreo de terceros. Lo que guarda en el móvil (sesión, ajustes, token
push) es estrictamente necesario para el servicio que se pide, así que no necesita
consentimiento. El análisis de uso (0.70) no lo es: por eso va con consentimiento previo,
desactivado por defecto y tan fácil de quitar como de dar. La
página de descarga no tiene cookies ni recursos de terceros: desde la 0.64, su política de
contenido (CSP) lo impide.

### Ley de Ciberresiliencia de la UE (CRA, Reglamento 2024/2847)

Se aplica a productos con elementos digitales que se comercializan. Si Hogarín lo fuera:

- **Notificación** de vulnerabilidades explotadas e incidentes graves a ENISA: obligatoria desde
  el 11-9-2026.
- **Requisitos completos** desde el 11-12-2027:
  - seguro por defecto;
  - actualizaciones de seguridad durante el periodo de soporte;
  - SBOM (lista de componentes);
  - política de divulgación de vulnerabilidades;
  - documentación técnica.

La CI ya puede hacer parte de esto sola: SBOM y auditoría de dependencias.

### Ley Europea de Accesibilidad (EAA, desde 28-6-2025)

Cubre comercio electrónico, banca y otros servicios concretos, no apps de tareas domésticas.
Aun así se toma como referencia (WCAG 2.1 AA, EN 301 549), y la ronda 4 de diseño empieza por
el modo oscuro y la accesibilidad.

### Google Play (si se publicara)

- **Política de privacidad** en una URL pública y dentro de la app.
- **Formulario de seguridad de los datos**, que sale de la tabla de arriba.
- **Borrar la cuenta y sus datos** desde la app y desde una página web, porque la app crea una
  cuenta (aunque sea anónima).
- **Nivel de API de destino** al día. Expo SDK 58 ya lo cumple.
- **Firma con clave propia.** Está pendiente: la clave de publicación es la tarea manual aplazada.

### OWASP MASVS (seguridad de apps móviles)

Se usa como lista de control técnica (nivel L1):

- **Almacenamiento:** sin secretos en el APK desde la 0.64, que rechaza la clave de servicio;
  copia en la nube solo cifrada. Desde la 0.72, el código de recuperación no sale en capturas
  ni en «Recientes».
- **Red:** solo HTTPS desde la 0.64.
- **Plataforma:** los enlaces profundos validan los ids desde la 0.64 y no se pide ningún
  permiso innecesario.
- **Código:** dependencias auditadas.
- **Resiliencia:** fuera del alcance de L1.

## Plan por fases

Las tareas automáticas van primero. Las que necesitan algo de ti van al final, juntas.

### Fase 4 de seguridad y datos (automática, con mockups de las pantallas nuevas)

Hecho en la 0.65.0 (servidor y CI): los puntos 2 y 3 en el servidor (`forget_me()`,
`delete_household()`, `purge_expired()`) y el punto 7 (SBOM, auditoría y `SECURITY.md`). En la 0.66.0, las pantallas de los puntos 1, 2, 4, 5 y 6 (aprobadas en el lienzo) y el aviso de incidente (`app_notices`).

1. **Información de privacidad** en la app (Ajustes › Privacidad) y en la página de descarga:
   qué datos, para qué, quién los procesa, cuánto tiempo y cómo ejercer los derechos.
2. **Borrar mis datos**:
   - **Salir del hogar y borrar mi sesión del servidor**: quita mi persona, mis tokens push,
     mis sugerencias y mi usuario anónimo.
   - **Borrar el hogar entero**: solo quien lo creó. Es un borrado definitivo en el servidor,
     no `deleted_at`.
3. **Plazos de conservación en el servidor** (función programada o al sincronizar):
   - filas con `deleted_at` de más de 90 días: borrado definitivo;
   - sugerencias: 12 meses;
   - mensajes del hogar (0.104): al plazo del hogar (30, 90 o 365 días; 90 si no se eligió) se
     vacían y se marcan borrados; «Borrar mis datos» vacía los de esa persona;
   - invitaciones caducadas: 30 días;
   - `push_log`: 1 día (ya se hace).
4. **Exportar mis datos** en un formato legible (JSON o CSV) desde Ajustes, aparte de la copia
   de restauración.
5. **Sugerencias**: aviso de para qué se usan el contacto y los datos técnicos, y forma de pedir
   que se borren.
6. **Aviso de incidente**: un mensaje del servidor que la app enseña al sincronizar (para
   comunicar una brecha a los hogares, art. 34).
7. **CRA en la CI**: SBOM (CycloneDX) del APK y auditoría de dependencias de producción en cada
   compilación, como artefactos; `SECURITY.md` con la política de divulgación.

### Fase 5 (manual, cuando decidas publicar)

- ~~Región UE de Supabase~~ (hecha: Irlanda, eu-west-1). ~~DPA de Supabase~~: incorporado a sus condiciones de servicio, con copia del DPA y de la TIA guardadas fuera del repositorio (01-01-2027). Quedan los de Firebase y Resend si se activan.
- ~~Clave de firma propia~~ (hecha el 01-01-2027).
- ~~URL pública de la política de privacidad y página web para pedir el borrado (Play)~~:
  hechas en la 0.82 (`…/hogarin/privacidad/` y `…/hogarin/borrar-datos/`), con el contacto de
  `HOGARIN_CONTACTO` desde el 01-01-2027.
- ~~Formulario de seguridad de los datos de Play~~: respuestas en
  [publicacion/seguridad-de-los-datos.md](publicacion/seguridad-de-los-datos.md).
- ~~Procedimiento de brechas~~: [publicacion/brechas.md](publicacion/brechas.md).
- ~~Plazo para hogares abandonados en el servidor~~: hecho en la 0.83 (12 meses sin conexión, `purge_expired`).
- Registro de actividades (art. 30): borrador en [publicacion/registro-de-actividades.md](publicacion/registro-de-actividades.md) (0.90.5).
