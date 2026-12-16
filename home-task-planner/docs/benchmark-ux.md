# Benchmark de UX de Hogarín (0.28.1)

Análisis de la experiencia de uso para decidir qué mejorar. Hecho en diciembre de 2026 sobre la
versión 0.28.1.

## Cómo se ha hecho

- **Recorrido pantalla a pantalla** de los flujos principales: primer uso, uso diario (Hoy y
  widget), crear y editar tareas, habitaciones, rutinas y temporizador, calendario y reparto,
  Hogar (ajustes), gastos y resúmenes.
- **Heurísticas de Nielsen** (visibilidad del estado, control y deshacer, consistencia,
  prevención de errores, reconocer mejor que recordar, flexibilidad, diseño minimalista, ayuda) y
  pautas de Material 3 para Android.
- **Comparación con patrones** de apps de referencia del mismo terreno (ver abajo).
- **Datos del código**: número de pantallas, diálogos, botones por fila, tamaños de texto, uso de
  gestos, animación y vibración.

**Límites**: no hay pruebas con usuarios ni métricas de uso. Las puntuaciones son una evaluación
experta y deben confirmarse con la checklist de `pruebas-moviles.md` y con 3–5 personas reales
(ver «Qué medir»).

## Apps de referencia

| App                             | Qué hace bien                                                                                                | Qué aprender para Hogarín                                                                                                 |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **Tody**                        | Limpieza por habitación con indicador de «suciedad» que crece con el tiempo; foco en lo que más lo necesita. | Ya lo tenemos (% por habitación, urgencia). Falta convertirlo en acción: «hacer lo urgente de esta habitación».           |
| **Sweepy**                      | Plan diario equilibrado y puntos por tarea; se siente como un juego ligero.                                  | Celebrar el día completado y hacer visibles los logros en Hoy, no solo en Hogar.                                          |
| **OurHome / Sweepy (familias)** | Reparto entre personas con recompensas; vista clara de quién hace qué.                                       | El reparto por carga ya es mejor que el de ellas; falta mostrarlo más (quién lleva más esta semana) sin entrar a Reparto. |
| **Todoist**                     | Añadir en un segundo (lenguaje natural), gestos en la lista, búsqueda, detalle separado de la edición.       | Añadir rápido, gestos, buscar, separar «ver tarea» de «editar tarea».                                                     |
| **Splitwise**                   | Saldos claros, «saldar» en un toque, historial entendible.                                                   | Ya cubierto en Gastos; mantener el mismo lenguaje («X paga a Y»).                                                         |
| **Google Tasks / Keep**         | Mínima fricción, widget útil, Material 3 limpio.                                                             | Densidad baja en las filas y jerarquía visual clara.                                                                      |

## Puntuación por área

1 = muy mejorable · 5 = excelente

| Área                      | Nota | Resumen                                                                                                       |
| ------------------------- | :--: | ------------------------------------------------------------------------------------------------------------- |
| Primer uso                |  3   | Rápido de rellenar y con plantillas, pero hay 3 pantallas antes de ver Hoy.                                   |
| Hoy (uso diario)          |  4   | Ordenado, con deshacer y agrupación; filas densas y sin gestos.                                               |
| Widget y avisos           |  4   | Acciones directas, pocas distracciones (0.28.1).                                                              |
| Crear y editar tareas     |  2   | Formulario largo con 4 modos de frecuencia; el detalle es el formulario más 8 tarjetas.                       |
| Navegación y arquitectura |  2   | 30 pantallas apiladas; la pestaña Hogar mezcla funciones y ajustes; accesos duplicados.                       |
| Habitaciones              |  4   | Visual y útil; falta una acción directa desde cada tarjeta.                                                   |
| Rutinas y temporizador    |  4   | Buen flujo encadenado; pasos y cronómetro juntos.                                                             |
| Calendario y reparto      |  3   | Completo, pero con muchas opciones arriba y accesos repetidos.                                                |
| Gastos y resúmenes        |  4   | Claros; se llega a ellos solo desde Hogar.                                                                    |
| Respuesta y motivación    |  2   | Deshacer bien resuelto; sin vibración, apenas animación, logros escondidos y sin una voz propia que acompañe. |
| Accesibilidad             |  3   | Muchas etiquetas para TalkBack (72); textos de 10–11 px en 12 sitios y 19 diálogos nativos.                   |
| Textos y tono             |  5   | Español claro y cercano; estados vacíos que explican qué hacer.                                               |

## Hallazgos

### Lo que funciona

- **Deshacer en vez de confirmar** al completar y aplazar (snackbar de 5 s). Es el patrón correcto.
- **Hoy prioriza bien**: primero lo tuyo (vencidas, de hoy), lo de los demás aparte y plegable;
  progreso «N de M hechas · X min pendientes».
- **Funciona sin conexión** y sincroniza sola; el usuario no tiene que pensar en ello.
- **Textos**: explican el porqué («Sirve para estimar el tiempo hasta que lo midas…»), en un
  tono amable y coherente.
- **Tema oscuro**, avisos con acciones, widget y atajos (Bring!, cronómetro, aplazar).

### Problemas

**P1. La pestaña Hogar es un cajón de sastre.** Tiene 9 secciones (Tú, Logros, Avisos, Aspecto,
Lista de la compra, Personas, Seguridad, Sincronización, Versión) y unos 20 botones. Mezcla
funciones de uso frecuente (Gastos, Resumen del mes, Reparto, Estadísticas) con ajustes que se
tocan una vez (Aspecto, Copia de seguridad, Versión). Las funciones nuevas (0.24–0.27) solo se
encuentran ahí.

**P2. El detalle de una tarea es su formulario de edición.** Al tocar una tarea se abre el
formulario (nombre, habitación, frecuencia, intensidad, pasos) y debajo 8 tarjetas: estado,
pasos, calendario, compartir, compra, peticiones, aviso diario, tiempo y eliminar. Para algo
frecuente, como ver los pasos o marcarla hecha, hay que bajar por un formulario que no se quiere
cambiar. El botón fijo del pie es «Guardar cambios», no «Hecha».

**P3. Crear una tarea cuesta.** La frecuencia ofrece «Una vez», 6 opciones rápidas, «Otra…»,
«Días concretos» y «Después de otra tarea», cada una con sus campos. Todo está a la vista a la
vez, con intensidad y pasos. No hay forma de añadir en un segundo («Regar plantas cada 3 días»).

**P4. Filas densas y sin gestos.** Cada fila de Hoy tiene la casilla y hasta 3 botones (Bring!,
cronómetro, aplazar), además de título, línea de detalle, barra de urgencia y nota. No hay
deslizar para hecha o aplazar (0 gestos en la app), que es lo que se espera en Android.

**P5. Poca respuesta física.** No hay vibración (0 usos) y apenas animación (6 usos): al marcar
una tarea, la fila salta a «Hechas hoy» sin transición. Vaciar Hoy no tiene celebración, aunque
existen trofeos y logros.

**P6. Primer uso en 3 pantallas.** Bienvenida (hogar, nombre, habitaciones), perfil (horarios,
días fuera, teletrabajo) y sugerencias, antes de llegar a Hoy. El perfil se puede saltar, pero
pide información que no aporta valor el primer minuto.

**P7. Accesos duplicados e inconsistentes.** Reparto y Estadísticas están en Calendario y en
Hogar; Resumen semanal y mensual solo en Hogar; Gastos en Hogar y en el detalle de la compra.
Sin una regla clara, cuesta recordar dónde está cada cosa.

**P8. Diálogos nativos para todo.** Hay 19 `Alert.alert`, que no siguen el tema (en oscuro
destacan) y cortan el flujo. Algunos podrían ser deshacer (eliminar un gasto o un registro) y
otros hojas propias, como ya se hace con aplazar o el coste.

**P9. Textos pequeños.** Hay 12 estilos de 10–11 px (insignias, metadatos) y muchos de 12 px.
Con la letra del sistema aumentada siguen siendo los que primero dejan de leerse.

**P10. No hay búsqueda.** Con las plantillas (22 tareas típicas) y varias habitaciones, encontrar
una tarea concreta obliga a recordar en qué habitación está.

**P11. Estados vacíos sin acción.** «Todo al día · Añade tareas con el botón +» explica qué hacer
pero no ofrece el botón; lo mismo en otras listas vacías.

**P12. No hay ayuda ni acompañamiento dentro de la app.** Funciones como encadenar tareas, días
concretos, pasos, gastos, el widget o las rutinas solo se descubren por las novedades de cada
versión o explorando. Tras crear el hogar no hay ningún recorrido que enseñe cómo funciona, y la
app no tiene una «voz» propia que acompañe (anime al ir bien, ayude al atascarse).

## Mejoras propuestas

Prioridad según impacto en el uso diario y esfuerzo. **I** = impacto, **E** = esfuerzo (B bajo,
M medio, A alto).

### Rápidas (una versión pequeña cada una)

| #   | Mejora                                                                                                                                       | Resuelve |  I  |  E  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------- | :-: | :-: |
| 1   | **Vibración y animación al completar**: toque háptico corto, la fila se desvanece y baja a «Hechas» con `LayoutAnimation`.                   | P5       |  A  |  B  |
| 2   | **Celebrar el día completado**: al vaciar Hoy, tarjeta «¡Todo hecho por hoy!» con los minutos del día y la racha del hogar; enlace a Logros. | P5       |  M  |  B  |
| 3   | **Estados vacíos con botón**: «Añadir tarea», «Ver sugerencias», «Crear rutina».                                                             | P11      |  M  |  B  |
| 4   | **Texto mínimo de 12 px** (y 13 px para metadatos) y comprobar la app con letra grande del sistema.                                          | P9       |  M  |  B  |
| 5   | **Mover «Ordenar por» a un icono** en la cabecera de Hoy (hoja con las opciones) para ganar una fila.                                        | P4       |  B  |  B  |

### Medianas

| #   | Mejora                                                                                                                                                                                                                                     | Resuelve |  I  |  E  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | :-: | :-: |
| 6   | **Gestos en las filas**: deslizar a la derecha = hecha; a la izquierda = aplazar. Los botones de cronómetro y aplazar pasan a un menú «⋯» (Bring! se queda en las de compra).                                                              | P4       |  A  |  M  |
| 7   | **Separar ver y editar tarea**: el detalle muestra estado, pasos, «Hecha», «Cronometrar» y «Planificar» arriba; «Editar» abre el formulario. El resto (aviso, peticiones, compartir) en una sección «Más».                                 | P2       |  A  |  M  |
| 8   | **Reorganizar Hogar en dos**: «Hogar» con personas, reparto, gastos, resúmenes, estadísticas y logros; **Ajustes** (icono de engranaje) con avisos, aspecto, compra, copia, sincronización y versión. Quitar los duplicados de Calendario. | P1, P7   |  A  |  M  |
| 9   | **Formulario por capas**: visible solo nombre, habitación y frecuencia («Cada N días» con opciones rápidas); «Más opciones» despliega días concretos, encadenada, una vez, intensidad y pasos.                                             | P3       |  A  |  M  |
| 10  | **Añadir rápido** desde Hoy y desde cada habitación: un campo «Añadir tarea…» que crea con valores por defecto y entiende «cada 3 días», «los martes», «mañana».                                                                           | P3       |  A  |  M  |
| 11  | **Primer uso en una pantalla**: crear el hogar y entrar en Hoy; el perfil y las sugerencias pasan a tarjetas en Hoy («Dinos tus horarios para avisarte mejor»).                                                                            | P6       |  M  |  M  |
| 12  | **Hojas propias en vez de `Alert`**: las acciones que se pueden deshacer, con snackbar; las demás, con una hoja con los colores del tema.                                                                                                  | P8       |  M  |  M  |
| 13  | **Acción en cada habitación**: «Hacer lo urgente» recorre sus tareas vencidas con el temporizador, como una rutina.                                                                                                                        | Tody     |  M  |  M  |

### Grandes

| #   | Mejora                                                                                                                                                            | Resuelve      |  I  |  E  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | :-: | :-: |
| 14  | **Búsqueda global** de tareas (título, habitación, pasos) desde Hoy y Habitaciones.                                                                               | P10           |  M  |  M  |
| 15  | **Prueba con 3–5 personas** con 5 tareas cronometradas (crear hogar, añadir tarea, completar desde el widget, aplazar, saldar el mes) y repetir tras los cambios. | Todo          |  A  |  M  |
| 16  | **Auditoría con TalkBack** y contraste (incluido el tema oscuro) en las 10 pantallas más usadas.                                                                  | Accesibilidad |  M  |  M  |

### Acompañamiento y personalidad

| #   | Mejora                                                                       | Resuelve     |  I  |  E  |
| --- | ---------------------------------------------------------------------------- | ------------ | :-: | :-: |
| 17  | **Tutorial guiado en el primer acceso**, presentado por la mascota (ver 18). | P6, P12      |  A  |  M  |
| 18  | **Mascota «Hogarín» con expresiones y bot que anima y ayuda.**               | P5, P11, P12 |  A  |  A  |

**17 · Tutorial guiado en el primer acceso**

- Empieza al entrar en Hoy por primera vez, tras crear el hogar o unirse a uno (contenido
  distinto en cada caso: quien se une no necesita crear habitaciones).
- 5–6 pasos cortos que **resaltan la parte real de la pantalla** (el resto se oscurece) con un
  bocadillo de la mascota:
  1. «Esto es Hoy: lo que te toca». Señala una tarea de ejemplo.
  2. «Toca el círculo cuando la hagas (o desliza)». Se hace de verdad sobre una tarea de prueba,
     que luego desaparece.
  3. «Si hoy no puedes, aplázala». El botón de aplazar.
  4. «Con + añades tareas; en Habitaciones ves cómo va cada una».
  5. «Las rutinas agrupan tareas con un solo aviso».
  6. «Invita a quien viva contigo: el reparto se hace solo» (solo si aún no hay nadie más).
- Siempre se puede **saltar** («Ya lo sé») y **repetir** desde Ajustes › Ayuda.
- **Mini-tutoriales** de 1–2 pasos la primera vez que se abre una función: Gastos, Calendario,
  Reparto, el temporizador y el widget (este, cuando se detecta que no se ha añadido).
- Se guarda en `local_settings` qué se ha visto (por móvil, no se sincroniza). Sustituye a
  enseñar el perfil y las sugerencias al principio (mejora 11): se ofrecen al final del recorrido.

**18 · Mascota y bot**

- **Diseño**: la casa del logo con chimenea; el ✓ verde se convierte en la **boca** y encima van
  **ojos y cejas**. Dibujada en SVG con `react-native-svg` (ya instalado), así cambia de
  expresión sin imágenes nuevas, sigue el tema oscuro y puede parpadear.
- **Expresiones** (cejas, ojos y boca combinados):

  | Expresión                                          | Cuándo                                      |
  | -------------------------------------------------- | ------------------------------------------- |
  | Contenta (✓ como sonrisa)                          | Por defecto, saludo.                        |
  | Celebrando (ojos cerrados en arco, sonrisa grande) | Vaciar Hoy, un logro, saldar el mes.        |
  | Animando (guiño)                                   | Primera tarea del día, racha que sigue.     |
  | Preocupada (cejas hacia arriba, boca recta)        | Muchas vencidas o una habitación muy sucia. |
  | Pensativa (una ceja levantada)                     | Ayuda, tutorial, sugerencias.               |
  | Sorprendida (ojos redondos, boca en «o»)           | Novedades de una versión.                   |
  | Dormida (ojos cerrados, «z»)                       | Vacaciones del hogar o de noche.            |

- **Dónde aparece**: estados vacíos y celebración de Hoy (mejoras 2 y 3), tutorial (17),
  novedades, avisos de logros, resúmenes y, opcionalmente, en el widget («Todo al día» con la
  mascota contenta). Pequeña y discreta en el uso diario; se puede desactivar en Ajustes.
- **Bot que anima** (mensajes según el contexto, sin repetirse cada día):
  - «¡Buenos días, Ana! Hoy son 3 tareas, unos 25 min».
  - Tras completar: «¡Una menos!»; al vaciar Hoy: «¡Todo hecho! Llevas 5 días seguidos».
  - Con vencidas: «Hay 4 pendientes de días atrás. ¿Empezamos por la más corta (5 min)?», con
    botón que la abre.
  - Reparto: «Esta semana Luis lleva más carga; la próxima rotación lo compensa».
- **Bot que ayuda**: «Pregúntale a Hogarín» en Ajustes › Ayuda y en el detalle de cada función.
  Responde dudas frecuentes («¿Cómo hago que una tarea toque los martes?», «¿Por qué me toca a
  mí?») con respuestas cortas y un botón que lleva a la pantalla o abre el mini-tutorial. También
  sugiere funciones que no se usan («¿Sabías que puedes poner pasos a una tarea?»).
- **Cómo funciona**: reglas y textos dentro de la app, sin conexión y sin enviar datos a nadie;
  las respuestas se buscan por palabras clave en una lista de preguntas. Un bot con IA generativa
  sería posible más adelante, pero necesitaría un servidor, una clave de API y enviar datos del
  hogar fuera, así que no se propone de entrada.
- **Tono**: cercano y breve, nunca culpabilizador («¿Empezamos?» mejor que «Vas tarde»), con un
  máximo de un mensaje proactivo por pantalla y uno por aviso.

### Escuchar a quien usa la app

| #   | Mejora                                                         | Resuelve       |  I  |  E  |
| --- | -------------------------------------------------------------- | -------------- | :-: | :-: |
| 19  | **Buzón de sugerencias** que envía un correo al desarrollador. | P12, Qué medir |  A  |  M  |

**19 · Buzón de sugerencias**

- **Dónde**: Ajustes › Ayuda › «Enviar una sugerencia», en el bot («¿Echas algo en falta?
  Cuéntamelo») y, una sola vez, tras una semana de uso. También al final de cada novedad
  («¿Qué te parece?»).
- **Formulario**: tipo (Idea · Algo no funciona · Otra cosa), texto (hasta 2000 caracteres),
  correo para responder (opcional) y la casilla «Adjuntar datos técnicos» (versión de la app y de
  Android, modelo y las últimas entradas del registro de errores; **sin** nombres, tareas ni datos
  del hogar). La mascota da las gracias al enviar.
- **Cómo llega el correo**: la app guarda la sugerencia en una tabla `feedback` de Supabase y
  una función de servidor (como `avisar`, la de los avisos push) envía el correo con un servicio
  de envío (por ejemplo, Resend). El correo de destino y la clave del servicio se guardan como
  **secretos de Supabase**, no en el código ni en la app, así que no se pueden leer desde el APK.
  En la tabla quedan todas, aunque un correo falle.
- **Sin conexión**: se queda en la cola de sincronización y se envía al volver la red.
- **Contra el abuso**: como mucho 5 sugerencias al día por móvil (lo comprueba el servidor) y
  solo desde un hogar registrado.
- **Alternativa sin servidor**: abrir la app de correo del móvil con el mensaje ya escrito
  (`mailto:`). Es más simple, pero obliga a tener una cuenta de correo configurada, enseña la
  dirección de quien escribe y el mensaje puede quedarse sin enviar. Sirve como plan B si la
  función de servidor no responde.
- **Lo que tendrías que preparar tú**: una cuenta en el servicio de envío (los planes gratuitos
  bastan) y guardar su clave y tu correo como secretos en Supabase. La app y la migración las
  haría yo; la CI aplica la tabla como las demás.

### Orden recomendado

1. **0.29** (hecha): 1, 2, 3, 4 y 5, y la **mascota** con sus expresiones en estados vacíos y celebración
   (primera parte de 18).
2. **0.30** (hecha): **tutorial guiado** (17) con primer uso en una pantalla (11), y consejos de la
   primera vez en Gastos, Calendario, Temporizador y el widget.
3. **0.31** (hecha): 6 y 7 (uso diario: completar y ver tareas).
4. **0.32** (hecha): 8 y 12 (arquitectura: dónde está cada cosa), con Ajustes › Ayuda y el **buzón de
   sugerencias** (19).
5. **0.33** (hecha): 9 y 10 (crear tareas) y el **bot que anima y ayuda** (resto de 18).
6. **0.34** (hecha): 13 («Hacer lo urgente» en cada habitación).
7. Después: 14, 16, con la prueba con usuarios (15) antes de la 0.31 y después de la 0.33.

## Revisión de propuestas nuevas (tras la 0.34)

Siete propuestas tras usar la app, revisadas con el código, las heurísticas de arriba y las apps de
referencia. Se añaden a la comparación **Finch** y **Duolingo** (mascota que acompaña sin
estorbar) y **Microsoft To Do / Any.do** (filtros y orden en listas).

| #   | Propuesta                                         | Diagnóstico en el código                                                                                                                                                                                                        | Veredicto                |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 20  | Recalcular la duración estimada con promedios     | Sin mediciones, la duración sale solo de la intensidad (10/25/45 min). Por eso **Tiempo y Esfuerzo ordenan igual** (propuesta 22): el fallo de fondo es este.                                                                   | Sí, prioridad alta       |
| 21  | Detectar tareas duplicadas                        | No hay ninguna comprobación. En un hogar compartido es fácil: dos personas añaden «Sacar la basura», o se repite al crear en varias habitaciones o al añadir rápido.                                                            | Sí, sin bloquear         |
| 22  | Filtros con errores («De María», Tiempo/Esfuerzo) | «De María» no es un filtro sino una sección plegable de Hoy, pero lo parece. Tiempo y Esfuerzo coinciden por lo de la 20. No existe filtro por persona en Hoy (sí en Calendario).                                               | Sí                       |
| 23  | Hogarín en lugar del +, con menú animado          | El + abre «Nueva tarea»; desde la 0.33 ya hay «Añadir tarea…» arriba en Hoy. El bot hoy es una tarjeta en la lista.                                                                                                             | Sí, con condiciones      |
| 24  | Filtrar y ordenar visibles encima de las tareas   | Desde la 0.29 (mejora 5) el orden está en un icono de la cabecera, solo con más de una tarea. Ganamos una fila pero se perdió la visibilidad: el icono no dice qué hace ni cómo está ordenado.                                  | Sí (corrige la mejora 5) |
| 25  | Quién hizo la tarea, aparte de a quién le tocaba  | El dato existe (`completions.member_id`) y se puede corregir desde Calendario › día › «Corregir» (`registro.tsx`), pero al marcar hoy siempre es «yo» (o la persona sin móvil, si soy admin). No se puede decir «lo hizo Juan». | Sí, sin paso extra       |
| 26  | Botones de dos líneas con el texto centrado       | `buttonLabel` no tiene `textAlign: 'center'`: con letra grande o textos largos («Hacer lo urgente · 3 tareas · ~25 min») la segunda línea queda a la izquierda.                                                                 | Sí, trivial              |

### Análisis

**20 · Duración estimada.** Tody y Sweepy dan a cada tarea de su catálogo un tiempo típico, y
Sweepy lo usa para equilibrar el día. Lo que hay que mejorar es el valor por defecto, no la
mediana de mediciones (`estimateMinutes`), que está bien.

- Cada tarea de las plantillas tiene su tiempo típico aproximado. Ejemplos: «Sacar la basura»
  5 min, «Hacer la cama» 3, «Fregar los platos» 15, «Limpiar el baño» 30, «Planchar» 45,
  «Limpiar la nevera» 40, «Cambiar las sábanas» 15.
- Las tareas propias toman el tiempo de la plantilla más parecida por palabras clave
  («basura», «sábanas», «horno», «cristales»…). Si no se parecen a ninguna, se usa la intensidad
  como ahora.
- Las tareas sin mediciones se recalculan una vez al actualizar. Las que tienen mediciones no se
  tocan: lo medido gana a lo estimado.
- La estimación ya usa solo las completadas con cronómetro (`refreshEstimate` filtra por
  `timed`), así que no se alimenta de sí misma. Pero sin mediciones vuelve a
  `defaultMinutes(intensidad)`: tiene que pasar a usar el tiempo típico de la tarea.
- La ficha dice «~15 min (aproximado)» mientras no haya mediciones y «~12 min (medido)» cuando ya
  las hay. Así la cifra no promete precisión que no tiene.
- **Riesgo:** son promedios aproximados, no de un estudio. Se presentan como orientación y la
  medición los sustituye.

**21 · Duplicados.** Las apps de tareas generalistas (Todoist, To Do) no avisan, pero en un hogar
compartido con sincronización el duplicado es más probable. La pauta es **prevenir sin
bloquear** (heurística de prevención de errores):

- Al escribir el nombre, en el formulario o al añadir rápido, si ya hay una tarea **parecida en
  la misma habitación**, sale un aviso en línea: «Ya existe «Sacar la basura» en Cocina ·
  Ver». No hay diálogo, y se puede crear igual.
- Para decidir que se parecen se comparan las palabras significativas: sin tildes ni
  mayúsculas, sin artículos y con plurales simples («los platos» ≈ «plato»). Cuentan si coinciden
  casi todas.
- Tras sincronizar, si dos personas crearon la misma tarea a la vez, Hoy enseña una tarjeta:
  «Parece que «Regar las plantas» está dos veces en Terraza · Revisar». La revisión permite
  **fusionar** (se queda la más antigua y se le pasa el historial de la otra) o «No son la
  misma».
- La misma tarea en habitaciones distintas no es un duplicado: es lo que hace «varias
  habitaciones» (0.22).

**22 + 24 · Filtro y orden encima de la lista.** Material 3 propone **chips de filtro** encima
de la lista. Microsoft To Do y Any.do muestran el orden activo con una etiqueta que se puede
tocar; Tody y OurHome filtran por persona («Mis tareas / Todas»). Propuesta:

- Una sola fila de chips bajo el título de Hoy: **[Para mí ▾]** y **[Orden: Estado ▾]**. Cada
  chip dice cómo está la lista y se toca para cambiarlo. Se quita el icono de la cabecera.
- **Persona:** «Para mí» (por defecto), «Todas» o el nombre de cada persona. Sustituye a la
  sección «De María», que desaparece. Con «Todas», cada fila ya muestra a quién le toca. En un
  hogar de una persona no sale.
- **Orden:** Estado, Habitación, **Más cortas primero** (minutos) y **Más ligeras primero**
  (intensidad). Los nombres explican la diferencia, y con la 20 ya darán listas distintas
  (p. ej. «Planchar» es ligera pero larga).
- La elección se guarda en el móvil, como ahora el orden.

**23 · Hogarín en el botón flotante.** Es el patrón **botón flotante que se despliega** de
Material 3 (FAB menu). Finch y Duolingo demuestran que una mascota en un punto fijo crea apego.
El riesgo conocido es el «efecto Clippy»: un ayudante que interrumpe o esconde lo importante.
Condiciones para hacerlo bien:

- La cara de Hogarín (con su expresión del momento) sustituye al +. Al tocarla, las opciones se
  despliegan hacia arriba con una animación corta, que respeta «reducir movimiento» del
  sistema:
  - **Nueva tarea**, la primera y más cerca del dedo, para que crear siga a dos toques;
  - **Hacer lo urgente**, solo si hay;
  - **Empezar una rutina**, solo si toca hoy;
  - **Cronometrar**;
  - **Pregúntale a Hogarín**.
- Se cierra tocando fuera o con atrás. En TalkBack se anuncia «Hogarín: acciones, menú» y cada
  opción como botón.
- El mensaje del bot (`CoachCard`) puede salir como **bocadillo** junto al botón en vez de
  como tarjeta en la lista. Así se gana espacio, y se cierra igual.
- Con la mascota oculta (Ajustes › Aspecto) vuelve el + normal con el mismo menú.
- El tutorial (paso «nueva») se actualiza para presentar el botón nuevo.

**25 · Quién la hizo.** OurHome y Sweepy asignan los puntos a quien marca. Preguntar en cada
toque añadiría fricción al gesto más frecuente de la app. Propuesta: **por defecto, quien
marca**, con dos formas de cambiarlo, sin pasos nuevos al marcar:

- En el aviso «Hecha» que sale al marcar: «Hecha por ti · **Cambiar**». Abre una hoja con las
  personas y «Juntos».
- En la ficha de la tarea y en «Hechas hoy», «Hecha por Ana» se puede tocar para corregir. Se
  reutiliza lo de `registro.tsx`, con su lógica de carga, logros y gastos.
- La carga del reparto, las estadísticas y los logros se van a quien la hizo, no a quien le
  tocaba. El reparto se equilibra solo con el tiempo.

**26 · Botones de dos líneas.** `textAlign: 'center'` en la etiqueta del botón común. Hay que
revisar también los chips y las opciones de las hojas, y probarlo con letra grande (mejora 4).

### Orden propuesto

1. **0.35** (hecha): 26, 20 y 22 + 24. Son pocos cambios, arreglan lo que hoy se ve roto (filtros que
   no filtran, orden que no cambia nada) y dejan los chips listos. Después, peticiones sueltas:
   0.35.1, «Más» de la ficha como desplegable; 0.36, ausencias por días en un calendario.
2. **0.37** (hecha): 25 (quién la hizo) y 21 (duplicados al crear y tarjeta tras sincronizar, con
   fusión).
3. **0.38** (hecha): 23 (Hogarín en el botón flotante con menú; el mensaje del día sigue como
   tarjeta en la lista), con el tutorial actualizado, y Hogarín en el widget.
4. **0.40** (hecha): 14 (búsqueda global de tareas por nombre, habitación y pasos).
5. **0.41** (hecha, a petición): confeti al marcar tareas, lluvia al acabar lo de hoy o una rutina
   y estallido dorado con los logros, con ajuste para quitarlo.
6. **0.42** (hecha): 16 (auditoría de contraste y TalkBack, con prueba automática de la paleta;
   ver `auditoria-accesibilidad.md`). Falta recorrerla con el móvil (5.53 y 5.54).
7. Guion de la prueba con 3–5 personas (15): `prueba-con-usuarios.md`. Falta hacerla y repetirla
   después de los cambios.

## Qué medir

El registro local de la app (`app_log`) puede guardar, sin datos personales ni envío a ningún
servidor:

- **Tiempo hasta la primera tarea hecha** desde que se instala.
- **Dónde se completa**: Hoy, widget, aviso, temporizador o detalle.
- **Aplazamientos** frente a completadas, y **vencidas acumuladas** por semana.
- **Uso de cada pantalla de Hogar**, para confirmar qué funciones merecen estar más a mano.
- **Abandono del primer uso**: en qué pantalla se sale sin terminar.

Y, con el buzón (19), lo que piden quienes usan la app: cuántas sugerencias de cada tipo llegan
y sobre qué pantallas.
