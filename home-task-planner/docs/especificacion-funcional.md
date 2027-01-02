# Especificación funcional — Hogarín (MVP)

_Versión 0.3 · diciembre 2026 · basada en [benchmarking.md](benchmarking.md)._

## 1. Decisiones de producto

| #   | Tema                    | Decisión                                                                                                                          |
| --- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Modelo de planificación | Híbrido: frecuencia + barra de urgencia.                                                                                          |
| 2   | Próxima ocurrencia      | Se calcula desde la fecha en que se completó.                                                                                     |
| 3   | Reparto                 | Rotación automática por carga real (tiempo × intensidad) + **tareas conjuntas** que hacen los dos. Cambio manual siempre posible. |
| 4   | Esfuerzo                | Intensidad 1–3 declarada; la carga se calcula con el tiempo medido (ver §4).                                                      |
| 5   | Habitaciones            | Obligatorias, con plantillas de tareas.                                                                                           |
| 6   | Fuera del MVP           | Compras, gastos, dinero, chat.                                                                                                    |
| 7   | Público                 | **Parejas** que conviven (diseño pensado para 2), pero se pueden **añadir más personas** al hogar.                                |
| 8   | Vencidas                | Se marcan con días de retraso y se pueden aplazar; sin penalización.                                                              |
| 9   | Avisos                  | Aviso diario por tarea, **hora configurable por tarea y por persona**, y **rutinas**.                                             |
| 10  | Ausencias               | Vacaciones del hogar y ausencia individual.                                                                                       |
| 11  | Cuentas                 | **Sin cuenta**; el hogar se comparte por invitación. Código de recuperación + **copia de seguridad opcional**.                    |
| 12  | Negocio                 | Gratis.                                                                                                                           |
| +   | Temporizador            | Cronómetro **opcional en todas las tareas** para estadísticas y para ajustar la rotación.                                         |
| +   | Tareas conjuntas        | La carga cuenta **entera para cada participante**. Su tiempo y estadísticas van en un apartado propio, **«Ambos»**.               |
| +   | Calendario              | Historial de quién hizo qué cada día y **planificación** de tareas y rutinas por fecha, hora y persona.                           |
| +   | Sugerencias             | Formulario inicial de preferencias y rutina diaria de cada persona, editable después.                                             |

## 2. Conceptos

- **Hogar**: nombre, miembros (2 o más), estado (activo / vacaciones), copia de seguridad (activada / no).
- **Miembro**: nombre, color, dispositivo, preferencias, rutina diaria, ausencias.
- **Habitación**: nombre, tipo (cocina, baño…) para plantillas.
- **Tarea**: título, habitación, frecuencia (días), intensidad 1–3, modo (individual rotativa · individual fija · conjunta), hora de aviso por persona, duración estimada.
- **Ocurrencia**: instancia de una tarea o rutina con fecha prevista, responsable(s), estado (pendiente · hecha · aplazada) y, si se planificó a mano, **fecha/hora fijadas**.
- **Registro**: ocurrencia completada: quién (una persona o varias si es conjunta), cuándo, minutos (cronometrados o estimados).
- **Rutina**: lista ordenada de tareas con franja horaria, días de la semana y dueño (persona u hogar).

## 3. Historias de usuario y criterios de aceptación

### M1 · Alta sin cuenta e invitación

**HU1.1** Como primera persona, quiero crear el hogar sin registrarme para empezar en menos de 2 minutos.

- El hogar se crea solo con nombre del hogar y nombre/color propio; no se pide email ni contraseña.
- Se genera un **código de recuperación** que se muestra una vez y se puede consultar en Ajustes.

**HU1.2** Como miembro, quiero invitar a las personas con las que vivo con un enlace o QR.

- La invitación es de un solo uso y caduca a las 48 h.
- Se pueden añadir personas en cualquier momento (Hogar › Invitar); la experiencia está optimizada para 2.
- Al aceptar, el nuevo dispositivo sincroniza tareas, habitaciones y rutinas, y la persona hace su formulario inicial.
- Una persona nueva entra en la rotación con carga igual a la media del hogar, para no acaparar tareas al principio.
- Se puede sacar a una persona del hogar; su historial se conserva en las estadísticas.

**HU1.3** Como miembro que cambia de móvil, quiero recuperar el hogar.

- Con el código de recuperación, o con una invitación de reingreso generada desde el móvil de otro miembro.
- Al reinstalar la app o pasar a un móvil nuevo con la copia de seguridad de Android (Google), el hogar vuelve solo, sin escribir el código. Si no se puede (sin copia de Android o con un código ya cambiado), Hoy avisa arriba de que el móvil no tiene acceso, con el botón para recuperarlo.

**HU1.5** Como miembro, quiero enterarme al momento de lo que pasa en casa (0.19.0).

- Cuando alguien pide una tarea, responde a una petición o cambia algo, los móviles de las demás personas se enteran en segundos, aunque tengan la app cerrada: sincronizan solos, avisan de las peticiones y actualizan el widget.
- El aviso que viaja por Google no lleva ningún dato del hogar, solo «sincroniza ya».
- Es opcional: hace falta un proyecto de Firebase (ver la guía de puesta en marcha). Sin él, los cambios llegan al abrir la app.

**HU1.4** Como miembro, quiero activar una copia de seguridad opcional.

- Desactivada por defecto; se activa en Ajustes › Copia de seguridad.
- Copia cifrada automática (diaria) en el almacenamiento en la nube del propio móvil, o exportación manual a archivo.
- Restaurar desde la copia recupera hogar, tareas, rutinas, preferencias e historial.

### M2 · Formulario inicial y sugerencias

**HU2.1** Como persona nueva, quiero responder un formulario corto para recibir un plan a mi medida.
Cada miembro lo rellena en su dispositivo (≤ 2 min, se puede saltar):

1. **Rutina diaria**: hora de levantarse y acostarse, días y horario fuera de casa (trabajo/estudio), días de teletrabajo.
2. **Preferencias**: lista de tareas habituales marcadas como _me gusta · me da igual · prefiero evitar_.
3. **Nivel de exigencia** del hogar: relajado · normal · exigente (ajusta frecuencias sugeridas).
4. **Habitaciones** de la vivienda (solo quien crea el hogar).

**HU2.2** Como persona, quiero recibir sugerencias acordes a mis respuestas.

- Lista de tareas por habitación con frecuencia según exigencia; se aceptan, editan o descartan una a una o en bloque.
- Asignación inicial que favorece las tareas marcadas «me gusta» y evita las «prefiero evitar» mientras el reparto siga equilibrado.
- Horas de aviso propuestas en las franjas libres de cada persona.
- Rutinas sugeridas (p. ej. «Mañana», «Antes de cenar»).

**HU2.3** Como persona, quiero cambiar mis respuestas más adelante.

- Perfil › Preferencias y rutina; al guardar, la app ofrece **regenerar sugerencias** sin tocar lo ya aceptado salvo confirmación.

### M3 · Habitaciones

- Crear, renombrar, ordenar y eliminar habitaciones; al crear se ofrecen las tareas de su plantilla.
- Cada habitación muestra su **estado** (§4) y la próxima tarea.

**HU3.1** Como persona, quiero poner al día una habitación de una vez (0.34.0).

- «Hacer lo urgente» en la tarjeta de la habitación (si tiene pendientes) y dentro de ella, con «N tareas · ~M min».
- Recorre sus tareas sin hacer **vencidas y de hoy**: primero las vencidas, de más a menos urgente; luego las de hoy. Funciona como el modo rutina (M8): cronómetro encadenado, «Hecha · siguiente» (en una compra pide el coste), «Saltar», «Pausar» y «Terminar lo urgente», y un resumen con lo hecho, los minutos y lo saltado.
- La lista se fija al empezar. Si se cierra la app, se retoma en la tarea que se cronometraba; «Hecha» en la notificación pasa a la siguiente urgente de la habitación.
- Si ya hay otro temporizador en marcha, pregunta antes de descartarlo.

### M4 · Tareas

**HU4.1** Crear/editar tarea: título, habitación, frecuencia (diaria · semanal · cada X días · mensual), intensidad, modo y avisos.

- **Varias habitaciones a la vez** (0.22.0): al crear, se pueden marcar varias habitaciones (o «Todas»); se crea una tarea en cada una, con su propio seguimiento, urgencia y reparto. También desde Habitaciones › «Seleccionar» (o mantener pulsada una habitación): se marcan las habitaciones y «Añadir tarea a N habitaciones». Al editar, cada tarea es de una sola habitación.
- Modo **individual rotativa** (por defecto), **individual fija** (siempre la misma persona) o **conjunta** (dos o más personas a la vez; con 2 miembros, «Ambos»).
- Duración estimada inicial: el **tiempo típico** de su tipo según el nombre (p. ej. basura 5 min, baño 30, planchar 45; 0.35.0) o, si no se parece a ninguno, según intensidad (10 / 25 / 45 min). La ficha dice si es «aproximado» o «medido».

**HU4.2** Como persona, quiero apuntar algo que solo hay que hacer una vez («Llamar al fontanero»).

- Frecuencia «Una vez», con fecha opcional. Sin fecha aparece cada día en Hoy hasta hacerla; con fecha, ese día, y si no se hace queda vencida.
- Se reparte, se puede pedir a otra persona, planificar, aplazar y cronometrar como las demás, y avisa a la hora de siempre.
- Al hacerla desaparece al día siguiente (ese día sigue en «Hechas» para poder deshacer). Queda en el historial y las estadísticas.

**HU4.3** Como hogar que usa Bring! para la compra, queremos llegar a la lista desde Hogarín.

- Un carrito en Hoy abre Bring!; las tareas de compra («Hacer la compra», «Comprar bombillas») llevan su propio carrito y un botón «Abrir Bring!» en el detalle.
- Si Bring! no está instalada, se abre su ficha en Google Play. Se puede ocultar en Hogar.

**HU4.4** Como hogar, queremos que una tarea genere otra unos días después (0.23.0): hecha «Lavadora de color», «Recoger tendedero de color» dos días después.

- En Frecuencia, «Después de otra tarea»: se elige la tarea anterior (buscando por nombre) y la espera (el mismo día, 1, 2, 3, 7 días u otra, hasta 60).
- Mientras la anterior no se hace, la encadenada **espera**: no sale en Hoy, ni en el widget, ni avisa, ni cuenta como vencida. En el calendario y en su detalle se ve cuándo tocaría si la anterior se hace el día previsto.
- Al hacer la anterior, la encadenada toca N días después (el aviso de «hecha» lo dice) y desde entonces es como cualquier otra: se reparte, avisa, puede vencer, aplazarse o planificarse. Al hacerla vuelve a esperar a la siguiente vez. Deshacer la anterior la devuelve a la espera.
- Se pueden encadenar varias (lavadora → tendedero → doblar). No se permiten ciclos, ni ir detrás de una tarea de «Una vez».
- Si se borra la anterior, la encadenada queda suelta y sigue con la frecuencia de la que dependía. Planificarla a mano en el calendario la saca de la espera.
- **Aviso si falta la anterior (0.80.0, lienzo de UX 19).** Al marcar una encadenada que espera (en Hoy, una habitación, su detalle o «Hecha» desde un aviso), Hogarín pregunta «Falta «X»» con **Marcar las dos como hechas**, **Marcar solo esta** y **Cancelar**; si la anterior es de otra persona en un hogar compartido, también **Pedírselo al grupo…** (texto listo: «¿Alguien puede hacer «X»? «Y» va después.»). En las listas, toda encadenada lleva una etiqueta con cadena: **«Después de «X»»** si la anterior ya está hecha (0.80.3) y **«Espera a «X»»** si falta (en lugar de «Toca mañana») y la anterior, cuando toca hoy o está vencida, **«Bloquea «Y»»** («Bloquea N tareas» si son varias). TalkBack lee la etiqueta con la fila.

**HU4.5** Como hogar, queremos tareas que tocan días concretos y no «cada N días» (0.25.0): la basura los martes y viernes, el reciclaje el primer sábado de cada mes, pagar algo el día 1.

- En Frecuencia, «Días concretos»: **días de la semana** (uno o varios, con atajos «Lun–Vie» y «Fin de semana»), **un día de la semana al mes** (1.º, 2.º, 3.º, 4.º o último lunes…domingo) o **un día del mes** (1–31; los meses más cortos, su último día). El formulario dice cuándo toca la próxima.
- Toca esos días y, si no se hace, queda vencida hasta hacerla. Al hacerla, la siguiente es el próximo día del patrón. Hecha un día que no toca, cuenta para la vez más cercana: «martes y viernes» hecha el lunes (adelantada) vuelve el viernes; hecha el miércoles (tarde), también el viernes.
- Se reparte, avisa, se aplaza, se planifica y sale en el calendario y en el reparto de la semana como las demás, solo los días que tocan. Los días de vacaciones del hogar se saltan.
- En la lista se ve el patrón («Los martes y viernes») en vez de la frecuencia. No entra en las sugerencias de frecuencia.

**HU4.6** Como persona del hogar, quiero que una tarea tenga pasos («espejo», «lavabo», «váter», «suelo») para no olvidarme de nada y saber por dónde voy (0.28.0).

- En el formulario de la tarea, «Pasos (opcional)»: hasta 20, de 80 caracteres como mucho; se pueden cambiar de nombre, subir y quitar. Lo escrito en «Nuevo paso» sin pulsar «+» también se guarda.
- En el detalle de la tarea y en el temporizador, la lista de pasos para ir marcándolos, con «N de M» y «Desmarcar todos». La marca se sincroniza: otra persona ve por dónde va.
- En Hoy y en la habitación, la fila dice «2/5 pasos».
- Al marcar la tarea como hecha, los pasos se desmarcan para la próxima vez. Deshacer la tarea no vuelve a marcarlos.
- **Orden lógico (0.105, lienzo de UX 49.1, DL1–DL5 A):** catálogo `domain/logicalOrder.ts` (por título, sin tildes): recoger u ordenar → quitar el polvo, aspirar o barrer, fregar el suelo; polvo → aspirar o barrer, fregar; aspirar o barrer → fregar el suelo o la fregona; hacer la cama o cambiar las sábanas → aspirar; platos → encimera y suelo; encimera → suelo; espejo, lavabo o inodoro → suelo; lavadora → tender → planchar (estas dos, en cualquier habitación). Vale entre tareas de la misma habitación (o con una de toda la casa) y no entre las ya encadenadas. **No bloquea**: en Hoy, dentro de cada grupo, lo que va antes sale delante (salvo con «Mi orden», que manda) y la de después lleva «Después de «…»» mientras la anterior siga pendiente; en Compacta va al principio de la línea de datos y en Mínima no se escribe (lo lee TalkBack; la cadena, con un icono de enlace junto a los minutos): ninguna fila crece. En el reparto automático, al recalcular y en el reparto de la semana cuenta como una cadena si las dos caen el mismo día. En la ficha, «Orden»: cada orden con «Lógico» (tocar lo quita o lo vuelve a poner), «Propio» (tocar pregunta si quitarlo), y «Hacer antes que…» / «Hacer después de…». Se guarda para todo el hogar en `household_settings.task_order` (como mucho 20 quitados y 20 propios).
- **Guías de tareas (0.105, lienzo de UX 45):** si el título de la tarea se parece a una de las tareas de las plantillas (sin distinguir tildes ni mayúsculas: fregar platos, basura, encimera, fregar el suelo o fregona, nevera, baño, toallas, espejo o cristales, aspirar, polvo, recoger u ordenar, hacer la cama, sábanas, lavadora, tender, planchar, regar, barrer, zapatero), la ficha muestra «ⓘ ¿Cómo se hace?». La guía tiene qué necesitas, de 3 a 6 pasos de 80 caracteres como mucho, un truco y, con productos, un aviso de seguridad. «Usar como pasos de esta tarea» sustituye los pasos (pregunta si ya había). «Buscar un vídeo en YouTube» abre `youtube.com/results?search_query=cómo …` fuera de la app tras avisar; no se incrusta nada. Aviso de primera vez: solo si la tarea te toca a ti, no está hecha y esa guía no se ha abierto en este móvil; «No volver a mostrar» lo quita para todas. Las guías vistas y el ajuste se guardan solo en el móvil. **Apartado «Cómo se hace» (lienzo 45.2: TG6 C, TG7 A, TG8 A):** todas las guías agrupadas (Cocina, Baño, Ropa y cama, Toda la casa, Fuera y plantas) con buscador sin tildes; se abre desde la fila de herramientas de Casa y desde Ayuda. Buscar muestra hasta 4 guías que coincidan con el texto y abre la guía en ese apartado. Sin tarea no se ofrece «Usar como pasos». **Ideas para tu casa (lienzo 46.1):** catálogo `domain/ideas.ts` (15 tareas y 7 mejoras) con condición (tipo de habitación, aparato, mes, tarea relacionada) y una expresión que detecta si una tarea del hogar ya lo cubre. Pantalla `/ideas` desde la fila de herramientas de Casa; aviso con las ideas no vistas (`ui.ideasSeen`), descartadas en `ui.ideasDismissed`, ambas solo en el móvil. Las ideas sin habitación se crean como tarea de toda la casa. **Ajustes (lienzo 46.3, PP1 A y PP2 A):** chips arriba que saltan a cada sección visible, y «Reportar un error» como botón propio en la sección Ayuda.
- Al crear la tarea en varias habitaciones, cada una lleva sus pasos. Al cambiar los pasos, los que siguen conservan su marca.
- Las versiones anteriores sincronizan igual, pero sin ver los pasos.

**HU4.7** Como persona del hogar, quiero añadir una tarea escribiendo una frase (0.33.0).

- En Hoy y en cada habitación, el campo «Añadir tarea…». Entiende cada cuánto («a diario», «cada 3 días», «cada dos semanas», «cada mes», «semanal»), días de la semana («los martes y viernes», «cada sábado», «de lunes a viernes», «los fines de semana»), una vez («hoy», «mañana», «pasado mañana», «el lunes», «una vez») y la habitación («en la cocina», «del baño»; sin tildes también). Lo que no entiende queda en el nombre; sin indicaciones, semanal.
- Debajo dice lo que ha entendido («Regar las plantas» · Cada 3 días · Terraza). Sin habitación en la frase: en Hoy, la primera; en una habitación, esa.
- Se crea con intensidad media y sin pasos; el aviso de abajo deja deshacerlo. «Más opciones» abre el formulario con lo entendido ya puesto.

**HU4.8** Como persona del hogar, quiero un formulario de tarea sencillo (0.33.0).

- (Hasta 0.100; desde 0.101 todo está a la vista: frecuencias, «Temporada ›», «Esfuerzo» y «+ Añadir pasos».) A la vista: nombre, habitación y frecuencia (una vez, diaria, cada 2 o 3 días, semanal, cada 2 semanas, mensual u otra). «Más opciones» despliega días concretos, después de otra tarea, intensidad y pasos; al editar se abre solo si la tarea ya usa algo de eso.

**HU4.9** Como hogar, no queremos la misma tarea dos veces en una habitación (0.37.0).

- Al escribir el nombre (formulario y «Añadir tarea…»), si ya hay una **parecida en la misma habitación** sale un aviso en línea «Ya existe «…» en …» (en el formulario, con «Ver»). No bloquea: se puede crear igual. En habitaciones distintas no es duplicado.
- «Parecida»: mismas palabras sin tildes, mayúsculas, signos, artículos ni plurales simples, o casi todas (al menos dos en común y 3 de cada 4).
- Si ya hay parejas repetidas (p. ej. dos personas la añadieron a la vez sin conexión), Hoy enseña «¿Tarea repetida?» con «Revisar». En **Tareas repetidas**, por cada pareja: «Quedarse con «A»» o «con «B»» (la otra se borra y su historial, lo que iba detrás y sus rutinas pasan a la que queda; se mantienen los ajustes de la elegida) o «No son la misma» (no vuelve a avisar en este móvil).

**HU4.10** Como persona del hogar, quiero ver lo que he aplazado y deshacerlo si cambio de idea (0.37.1).

- Hoy tiene la sección «Aplazadas» (ver M5) y la ficha de una aplazada dice hasta cuándo y ofrece «Quitar aplazamiento».

**HU4.11** Como persona del hogar, quiero buscar una tarea sin recorrer las habitaciones (0.40.0).

- Una lupa en la cabecera de Hoy y de Habitaciones abre **Buscar**: un campo con el teclado abierto que busca mientras se escribe en el nombre, la habitación y los pasos de cada tarea, sin tildes ni mayúsculas. Cada palabra tiene que aparecer en alguno de los tres («limpiar cocina» encuentra «Limpiar la nevera» de Cocina).
- Primero lo que empieza como lo buscado, luego lo que lo tiene en el nombre, luego por habitación y por último por paso. Cada resultado dice su habitación y cuándo toca («toca mañana», «vencida hace 2 días», «hecha hoy», «espera a otra tarea») y, si coincide un paso, «Paso: …»; tocarlo abre su ficha. Hasta 50 resultados.
- Las habitaciones cuyo nombre coincide salen arriba como botones para abrirlas. Sin resultados: «No encuentro nada» con «Crear «…»», que abre el formulario con ese nombre.

**HU4.12** Como persona del hogar, quiero que hacer las cosas se celebre (0.41.0).

- Al marcar una tarea (con el ✓, deslizando, desde su ficha o en una rutina), sale un estallido de confeti desde donde la marcaste.
- Al hacer lo último de hoy (justo cuando sale «¡Todo hecho por hoy!») o acabar una rutina, llueve confeti por toda la pantalla. Abrir la app con todo ya hecho no lo repite.
- Con cada logro, un estallido dorado bajo el aviso del trofeo.
- El confeti no tapa ni recoge toques y TalkBack no lo lee. Se ajusta en Ajustes › Aspecto › «Confeti» (Nada, Poco, Normal o Mucho, desde la 0.107) y no sale con «Quitar animaciones» del móvil.
- **Al estilo de Hogarín (0.75, lienzo de UX 13):** las piezas son tiras, puntos, ✓ y estrellas, planas y con un contorno oscuro de su mismo color, como la mascota. Las tiras y los ✓ dan vueltas en 3D y caen frenados por el aire, meciéndose. Un 30 % de la fiesta lleva el color elegido de Hogarín. Tarea hecha: un anillo se abre desde el ✓ y sale un estallido corto. Todo hecho: dos cañones desde las esquinas de abajo, después algo de lluvia, y Hogarín salta en la tarjeta (que lleva contorno). Rutina completa: lluvia. Logro: el aviso baja con un rebote, lleva el contorno del color del trofeo y lo recorre un brillo; luego cae lo dorado. Racha que sube por lo que acabas de marcar: la llama de la tarjeta del día salta y suelta chispas.
- **Microanimaciones (0.75):** al marcar, el círculo se aplasta y rebota, se rellena con contorno y el ✓ se dibuja de un trazo; a los 0,4 s la fila sale hacia la derecha y pasa a «Hechas hoy» (0,7 s en total). El anillo de la tarjeta del día avanza con un rebote y la cifra da un saltito. Hogarín, en la cabecera de Hoy, guiña y salta en su sitio; en reposo «respira» muy despacio (no con «Quitar animaciones» ni con el ahorro de batería). «Deshacer» sube con un rebote. Al abrir Hoy, Rutinas o Casa, las filas entran una tras otra; las hojas inferiores suben con un pequeño rebote sobre un fondo que aparece fundido, y al cambiar de pestaña el contenido entra un poco de lado. Con «Quitar animaciones», todo aparece sin moverse.
- **Hogarín vivo (0.76, lienzo de UX 14):** en las listas vacías y en la ayuda, Hogarín se mueve según su cara: dormido le salen zetas que suben, pensando aparecen burbujas y ladea la cabeza, preocupado tiembla, sorprendido o celebrando salta, y si no, respira. Las esperas (análisis, invitar, copia, recuperar y unirse) muestran a Hogarín echando humo por la chimenea en lugar de la rueda del sistema; al acabar la copia, salta un ✓. En Hoy, Calendario y Casa se puede deslizar hacia abajo para sincronizar (solo si el hogar se sincroniza): Hogarín asoma por arriba con humo («Buscando cambios…») y al acabar dice «Al día» (o «Sin conexión ahora»). Los errores explicados se agitan, vibran con el efecto de error de Android y llevan a Hogarín preocupado.
- **Pantallas con vida (0.76):** al conseguir un logro, la medalla del aviso da una vuelta. La primera vez que se abren Logros o Estadísticas desde que se abrió la app, las barras crecen una tras otra y las cifras cuentan hacia arriba. Los pasos de una tarea se marcan como las tareas (el cuadro se aplasta y el ✓ se dibuja); al marcar el último, Hogarín guiña y propone «Marcar como hecha». El cronómetro lleva un anillo con contorno que se llena hasta el tiempo estimado y late al llegar; al terminar, confeti y Hogarín salta. El menú del botón de Hogarín sale en abanico y el + gira hasta ser una ×. Los botones principales tienen canto y se hunden al pulsarlos; los demás, los chips y los iconos se aplastan un poco; los interruptores son de Hogarín, con contorno y un botón que cruza con rebote. En las novedades y en cada paso de la bienvenida, Hogarín cae con un rebote y suelta estrellas. Sin bucles con «Quitar animaciones» ni con el ahorro de batería.

**HU4.13** Como persona del hogar, quiero ver de un vistazo el máximo de tareas sin desplazar (0.77.0, lienzo de UX 15).

- Tamaño de las filas en Hoy › Ver › «Tamaño de las filas»: **Cómoda** (la de antes: hasta tres líneas, barra de urgencia y «…»), **Compacta** (por defecto: título en una línea y datos en otra, unos 56 dp) o **Mínima** (una línea con el título y los minutos, unos 44 dp). Se guarda en el móvil y vale en Hoy, en la lista de cada habitación y en el día del calendario.
- En compacta y mínima: la urgencia es una franja de color a la izquierda (la vencida conserva el «!» del título); el estado («Se la has pedido a Luis», «Toca mañana» en una habitación) va al principio de la línea de datos; «una vez, sin fecha» se abrevia «puntual» y desaparece el «~». La persona asignada es una inicial pequeña al principio de los datos (en mínima, a la derecha) y no sale en un hogar de una persona. No hay «…»: el menú de la tarea sale con una pulsación larga y sigue en las acciones de TalkBack; deslizar sigue marcando o aplazando. El círculo se dibuja más pequeño pero mantiene 48 dp de zona táctil.
- Aplazadas agrupadas por el día al que vuelven, con subtítulos «Mañana · 3», «5 ene · 1»…; la fila ya no repite «Aplazada hasta…». Cada día se pliega tocando su subtítulo (0.115.1); los días ya pasados se olvidan.
- Las secciones plegadas de Hoy (Vencidas, Para hoy, Aplazadas, Hechas hoy) se juntan en una fila de chips arriba; tocar uno la despliega. Las abiertas llevan una cabecera más baja.
- El botón de Hogarín se aparta hacia abajo al bajar por la lista y vuelve al subir un poco o al llegar arriba (en todas las densidades).

**HU4.14** Como persona del hogar, quiero leer la fecha de Hoy de un vistazo, en una línea, aunque use letra grande (0.80.0, lienzo de UX 18).

- La fecha de la cabecera usa la forma más larga que cabe en una línea junto al saludo y los iconos: «Sábado, 26 de diciembre», «Sáb, 26 dic» o «Sáb 26». Nunca reduce la letra. TalkBack lee siempre la larga.
- Los nombres de días y meses salen de un solo sitio (`domain/dateNames.ts`): en español, las tablas de siempre (no cambia ningún texto); en otros idiomas, Intl. Es el primer paso del plan de traducciones; los idiomas se añadirán después de publicar (decisión T8).

**HU4.13** Como persona con baja visión o que usa TalkBack, quiero poder leer y manejar la app (0.42.0).

- Todo el texto cumple WCAG AA (4,5:1) y las marcas con información (casillas, estado, urgencia), 3:1, en tema claro y oscuro. Lo comprueba una prueba automática con toda la paleta.
- Cada fila de tarea lee nombre, estado, habitación, pasos y nota; las barras de progreso dicen su porcentaje; los emojis con significado tienen etiqueta en palabras.
- Los objetivos táctiles miden al menos 48 dp. Detalle en `docs/auditoria-accesibilidad.md`.

**Invitaciones por enlace web (0.42.1).** El QR y el enlace de «Invitar a alguien» son `https://…/hogarin/?t=<token>`: se abren con cualquier cámara y se pueden tocar en WhatsApp o en el correo. La página de descarga, con `?t=`, enseña arriba «Te han invitado a un hogar»: descargar la app, «Abrir en Hogarín» (abre la app con la invitación; si no está instalada, vuelve a la página y lo dice) y «Copiar el código». La app sigue aceptando los enlaces `hogarin://unirse?t=…` y el código suelto. Al unirse o crear un hogar, el tutorial sale siempre, aunque en ese móvil ya se hubiera visto.

**HU4.14** Como miembro, quiero quitar una tarea de hoy diciendo por qué, sin que cuente como hecha (0.44.0).

- Menú «⋯» de la fila (y acción de TalkBack) › «Eliminar tarea». No sale en las tareas de una sola vez.
- Motivo obligatorio: «No tengo tiempo», «No es necesario» u «Otra» (con texto opcional de hasta 140 caracteres).
- La tarea sale de la programación y vuelve en su siguiente vez, contando desde hoy como si se hubiera hecho, pero no suma a nadie ni a las rachas. Quita cualquier aplazamiento o día fijado. Se puede deshacer desde el aviso.
- Estadísticas › «Tareas eliminadas de Hoy»: total del periodo, barras por motivo, las 5 tareas que más se eliminan con su motivo principal, «Qué cambiar» (si «No es necesario», espaciarla; si «No tengo tiempo», ver el reparto) y los motivos escritos.
- Se sincroniza (tabla `task_skips`).

**HU4.15** Como miembro, quiero ver todas las tareas de cada habitación sin entrar en cada una (0.45.0).

- Habitaciones › interruptor «Ver todas las tareas en lista». Cada habitación muestra sus tareas (lo vencido primero; lo hecho hoy, al final) con cuándo toca, cada cuánto, la duración y quién la tiene. Tocar abre la ficha; el lápiz, «Editar la tarea»; «Añadir tarea» y «Hacer lo urgente» por habitación.
- La vista elegida se recuerda en el móvil.

**Reparto en la edición (0.45.0).** Rotar, «Siempre <persona>» o «Juntos» y, en las rotativas, a quién le toca ahora, están en «Editar la tarea» y se guardan con el resto del formulario. La ficha que se abre desde Hoy enseña quién la tiene y deja confirmar «La hicimos juntos» (y «Cambiar quién la hizo» en lo hecho), pero no cambia el reparto.

**Reparto con logística (0.45.0).** «Recalcular reparto», entre las personas empatadas en carga (a menos de un 15 %), da cada tarea rotativa a quien ese mismo día ya tiene una tarea encadenada con ella (pesa el doble) o en la misma habitación. Nunca a costa del equilibrio: con más diferencia de carga, gana quien menos lleva. La lista de cambios dice el motivo.

**HU4.16** Como miembro, quiero decir en qué momento del día se hace cada tarea y ver Hoy ordenado así (0.46.0).

- Formulario de la tarea (crear y editar) › «Momento del día»: Cuando sea, Mañana (hasta las 14:00), Tarde (de 14:00 a 20:00) o Noche (desde las 20:00). Se sincroniza (`tasks.day_part`).
- Hoy › Ordenar › «Momento del día»: grupos Mañana, Tarde, Noche y Cuando sea, plegables como los demás; dentro, lo vencido primero y luego por urgencia. El grupo del momento actual lleva «· ahora». Una tarea sin momento planificada hoy a una hora va al grupo de esa hora.
- La línea de la tarea añade «por la mañana / tarde / noche» (si no tiene hora fijada).

**HU14.12** Como miembro, quiero que Hogarín se vista para las fiestas (0.47.0).

- Disfraces según el día: gorro de Navidad (15 dic – 5 ene), gorro de fiesta (31 dic y 1 ene), corona (6 ene), antifaz (Carnaval: del sábado al martes antes del Miércoles de Ceniza, según la Pascua de cada año), corazones (14 feb) y sombrero de bruja (25 oct – 1 nov).
- **Disfraces renovados (0.105, lienzo de UX 44):** los 18 se redibujan con el objeto de la fiesta grande y siempre arriba (sombreros y coronas sobre el tejado; los demás objetos sobre la chimenea), fuera del brazo que saluda, y un toque de ambiente alrededor (copos, calabaza, corazones, destellos, confeti, farolillo pequeño). Con disfraz, el lienzo de la mascota es algo mayor para que quepa el objeto. En el botón redondo de Hoy sale sin el ambiente. El icono de fiesta de la app lleva el objeto (sin ambiente) sobre un degradado con el color de cada fiesta; el monocromo no cambia.
- **Disfraces encajados, saludo y franja (0.105, lienzo de UX 44.6):** cada objeto va anclado al pico del tejado, a la chimenea (sale de dentro: el borde de la chimenea va delante) o al borde del tejado; lleva el contorno oscuro del color de Hogarín y reacciona a la cara (salta al celebrar, sube al sorprenderse, se ladea si está preocupada, se cae de lado al dormir y entonces no hay ambiente). El gorro de Navidad lleva ribete recto y pompón; el lazo del 8M es el lazo violeta de solidaridad. El fondo del icono de fiesta lleva entre 30 y 70 adornos de la fiesta repartidos por todo el fondo, en una capa bajo el logo y sin tocarlo. El widget de Hoy (salvo en 4×1) lleva arriba el saludo de la fiesta y una guirnalda de adornos; los adornos que no se verían sobre el fondo del tema van en el color del cordel. Saludos: «¡Feliz…!» en las celebraciones; «8M · Día Internacional de las Mujeres», «Día de la Tierra», «Mes del Orgullo» y «Día de Muertos» sin felicitar; un festivo del calendario, con su nombre. El antifaz de Carnaval lleva agujeros para que se vean los ojos (en el icono, ajustado a los ojos del logo). Halloween tiene fondo naranja calabaza en el icono para que se vea el sombrero. Los días de reivindicación (8M, Día de la Tierra, Orgullo) no llevan adornos: el icono tiene solo el color de la fecha (lila suave con el lazo violeta; verde y azul; arcoíris), con el objeto con borde blanco para que destaque, y el widget una línea de ese color en lugar de la guirnalda. Desde la 0.105.1 (lienzo de UX 44.5, WG1 B), los widgets «Racha» y «Tiempo de hoy» llevan también la guirnalda arriba, a lo ancho y sin saludo, si miden al menos 80 dp de alto. «Racha» pasa a dos columnas, como el lienzo: a la izquierda la llama con la cifra y la frase (hasta dos líneas); a la derecha, Hogarín asomando desde el margen de arriba hasta el borde de abajo, como mucho la mitad del ancho, que se esconde antes que el texto si no cabe. Desde la 0.105.2, cada SVG de los widgets lleva el ancho y el alto de su caja: sin ellos, Android lo dibujaba en un cuadrado de 512 × 512 y lo encogía entero (la guirnalda salía diminuta y Hogarín asomando no llegaba al borde de abajo). Además, los dibujos salen con cualquier tamaño de widget: si no cabe la franja con saludo (Hoy en 4×1 o bajo) o el widget pequeño mide menos de 80 dp de alto, la guirnalda va fina (8 dp, con todos sus adornos a lo ancho); Hogarín en «Racha» se encoge (dejando al texto al menos 48 dp) en vez de ocultarse. Desde la 0.105.3 (lienzo de UX 50.1–50.3): «Racha» va todo centrado, como Duolingo: la llama con la cifra en una línea, la frase en otra (en estrecho, la corta: «¡Todo hecho!», «3 vencidas», «De vacaciones») y Hogarín asomando abajo en el centro, en el hueco que queda; la guirnalda va fina por debajo de 110 dp de alto para dejarle sitio. «Tiempo de hoy» lleva a Hogarín asomando abajo a la derecha (hasta un 36 % del ancho) y la cifra a la izquierda; si es más alto que ancho (≥ 150 dp de alto y < 300 de ancho), todo centrado con Hogarín debajo. En Hoy, Hogarín junto a «Hoy» mide 40 dp y, en el modo resumen, el hueco bajo la tarea destacada se llena con filas de una línea (la última con «+N más»). En fiestas, la guirnalda de los tres widgets va de borde a borde: el hilo nace a 6 dp del borde de arriba, justo donde lo toca la esquina redondeada; en Hoy el saludo va en su línea, debajo. Anchos mínimos: Racha 120 dp, Tiempo 180 dp y Hoy 300 dp, para que ningún texto se corte. El alto mínimo se queda en una fila (40 dp en Racha y Tiempo, 50 dp en Hoy; 0.105.4): Android cuenta las filas con la celda del móvil en horizontal, la más baja, y un alto mínimo mayor obligaba a dos filas, así que un widget ampliado ya no se podía reducir. En una fila muy baja, la cifra de Racha se encoge para que la frase quepa y Hogarín solo sale si sobra sitio. En Android 15+, la vista previa de los tres widgets en el lanzador se dibuja en fiestas con datos de ejemplo (en claro), el disfraz, la guirnalda y el saludo del día; al acabar la fiesta se quita y vuelve la imagen fija. Solo se cambia cuando cambia la fiesta o el color de Hogarín; si Android lo rechaza por ir muy seguido, se reintenta en el siguiente redibujo. El generador de iconos comprueba que el objeto cabe en la zona visible del icono adaptable (círculo de 66 dp de 108) y, si no, lo encoge hacia su anclaje.
- **Días internacionales (0.105, lienzo de UX 44.7):** Ajustes › Disfraces en fiestas › «Días internacionales de la ONU» (apagado de entrada) enciende 13 días: 22 mar Agua, 30 mar Cero Desechos, 7 abr Salud, 15 may Familias, 5 jun Medio Ambiente, 16 jun Trabajo Doméstico (OIT), 21 sep Paz, 16 oct Alimentación, 29 oct Cuidados y Apoyo, 25 nov Eliminación de la Violencia contra la Mujer, 3 dic Personas con Discapacidad, 5 dic Voluntariado y 10 dic Derechos Humanos. Encendidos, se puede quitar cada uno. Se muestran como un día de reivindicación: un símbolo pequeño sobre la chimenea (gota, flechas de reciclaje, corazón con latido, corazones, hoja, escoba, paloma, espiga, corazón en las manos, lazo naranja, símbolo de accesibilidad, mano alzada, llama), sin ambiente; icono con el color del día, sin adornos y el símbolo con borde blanco; widget con el nombre del día (sin felicitar) y una línea de su color. Si coinciden con una fiesta elegida o un festivo, manda la fiesta; van antes que el mes del Orgullo. Sin emblemas protegidos ni símbolos religiosos.
- Se ve en toda la app y en el widget. Opcional: Ajustes › «Disfraces en fiestas», debajo del interruptor de Hogarín (solo sale si Hogarín está activado; por defecto, sí). El texto del ajuste dice qué lleva hoy.

**HU4.17** Como miembro, quiero una tarea que afecte a toda la casa sin tener que repetirla en cada habitación (0.48.0).

- Formulario (crear y editar) › Habitación › «Toda la casa» (con más de una habitación): una sola tarea. Se edita, se marca, se aplaza y se reparte una vez.
- Cuenta como tarea de cada habitación: sale en su lista y en su progreso de hoy (y por tanto en el de la casa una vez por habitación). No entra en «Hacer lo urgente» de una habitación, que es para hacer allí.
- Duración = minutos por habitación × número de habitaciones. Es la que se apunta al marcarla, la que suma en el reparto y la que se muestra («~60 min (10 × 6 habitaciones)»). El cronómetro mide la casa entera y aprende lo que lleva por habitación.
- En Hoy › Ordenar › Habitación tiene su grupo «Toda la casa». Al borrar la habitación a la que apunta por dentro, pasa a otra.
- Se sincroniza (`tasks.whole_house`). Una versión anterior la ve como tarea de una sola habitación.

**Barra de urgencia en cuatro tramos (0.49.0).** La barra de cada tarea se llena con días desde la última vez ÷ cada cuánto toca. Verde por debajo del 50 %, ámbar del 50 al 80 %, naranja del 80 al 100 % (toca pronto o hoy) y rojo si está vencida (pasado el 100 %, o una puntual o encadenada con la fecha pasada). La explican un paso del tutorial («¿Y la rayita de colores?», sobre la primera tarea), la pregunta «¿Qué significa la barra de color…?» de «Pregúntale a Hogarín» y una pista de la primera vez en Hoy con la leyenda (se salta si ya se hizo el tutorial; «Ver los consejos otra vez» la recupera).

**Widgets «Racha» y «Tiempo de hoy» (0.50.0).**

- «Racha» (2 × 2): llama y días seguidos con todo lo mío al día (hoy suma cuando ya no queda nada), una frase («Te quedan 2 para seguir la racha», «¡Todo hecho por hoy!», «Hay 3 vencidas: ¡vamos!», «De vacaciones: la racha espera») y Hogarín en un círculo, con la cara del día y su disfraz. Sin Hogarín (Ajustes), solo la racha y la frase.
- «Tiempo de hoy» (3 × 2, fondo oscuro): «Te queda hoy» con los minutos de lo mío pendiente (vencidas incluidas) en grande y «N tareas · llevas X»; sin nada pendiente, «Hecho hoy» con lo hecho.
- Tocarlos abre la app. Se redibujan con el de Hoy. Ajustes › «Widgets en la pantalla de inicio» los pone con un toque.

**Quitar aplazamiento desde Hoy (0.51.0).** En la sección «Aplazadas» de Hoy, el menú «⋯» (y las acciones de TalkBack) de cada tarea ofrece «Quitar aplazamiento», que la devuelve a cuando le tocaba (si ya ha pasado, a Vencidas o Para hoy), con «Deshacer» en el aviso, y «Cambiar el día» (la hoja de aplazar).

**Apartados plegables en Calendario › Semana (0.52.0).** En el detalle del día, «Hecho» y «Queda»/«Previsto» son plegables: el título muestra siempre el número de tareas y los minutos, y el estado plegado se guarda en el dispositivo (clave local `calendario.collapsed`) y se mantiene al cambiar de día.

**«Todo el mes» en Calendario › Mes (0.116, lienzo de UX 56, CM1 B).** Debajo de la cuadrícula (o en el panel derecho en tablet), «Todo el mes · N tareas»: cada día del mes con algo tiene un subtítulo («jue 14 · 3»), plegable, y debajo las mismas filas que el día en Semana (lo hecho hasta hoy; lo previsto y las rutinas de hoy en adelante). Tocar una tarea prevista abre «Planificar» para cambiarla de día, hora o persona; una hecha, su registro. Por defecto se abren los 7 días desde hoy y se pliegan los demás; lo que se toca se guarda como excepción en `calendario.collapsed` (claves `mday:AAAA-MM-DD`, olvidadas a los 62 días). Tocar un día en la cuadrícula lo abre. Respeta el filtro de persona.

**Widget «Racha» en 2×1 (0.53.0).** El widget de racha ocupa por defecto 2×1 celdas (mínimo 110×40 dp, redimensionable): llama y número con la frase debajo a la izquierda, y Hogarín (con su disfraz si toca) en un círculo a la derecha. El widget «Tiempo de hoy» pasa a 3×1 (mínimo 40 dp de alto) con menos relleno (14×6 dp), para que el texto ocupe el widget sin franjas vacías.

**Widgets adaptables (0.54.0).** «Racha» y «Tiempo de hoy» se dibujan con el tamaño real que da Android (al añadirlos, al redimensionarlos y al actualizarse). «Racha» (fondo crema degradado, tinta oscura): llama y cifra arriba, frase de una línea (dos si el widget mide 130 dp o más; corta, sin «para seguir la racha», por debajo de 200 dp de ancho) y Hogarín asomando por el borde inferior, sin círculo, del alto que quede libre (mínimo 26 dp; si no cabe, se oculta antes que el texto). «Tiempo de hoy» (verde claro): título, cifra grande y línea de tareas con letras calculadas para que quepan; una barra de lo hecho frente a lo de hoy si el widget mide 90 dp de alto o más; por debajo de 200 dp de ancho la línea se queda en «N tareas». Diseño elegido tras un benchmark (Duolingo, Bienestar digital, Streaks, Habit Grid, Sweepy). Desde la 0.54.1 cada línea se calcula a 1,35 veces su tamaño de letra (lo que ocupa de verdad en Android) con 4 dp de margen, y la barra se quita si la cifra quedara por debajo de 24 sp.

**Hogarín modernizada, icono y marca (0.55.0).** Tras el benchmark de UX/UI y de marca (lienzo de propuestas aprobado: mascota «A · Suave 3D», logo «L2», paleta cálida y Nunito): Hogarín se dibuja con degradado de hoja a bosque, esquinas redondeadas, brillo, ojos grandes con reflejos, mofletes y patitas, siempre centrada en el centroide de su silueta (no en su caja), también sin marco; los ojos suben (y 50) y el ✓ de la boca baja para que nunca se toquen. El icono es la propia mascota sobre crema `#F4F1EA` (adaptable con su radio visual en 58/108, dentro de la zona segura de 66/108; monocromo con ojos, cejas y ✓ recortados; arranque crema). Paleta clara: fondo crema, bordes y pistas tostados, `leaf` `#3FA37A` y `sunflower` `#F2B632` (solo rellenos); el verde principal pasa a `#2B7857` para llegar a 4,5 de contraste sobre crema. Títulos en Nunito (800, y 900 en los de las pestañas), incrustada en la app; el texto sigue con la letra del sistema.

**Widget «Hoy» adaptable (0.56.0).** Aprobado en el lienzo de propuestas. Colores fijos crema (como «Racha» y «Tiempo»). Según el alto real: menos de ~118 dp (4×1, desde 50 dp) una fila con Hogarín, la siguiente tarea («Siguiente · N pendientes») y «Hecha» en píldora (margen de 2 a 10 dp para que el botón quepa); con más alto, cabecera con «Hoy», «H de T · quedan X» y una barra de lo hecho, la siguiente tarea destacada en tarjeta con «Hecha» y, si caben 25 dp más, una línea con la segunda y «+N más»; si caben dos filas más (≥ 92 dp), la lista del resto con sus acciones (hecha, temporizador, Bring! y aplazar). Sin pendientes: Hogarín con «¡Todo al día!» y las tareas y el tiempo hechos (en fila en 4×1). Las compras siguen abriendo la app para el coste.

**Pantallas Hoy y Habitaciones renovadas (0.57.0).** Aprobado en el lienzo de propuestas. Hoy: cabecera con Hogarín (si está activada), saludo según la hora con el primer nombre («¡Buenos días, Ana!», 6–14 h; tardes hasta las 21 h) como título y la fecha debajo; la barra «N de M hechas» pasa a una tarjeta verde bosque con anillo «hechas/total», «Quedan X» (o «¡Todo hecho!»), tareas y vencidas, y la racha en una píldora girasol desde 2 días. Filas de tarea con esquinas de 20 y el botón de marcar redondo de 36 (52 con el margen táctil) a la derecha; la barra de urgencia ocupa todo el ancho. Barra de pestañas sin borde, con el icono relleno dentro de una píldora en la activa. Habitaciones: tarjeta blanca «Toda la casa · N %» con Hogarín y «Lo urgente» (recorrido urgente de la habitación con más vencidas o menos progreso); cada habitación con un anillo de progreso de su color de urgencia, nombre en Nunito y el resumen. El botón de Hogarín (abajo a la derecha) se mantiene en lugar del «+ Añadir» del mockup, porque ya reúne añadir y las demás acciones.

**Seguridad (0.58.0).** Auditoría completa en `docs/seguridad.md`. «Sacar», «Nuevo móvil» y «Darle la app» solo los ve y los puede usar un admin, nunca sobre quien creó el hogar (para uno mismo, «Nuevo móvil» vale siempre); el servidor lo comprueba en `sync_push` y `create_invite` e ignora los cambios no permitidos devolviendo la fila buena. Borrar el hogar, solo quien lo creó. Máximo 20 invitaciones por hora. Auto Backup en la nube solo cifrado de extremo a extremo; sin permisos de superponer ventanas ni de almacenamiento. El registro tapa sesiones, invitaciones y códigos. Firma propia del APK preparada en la CI (secretos `ANDROID_KEYSTORE_*`). Hoy más compacta: saludo a 19 en Nunito 800 (hasta dos líneas) con Hogarín de 36; la tarjeta del día pasa a una fila (anillo de 46, «Quedan X», «N tuyas · M vencidas · K del resto» en hogar compartido) y la racha a una píldora «🔥 N» a la derecha.

**Hoy como en la propuesta (0.59.0).** Filtros en píldoras desplazables (`ListControls`): «Para mí», «Todas» y cada persona (sustituyen a la hoja «Ver las tareas de»), «Urgentes» (solo vencidas; no se guarda, vale mientras dure la visita) y el orden al final, que sigue abriendo su hoja. Con «Urgentes» y nada vencido, «Nada urgente» con «Ver todo». El botón flotante es una píldora «Añadir» con la cara de Hogarín (o + sin mascota) que abre el mismo menú y se recoge en el círculo al desplazar más de 24 px. Widgets: títulos y cifras en Nunito (assets/fonts, por nombre).

**Densidad (0.60.0, segunda ronda de UX aprobada).** Benchmark y mockups en el lienzo de diseño (tableros 6–8). Hoy: `ListControls` en una fila: «Mías | Todas» (`Segmented`, solo en hogar compartido) y «Ver» (punto si hay otra persona, solo urgente u otro orden) que abre `ViewSheet` (De quién, «Solo lo urgente», Orden; cada cambio al momento, «Listo» cierra). Habitaciones: lista agrupada de filas de 56 px (anillo de 38, nombre y `roomLine`: «N vencidas · tarea, cuándo», «N para hoy · tarea» o «Al día · tarea, cuándo»), ▶ solo si hay algo pendiente, «Toda la casa» en una línea (`houseLine`) y «Habitaciones | Todas las tareas» segmentado en vez del interruptor. Pestaña «Casa». Títulos de pantalla a 26 (Nunito 800).

**Densidad en el resto de la app (0.61.0).** Calendario: `Segmented` «Semana | Mes» y `ViewButton` con la persona (hoja «Ver las tareas de»: Todo el hogar, cada persona, Ambos), «Volver a hoy» como enlace bajo la fecha. Rutinas: grupos «Hoy» (activas hoy con algo pendiente o hecho; progreso y «Empezar»/«Seguir», `routineRow`) y «Otros días»; «+ Nueva» arriba; activar/desactivar pasa a la edición. Hogar: `ListGroup`/`ListRow`; personas con rol y carga en una línea y menú ⋯ (Hacer/Quitar admin solo quien creó el hogar; Nuevo móvil/Darle la app y Sacar según `canManageMember`), Invitar y Añadir persona sin móvil como filas; Tú y Organización en filas. Ficha de tarea: «Hecha» + Aplazar y Cronometrar como iconos; Calendario, Aviso diario (con menú si hay hora propia), «Hecha, con tiempo…» y compra en filas; «Editar» como texto arriba; «Más» queda para pedir y compartir.

**Límites del servidor (0.62.0).** Ver `docs/seguridad.md`, segunda fase: textos ≤ 4000 caracteres y filas ≤ 16 KB en todas las tablas que sincronizan; máximo por hogar de 3000 tareas, 200 habitaciones, 200 rutinas, 20000 pasos y 20000 gastos; 60 avisos push cada 10 minutos por persona (`avisar` responde 429). Campos de texto de la app a 120 caracteres por defecto. Acciones de la CI fijadas por SHA.

**Funciones de la ronda 3 (0.63.0, aprobadas en el lienzo).** «Tengo X minutos» (`/tanda`, `domain/timeBudget.ts`): candidatas mías (o de todos en un hogar de una persona) vencidas, de hoy y de los 3 días siguientes, sin hacer ni en espera; orden vencidas → hoy → próximas, luego fecha y urgencia; se llena con lo que cabe y las sacadas a mano dejan su hueco a la siguiente. El recorrido va en el temporizador como `tanda:<ids>`, así que «Hecha» en la notificación pasa a la siguiente de la tanda. Botón en Hoy (reloj de arena, junto a «Ver») y «15′» en la cabecera del widget Hoy (`hogarin://tanda?min=15`). «Visitas en casa» (`/visitas`, `domain/visitPlan.ts`): día de hoy a 6 días después y «Zonas comunes» (cocina, baño, salón, entrada, terraza) o «Toda la casa»; entra lo que toca hasta 3 días después de la visita; lo rápido (≤ 5 min o cada ≤ 2 días) va el mismo día, el resto se reparte en los días anteriores equilibrando minutos; «Fijar» usa `planTask` sin cambiar el responsable y «Deshacer» devuelve fecha fijada, hora y aplazamiento. Nota de la tarea (`tasks.note`, hasta 300 caracteres en la app y 1000 en el servidor): ficha (cuadro y fila «Nota»), temporizador y recorridos. Accesos directos estáticos de Android (`plugins/withShortcuts.js`): «Añadir tarea», «Tengo 15 minutos» y «Lo urgente» (`/urgente`, la habitación que más lo necesita). «Premios del hogar» queda para más adelante.

**Seguridad, tercera fase (0.64.0).** Ver `docs/seguridad.md` (hallazgos 19–26) y la revisión normativa y el plan de fases en `docs/cumplimiento.md`.

**Datos y plazos (0.65.0).** Servidor: `forget_me()` (salir de los hogares con la persona anonimizada o, si no queda nadie con móvil, borrar el hogar; borra tokens, sugerencias, invitaciones pendientes y el usuario anónimo), `delete_household(h)` (solo quien lo creó; borrado definitivo) y `purge_expired()` (90 días lo borrado, 12 meses las sugerencias, 30 días las invitaciones; pg_cron diario si existe y siempre al desplegar). CI: SBOM CycloneDX y auditoría de dependencias de producción (falla con críticas). Pantallas pendientes de aprobación. Ver `docs/cumplimiento.md`.

**Privacidad y tus datos (0.66.0, aprobada en el lienzo).** Ajustes › «Privacidad y tus datos» (`app/privacidad.tsx`): qué se guarda y dónde (textos en `app/privacidad.json`, compartidos con la página de descarga), Exportar mis datos (`app/exportar.tsx`, CSV con «;» y BOM o JSON legible, sin fórmulas ni lo borrado), Borrar mis datos y salir (`forget_me()`, escribiendo BORRAR; sin hogar compartido, solo el móvil) y Borrar el hogar entero (solo quien lo creó, escribiendo su nombre; `delete_household()`). Tras borrar, el móvil queda como recién instalado (datos, ajustes, registro, avisos, código y sesión). Aviso de incidente: `app_notices` en el servidor, `current_notice()` al sincronizar y tarjeta en Hoy hasta «Entendido». Sugerencias: texto de uso y plazo.

**Modo oscuro y accesibilidad (0.67.0, aprobado en el lienzo).** Paleta oscura con tres niveles (`background`, `surface`, `raised`) y tarjeta del día con colores `hero*`; tema «Negro puro» (`ThemePreference` `black`, `resolveLook`). Widgets con `widget/theme.ts` según el tema. Letra grande: `heading()` limita los títulos a 1,5× y `fitLines()` deja bajar de línea lo que se cortaba; cambiar el tamaño recarga la app. Forma además de color: «!» en las vencidas (fila y widget) y «✓» en las hechas del widget. Botón desactivado con `disabledBg`/`disabledText`. `ui/motion.ts` respeta «Quitar animaciones». `Snackbar` se anuncia en TalkBack. Test de objetivos táctiles de 48 dp.

> **0.68 · Estadísticas y resumen.** Estadísticas en una pantalla con periodo Semana (últimos 7 días), Mes (del 1 a hoy) o Año (del 1 de enero a hoy), cada cifra comparada con el mismo tramo del periodo anterior; frases de Hogarín (día más fuerte, habitación que más tiempo lleva, cambio o tarea estrella); calendario de calor; reparto por minutos, esfuerzo (minutos × intensidad) u organización (tareas creadas, con su autor desde la 0.68, y peticiones enviadas); el resto, plegado. «Tu año en casa»: tarjetas del año (tiempo, tarea estrella, mejor racha, reparto, habitación, logros) que se comparten como imagen; aviso en Hoy del 20/12 al 6/1. Columna `tasks.created_by` (local y servidor).

> **0.105 · Alta en 5 pasos (lienzo 46.2).** Hogar y tu nombre; quién vive (contador, cómo vivís, un campo opcional por persona y mascotas); habitaciones; aparatos del catálogo sin nada marcado, más plantas y coche; «Vuestras tareas» por habitación, plegadas, con un interruptor por tarea y la exigencia debajo. La vista previa suma el mantenimiento de los aparatos. Al crear, cada nombre (sin vacíos, repetidos ni el tuyo) es una persona sin móvil (`addOfflineMember`) y cada aparato va a la primera habitación de las suyas que exista (`addOnboardingAppliances`). Evento de análisis nuevo: `bienvenida.paso5`. **Datos de uso en el alta (lienzo 48.1, DU1–DU3 A):** el primer paso lleva, bajo los campos, una nota con candado («Lo que apuntes solo lo ve tu hogar… hasta que digas que sí, no se envía ninguno») y el enlace «Privacidad y tus datos»; esa pantalla ya se abre sin hogar y entonces enseña qué se guarda y el permiso de datos de uso, sin las secciones que necesitan un hogar. La pregunta sigue en «Primeros pasos» y los pasos del alta siguen esperando en el móvil hasta la respuesta.

> **0.69 · Primera vez.** Bienvenida en 4 pasos (hogar, tu nombre y quién vive; habitaciones con contador 0–6 y nombres numerados; mascotas, plantas y coche que añaden sus tareas; exigencia) con vista previa de tareas y minutos al día (minutos típicos ÷ frecuencia), en total y por persona. Con 3 o más personas, cocina y baño van a 0,75 de la frecuencia. Tras crear o unirse, tutorial corto (hola, hecha, nueva, listo) y tarjeta «Primeros pasos» en Hoy (primera tarea, avisos con explicación previa, invitar o mirar el reparto, rutina, widget), que se tachan solos, se ocultan y vuelven desde Ajustes. Títulos de pantalla y de sección en una línea (la letra se reduce hasta un 75 %).

**Análisis de uso (0.70).** Con permiso (pregunta única en «Primeros pasos», interruptor en
Privacidad y tus datos; sin responder no se envía nada), la app guarda en una cola local (máx. 300) eventos de una lista cerrada: pantallas (`/hoy`, `/tarea/[id]`), `tarea.hecha`,
`tarea.aplazada`, `tarea.creada`, pasos de la bienvenida, invitar, avisos, widget, resumen anual,
exportar y errores (sin texto entre comillas). Cada evento lleva un id de instalación que cambia
cada 90 días, una sesión (nueva tras 30 min sin uso), versión, Android, tema, letra grande y
tramo de personas. Se envía tras sincronizar y al salir de la app, en lotes de 200
(`record_usage`, máx. 3000 por instalación y día). El panel «Análisis de uso» (Ajustes, solo si
`is_operator()`) tiene Resumen (activos, sesiones, tareas, retención D1/D7/D30, versiones y
ajustes), Journeys (recorridos de 3 pasos y pantallas), Funnels (Bienvenida, Invitar, Avisos y
Activación) y Logs (errores agrupados por mensaje, versión y pantalla). Alta de operador: id de
cuenta en Ajustes › Sincronización (0.70.1; también en el registro) y el workflow con la entrada «operador». Desde la 0.105 (MO2) también tiene **Servidor** (`server_health()`): hogares activos y nuevos,
personas conectadas, avisos enviados, sugerencias sin correo, errores de la app y al sincronizar y
espacio, con los mismos avisos que la vigilancia diaria; las vistas pasan a chips que bajan de
línea. Ver [monitorización](monitorizacion.md).

**Mucho historial (0.71, D8).** Medido con tres años de un hogar de dos personas (unos 7.700
registros, prueba `rendimiento.test.ts`): las cuentas con fechas van por número de día con caché,
los registros se buscan por día con índice (`idx_completions_day`), Estadísticas lee solo el tramo
que necesita (periodo anterior, 8 semanas y la frecuencia más larga; las rachas, solo los días),
los logros se reutilizan mientras no cambie nada en la base de datos (`total_changes()`) y el
reparto de la semana lee quién hizo cada tarea y las preferencias en una consulta.

**Restaurar sin código válido (0.71, D3).** Si el servidor no reconoce el código de una copia de
un hogar compartido: si el hogar ya no está, `restore_household` lo vuelve a crear con todas sus
personas (quien restaura con su usuario; las demás, sin móvil; mismos admins y mismo dueño) y se
sube lo de la copia; las demás vuelven con una invitación de «Nuevo móvil» (a quien creó el
hogar, si no tiene móvil, la puede invitar un admin). Si el hogar sigue en el servidor, hace falta
una invitación de «Nuevo móvil»: al unirse se añade lo que solo tenía la copia (lo que ya existe
se queda como en el servidor). Sin conexión se reintenta al sincronizar.

**Código de recuperación protegido (0.72).** Mientras el código se ve (Ajustes, Copia de
seguridad, Sugerencias) y mientras se escribe en «Recuperar mi hogar», la pantalla no admite
capturas ni sale en «Recientes». El código se vuelve a tapar al minuto o al salir de la app. Cada
cuenta crea como mucho 5 hogares al día (también al restaurar una copia); el sexto da «Hoy ya se
han creado muchos hogares desde este móvil».

**Cómo te aviso (0.73, lienzo 11.2).** Ajuste de este móvil en Ajustes › Avisos: «Una a una»
(cada tarea a su hora; las que avisan a la misma hora van en un solo aviso, «3 tareas para las
9:00», que abre Hoy), «Resumen por la mañana» (un aviso al día, a la hora elegida o la de por
defecto, apartada de las horas de dormir: «Hoy tienes 4 tareas · unos 45 min. Empieza por…»;
sin tareas no avisa) o «Las dos cosas». Las tareas con hora propia o fijada y las rutinas avisan
siempre a su hora. Android no deja poner «Hecha» por tarea dentro de un aviso agrupado: se marca
en Hoy.

**Colores del móvil (0.73, lienzo 11.4).** Ajustes › Aspecto › Color, solo en Android 12 o
posterior: «Verde de Hogarín» (por defecto) o «Colores del móvil» (Material You). Cambia la
familia del verde (botones, anillo, pestañas, tonos del calendario); no cambian la mascota, los
colores de cada persona, los de urgencia ni los neutros. Cada color se ajusta hasta el contraste
WCAG AA. Al cambiar, la app se recarga.

**Ficha de Ajustes rápidos (0.73, lienzo 11.3).** La ficha «Hogarín» del panel de Android dice
cuántas me quedan hoy y abre la hoja `hogarin://ficha` con «Ya lo hice» (lo de hoy primero y un
buscador; se marca en Hoy como al tocar el círculo) y «Añadir tarea» (el «Añadir tarea…» de Hoy).
Se añade desde Ajustes › Aspecto (Android 13+ lo ofrece con un aviso del sistema; antes, desde
el lápiz del panel). Con el móvil bloqueado, Android pide desbloquear.

### M5 · Planificación y vencidas

- «Hoy» muestra vencidas primero y después las de hoy, con barra de urgencia y responsable.
- Marcar como hecha en un toque (con o sin temporizador); deshacer durante 5 s.
- **Aplazar**: +1 día, +3 días o fecha concreta; no suma carga ni penaliza. Las vencidas muestran «hace N días».
- **Aplazadas** (0.37.1, HU4.10): sección plegable de Hoy con las tareas aplazadas a un día posterior y sin hacer, de la que vuelve antes a la que vuelve después, con «Aplazada hasta …». Respeta el chip de persona. Se pueden marcar, abrir o volver a aplazar desde ahí; en su ficha, «Aplazada hasta …» y **«Quitar aplazamiento»** (vuelve a tocar cuando le correspondía). El aviso al aplazar recuerda dónde está.
- Encima de las tareas, una fila de chips (0.35.0) dice cómo está la lista y deja cambiarla:
  - **De quién** (en hogares compartidos): «Para mí» (por defecto: lo mío, lo conjunto y lo de quien pueda), «Todas» o cada persona. Sustituye a la sección aparte con lo del resto.
  - **Orden**: **estado** (vencidas y para hoy, por defecto), **habitación** (un grupo por habitación, en el orden de Habitaciones), **más cortas primero** (minutos estimados) o **más ligeras primero** (intensidad). Dentro de cada orden desempata la otra medida y luego la urgencia.
  - Los dos son ajustes de cada móvil. La celebración y «Todo al día» se refieren a lo mío.
- Las secciones (vencidas, para hoy, habitaciones y hechas hoy) se **pliegan** tocando su título; el título y el recuento se ven siempre y el móvil recuerda cuáles están plegadas.
- **Widget «Hoy»** en la pantalla de inicio: solo lo vencido y lo pendiente de hoy (0.28.1). Un punto de color indica el estado: rojo vencida, ámbar pendiente; tocarlo marca la tarea como hecha y desaparece del widget (se deshace desde la app). Sin nada pendiente dice «Todo al día» y cuántas se han hecho hoy. Cada pendiente tiene los mismos botones que en Hoy: carrito (Bring!, en las de compra), temporizador y aplazar, que abren la app en esa acción.

### M6 · Reparto y tareas conjuntas

**HU6.1** Como hogar, queremos que las tareas se repartan solas de forma justa.

- Al crear la siguiente ocurrencia se asigna según la regla de rotación (§4).
- Cualquiera puede **reasignar** una ocurrencia o **hacer una tarea ajena**; la carga cuenta para quien la hizo.

**HU6.6** Como hogar, queremos ver y ajustar el reparto de la semana (0.20.0).

- Hogar › Personas › «Reparto de la semana»: hoy y los 6 días siguientes, día a día, con quién hará cada tarea, suponiendo que se hace el día que toca.
- Lo que ya toca tiene su responsable de siempre; las veces siguientes de las que rotan se reparten a quien menos carga lleve, sumando lo que se le va asignando en la semana. Las fijas van a su persona, las conjuntas a todos y lo de quien está ausente a quien está.
- Arriba, los minutos previstos de cada persona con una barra y si el reparto está equilibrado (diferencia ≤ 20 % de la media), algo desigual (≤ 50 %) o desigual.
- **Ajustar a mano**: tocar una tarea y elegir persona o «Por carga». Si es la próxima vez, cambia al momento el responsable; si es más adelante, queda guardado, se sincroniza y se aplica cuando llegue su turno (también si la tarea se hizo unos días antes o después). «Quitar cambios a mano» vuelve al reparto por carga.

**HU6.12** Como hogar, queremos recalcular el reparto según lo hecho en la semana (0.39.0).

- En Reparto de la semana, **«Recalcular reparto»** vuelve a decidir quién hace lo pendiente: lo vencido y lo que toca de hoy a dentro de 6 días (la próxima vez de cada tarea).
- Parte de lo que cada persona ha hecho **desde el lunes** (minutos × intensidad; las conjuntas cuentan para cada participante) y suma primero lo que no se mueve: las fijas, las conjuntas, lo elegido a mano en el reparto y lo que tiene una petición pendiente. Lo demás (rotativas) se asigna por días y, dentro del día, de mayor a menor carga, a quien menos lleve en ese momento, sumando lo que se le va dando; nunca a quien está ausente ese día. Si quien la tiene está a menos de un 15 % de quien menos lleva, se la queda (no se mueve nada por mover). Entre empatados mandan las preferencias y quién la hizo hace más tiempo, como en la rotación.
- Antes de aplicar, una hoja enseña la semana de cada persona (hecho + pendiente) antes → después y las tareas que cambian de persona (hasta 6 y «y N más»); «Recalcular» lo aplica y se sincroniza como cualquier reasignación. Si no hay nada que cambiar: «El reparto ya está equilibrado». Recalcular dos veces seguidas no mueve nada la segunda.
- Lo pendiente del hogar (para quien pueda) y lo que espera a otra tarea no se toca.

**HU6.7** Como admin, quiero incluir a alguien de casa que no usa la app (0.21.0).

- Hogar › Personas › «Añadir persona sin móvil» (solo admins): solo un nombre. Entra en el reparto, la carga, el calendario, las estadísticas y el reparto de la semana como las demás.
- Sus tareas se ven en Hoy en la sección de los demás. Si un admin marca como hecha una tarea que le toca a esa persona, cuenta para ella («hecha por …»); si la marca alguien que no es admin, cuenta para quien la marca.
- No recibe peticiones (no podría responder) ni puede ser admin. En Personas sale «Sin móvil · la gestiona un admin».
- Si algún día quiere la app, «Darle la app» crea una invitación ligada a esa persona: entra con su historial y sus tareas.
- Máximo 6 personas en el hogar.

**HU6.8** Como hogar, queremos apuntar lo que cuesta la compra y saber cada mes quién debe a quién (0.24.0).

- Al marcar como hecha una tarea de compra («Hacer la compra», «Comprar pilas»…), se pide el **coste en €** y **quién pagó** (por defecto, para quien cuenta la tarea). Sin coste no se marca: cancelar la deja pendiente. Vale para Hoy, la habitación, el detalle, el temporizador, las rutinas y «La hicimos juntos».
- Desde el widget o un aviso, «Hecha» abre Hoy con la hoja del coste. Si una compra quedó sin coste (p. ej. terminada desde la notificación del temporizador), Hoy lo recuerda durante una semana: «Falta el coste de …».
- Hogar › «Gastos de la compra» (también desde el detalle de la tarea): por mes, el total, lo que pagó cada persona, su parte (el total a partes iguales entre las personas del hogar, incluidas las que no tienen móvil) y su **saldo** = pagado − parte (positivo: le deben; negativo: debe), con los pagos para quedar en paz. Se puede apuntar o corregir el coste y quién pagó de cualquier compra. Deshacer una compra quita su gasto.

**HU6.9** Como hogar, queremos llevar todos los gastos compartidos, no solo la compra (0.26.0).

- Hogar › Dinero › «Gastos» (desde la 0.106, con el saldo del mes en la fila; en Casa › Herramientas de la casa de la 0.103 a la 0.105, en «⋯» de Casa de la 0.96 a la 0.102 y en Hogar hasta la 0.95) › **Añadir gasto**: concepto (luz, farmacia…), importe, quién pagó y el día. Se puede corregir o eliminar tocándolo. En un mes pasado, el gasto nuevo va a ese mes.
- **Reparto en porcentajes** (solo admins, «Cambiar» junto al reparto): qué parte del gasto pone cada persona (deben sumar 100 %), o volver a partes iguales. Si alguien entra después en el hogar, su parte es 0 % hasta cambiar el reparto.
- **Saldar**: en «Para quedar en paz», «Apuntar pago» registra que una persona pagó a otra (se puede cambiar el importe para un pago parcial), y «Saldar el mes» apunta todos los pagos que dejan los saldos a 0. Los pagos salen en la lista («Luis pagó a Ana») y no suman al total del mes.
- Las versiones anteriores sincronizan igual, pero sin ver estos gastos.

**HU6.2** Como hogar, queremos marcar las tareas que hacemos en común.

- Una tarea conjunta aparece en el «Hoy» de los participantes con sus avatares.
- Cualquiera puede iniciar el temporizador o completarla; se registra para todos los participantes.
- La carga cuenta **entera para cada participante** (si dos personas limpian a la vez 40 min, cada una suma 40 min).
- Una ocurrencia individual puede convertirse en conjunta al completarla («La hicimos juntos»).

**HU6.5** Como persona del hogar, quiero pedir a otra que haga una tarea que me toca, para repartir mejor cuando no puedo, sin cambiar el reparto sin que la otra persona lo sepa.

- Desde una tarea propia y no conjunta: «Pedir a …». Con 2 personas va a la otra; con más, a la de **menor carga restante** (en empate, menos carga en 14 días). La pantalla dice a quién antes de enviarla.
- Quien la recibe la ve en **Peticiones y avisos** (campana en Hoy con contador, insignia en la pestaña y notificación) y en la tarea, y puede **aceptar** (pasa a ser suya hasta que se complete) o decir **«No puedo»**.
- Si rechaza o no responde en **24 h**, la tarea queda **pendiente del hogar**: sin responsable, la ve todo el mundo y la hace quien pueda («Me la quedo»).
- Mientras espera sigue siendo de quien la pidió, que puede retirarla. Una tarea solo tiene una petición abierta; si se completa antes, la petición se cierra.
- Estadísticas: cuántas ha pedido cada persona y, de las que le pidieron, cuántas aceptó, rechazó o dejó caducar.

**HU6.5.1** Como persona del hogar, quiero quitar de en medio los avisos que ya he visto o que no puedo atender ahora, sin perderlos (0.78.0, lienzo de UX 16).

- En **Peticiones y avisos**, cada aviso se desliza: **a la derecha se archiva** y **a la izquierda se aplaza** (el mismo sentido que en las tareas). Al pasar el punto de no retorno vibra.
- **Mensajes del hogar** (0.104, opcional): si quien administra los enciende (Ajustes › Mensajes del hogar, con borrado a los 30, 90 o 365 días), hay una pantalla **«Chat»** (desde la 0.104.4; antes, una pestaña de Peticiones y avisos): un hilo del hogar de texto (hasta 500 caracteres) con tarjetas de tarea («+ Tarea»). Solo se entra con el bocadillo de la cabecera de Hoy, que lleva los sin leer, o tocando el aviso de un mensaje. Mantener pulsado un mensaje: borrarlo si es tuyo u ocultarlo si administras. Avisos agrupados, nunca en las horas de sueño; por móvil, «Todos», «Solo lo mío» o «No», y ocultar el chat.
- **Mantener pulsado** un aviso lo selecciona; la cabecera pasa a verde con ✕, el número de seleccionados y los símbolos de **seleccionar todo**, **archivar**, **aplazar** y **eliminar**. Tocar otros los añade o los quita; ✕ o «atrás» cancela.
- **Aplazar hasta**: en 1 hora, esta tarde (18:00, si aún no son las 17), mañana (9:00) o el lunes (9:00). Lo aplazado desaparece y vuelve a su hora como nuevo, sumando en la campana. Una petición que te hacen nunca se aplaza más allá de una hora antes de que caduque.
- **Archivados**: sección plegada al final con «Devolver». Lo archivado o eliminado se olvida a los 14 días.
- **Según el tipo**: en Novedades valen las tres acciones. Lo que **te piden** no se archiva; eliminarlo pregunta «¿Responder No puedo?» y, si se confirma, responde. Eliminar lo que **has pedido** pregunta «¿Retirar la petición?». Las **pendientes del hogar** se pueden archivar o aplazar (solo salen de esta pantalla, siguen en Hoy) pero no eliminar.
- Tras cada acción, aviso abajo con «Deshacer» durante 5 s (responder o retirar no se deshace: ya se ha preguntado). TalkBack ofrece Archivar, Aplazar, Eliminar y Seleccionar en las acciones de cada aviso.
- Archivados, aplazados y eliminados se guardan solo en este móvil; las notificaciones del sistema no cambian. Responder o retirar sí se sincroniza, como antes.

**HU6.5.2** Como persona del hogar, quiero hablar con los demás en el grupo de mensajería que ya usamos, sin salir a buscarlo (0.79.0, lienzo de UX 17).

- Hogarín **no tiene chat propio**: abre el grupo de **WhatsApp, Telegram o Signal** del hogar. No lee ni guarda mensajes; solo guarda el enlace de invitación del grupo.
- **Conectar el grupo**: cualquiera del hogar pega el enlace de invitación (la app reconoce `chat.whatsapp.com`, `t.me/+…` o `t.me/joinchat/…` y `signal.group/#…`, aunque venga dentro de una frase). Se sincroniza y solo lo ve el hogar; se avisa de que quien tenga el enlace puede pedir entrar en el grupo. El servidor solo acepta esos enlaces.
- **Hoy**: en un hogar compartido, un bocadillo en la cabecera junto a la campana. Con grupo, lo abre; mantenerlo pulsado permite cambiarlo o quitarlo. Sin grupo, abre «Conectar el grupo», y en Hoy sale una tarjeta «¿Tenéis un grupo del hogar?» que se puede cerrar.
- **Enviar al grupo…** en el menú de cada tarea (Hoy y habitación), también en TalkBack: tres textos listos («¿Alguien puede?», «Ya está», «Voy ahora») que se envían con el «Compartir» de Android. Funciona sin grupo conectado.
- **Ajustes › Grupo del hogar**: conectar, cambiar o quitar (quitar pregunta antes y vale para todo el hogar).
- Más adelante: comentarios en las tareas, cuando estén activos los avisos al momento (Firebase).

**Puesta al día en segundo plano (0.82.0, revisión de huecos F1).** Cada 6 horas como mínimo (Android elige el momento, con batería y sin ahorro extremo), Hogarín baja los cambios del hogar si hay red, vuelve a programar los avisos de los próximos 7 días, pone al día el calendario del móvil si está activado (sin permiso, lo desactiva, como con la app abierta) y redibuja el widget. Calcula exactamente lo mismo que con la app abierta.

**Aviso de encadenadas en todas partes (0.82.0).** El aviso «Falta «…»» (HU de la 0.80) sale también al guardar el temporizador, en «Hacer lo urgente» y «Tengo X minutos», con «La hicimos juntos» en la ficha y al tocar «Hecha» en el widget en una que espera (abre Hoy con la pregunta en lugar de marcarla sin preguntar).

### M7 · Temporizador

**HU6.5.3** Como persona del hogar, quiero ver mis tareas en el calendario que ya uso en el móvil, junto a mis otros planes (0.81.0, lienzo de UX 20, CA1–CA6).

- Ajustes › **Calendario del móvil** › «Ver mis tareas en el calendario». Al activarlo se pide el permiso de calendario de Android; si se niega, no se activa y se explica cómo darlo.
- Hogarín escribe en un calendario propio **«Hogarín», solo en este móvil** (se oculta o se borra de una vez); se puede elegir otro calendario del móvil donde se pueda escribir. Al cambiarlo, lo puesto se quita del anterior.
- Van **las mías y las conjuntas** (en un hogar de una persona, todas) de los **próximos 14 días**. Las encadenadas que esperan no salen hasta que se hace la anterior; las vencidas salen hoy.
- Con hora de aviso propia (o fijada en el calendario) van en su hueco con los minutos estimados; sin hora, **de todo el día**. El evento lleva la habitación, los minutos, la siguiente de la cadena y un enlace para abrir la tarea en Hogarín.
- **Sin recordatorios del calendario** (avisa Hogarín). Al hacer una tarea, su evento se quita y aparece la siguiente fecha. Se actualiza al cambiar las tareas y al volver a la app.
- Hogarín **no lee** los demás eventos. Desactivarlo o «Quitar del calendario» borra todo lo que puso. Es un ajuste de este móvil: no se sincroniza.

**HU7.1** Como persona, quiero cronometrar una tarea para saber cuánto me lleva.

- El temporizador está disponible en **todas las tareas y siempre es opcional**: la app no lo propone ni lo exige.
- Iniciar desde la fila de la tarea o su detalle; pausar, reanudar, terminar.
- Sigue contando con la app cerrada (notificación persistente con el tiempo).
- Al terminar: marca la tarea como hecha y guarda los minutos; se pueden corregir antes de guardar.
- Si se olvida, se puede introducir el tiempo a mano al completar.
- Una medición > 3× la mediana de esa tarea se guarda pero no cuenta para la estimación.
- Si se completa sin temporizador se usa la duración estimada.
- En tareas conjuntas el tiempo se guarda en el apartado **«Ambos»**: tiene su propia media por tarea, separada de las medias individuales.

### M8 · Rutinas

**HU8.1** Como persona, quiero agrupar tareas en rutinas para hacerlas seguidas.

- Rutina = nombre, franja horaria, días de la semana, de quién es (mía, de otra persona o del hogar), lista ordenada de tareas.
- Cada día la rutina muestra solo las tareas que tocan.
- **Modo rutina**: recorre las tareas en orden con temporizador encadenado y resumen final.
- Las tareas dentro de una rutina usan el aviso de la rutina en lugar del suyo.

### M9 · Avisos

- Una notificación diaria por tarea pendiente, a la **hora configurada para esa tarea y esa persona** (por defecto la sugerida por su rutina).
- Las rutinas envían un único aviso a su hora con el número de tareas.
- Mientras una tarea esté vencida se repite el aviso diario (máx. 1 al día por tarea).
- No se envían avisos en horas de sueño ni fuera de casa declaradas, salvo hora fijada a mano.
- Toda notificación permite «Hecha», «Aplazar» e «Iniciar temporizador».

### M10 · Ausencias y vacaciones

- **Vacaciones del hogar** (fechas): se pausan avisos y se congela la urgencia; al volver todo sigue donde estaba.
- **Ausencia individual** (fechas): la persona sale de la rotación; sus tareas del hogar se reasignan a las demás personas y sus rutinas personales se pausan. La carga se normaliza por días presentes.
- **Elegir los días en un calendario** (0.36.0): «Días sueltos» (cada toque marca o quita un día) o «Del… al…» (primer toque, inicio; segundo, fin). Se navega por meses. Los días que ya tienen ausencia de esa persona o vacaciones del hogar llevan una barra; los ya apuntados no se duplican. Al guardar, los días seguidos forman un tramo y cada tramo es una ausencia (en la lista se quitan por tramo). Desde Calendario › Mes › un día de hoy en adelante, «Apuntar ausencia o vacaciones» abre la pantalla con ese día marcado.

### M11 · Estadísticas

Tres apartados: **cada persona** y **«Ambos»** (con más de 2 miembros, «Juntos», agrupado por combinación de personas).

- Minutos por persona (semana / mes) y % del reparto; la carga individual incluye las tareas conjuntas completas.
- «Ambos»: minutos hechos juntos, tareas conjuntas más frecuentes, tiempo medio por tarea conjunta.
- Tiempo medio por tarea y por habitación, separando individual y «Ambos»; evolución.
- % de tareas a tiempo, racha del hogar.
- Aviso «reparto desequilibrado» si la diferencia de carga supera el 15 % en 14 días.

**HU11.4** Como hogar, queremos un resumen de cada semana para ver cómo nos ha ido y qué viene.

- Pantalla «Resumen semanal» (Hogar): tareas y minutos de lunes a domingo, comparación con la semana anterior, reparto por persona y juntos, y la habitación con más tiempo. Se pueden ver semanas anteriores.
- En la semana en curso, lo previsto para la siguiente: tareas y minutos por persona, juntos y por turnos, y las vencidas que quedan.
- Aviso el domingo a las 19:00 con el resumen, que abre la pantalla. Se puede desactivar en Ajustes › Avisos y no suena en vacaciones del hogar.

**HU6.11** Como persona del hogar, quiero decir quién hizo una tarea, aunque le tocara a otra (0.37.0).

- Al marcarla cuenta para quien la marca (o para la persona sin móvil si la marca un admin, como antes). En un hogar compartido el aviso dice «hecha por ti» con **«Cambiar»**, que abre una hoja con cada persona para marcar (varias = la hicieron juntos).
- En la ficha de una tarea hecha hoy: «Hecha hoy por …» y la tarjeta **«Lo apuntado hoy»** (0.37.1): quién la hizo y el tiempo (− / + de 5 en 5). Lo que se toca queda como borrador («Sin guardar: la hizo Luis · 25 min»); **«Guardar cambios»** solo se activa si algo cambió y hay al menos una persona, y «Descartar» vuelve a lo guardado. Al guardar dice «Cambios guardados.»; si no se puede, lo explica en un aviso. En Hoy, en «Hechas hoy» el círculo de cada fila es quien la hizo (varias personas: «Ambos»; TalkBack: «La hizo …»), no a quien le tocaba, y si no la hizo a quien le tocaba la fila añade «Hecha por …» (0.38.1).
- Cambiarlo sustituye el registro por uno igual con las personas nuevas (mismos minutos): la carga, las estadísticas, los logros y el reparto siguiente se van con quien la hizo. Días anteriores: Calendario › día › «Corregir».

**HU6.10** Como hogar, queremos un resumen de cada mes que podamos compartir (0.27.0).

- Pantalla «Resumen del mes» (Hogar, y desde el resumen semanal): tareas y tiempo del mes, días con alguna tarea hecha, comparación con el mes anterior, reparto por persona y juntos, las 3 habitaciones con más tiempo y las 3 tareas más repetidas (al menos 2 veces). Se pueden ver meses anteriores.
- Si hay gastos ese mes: total, costes que faltan, quién paga a quién para quedar en paz y acceso a «Gastos del hogar».
- **Compartir el resumen**: lo manda como texto con el menú de compartir de Android (WhatsApp, correo…). «Incluir los gastos» permite quitar los importes del texto. En el mes en curso el texto dice «hasta hoy».

### M12 · Calendario

**HU11.5** Como hogar, queremos logros que nos animen sin competir entre nosotros.

- Siempre del hogar entero, nunca una persona frente a otra.
- **Al día**: días seguidos en que, al acabar el día, no quedaba nada vencido de días anteriores (lo de ese día puede esperar a mañana). Las vacaciones del hogar ni cuentan ni rompen. Niveles: 3, 7, 14, 30, 60, 100, 182 y 365 días.
- **Semanas impecables** (lunes a domingo sin vencidas): 1, 4, 12, 26 y 52. **Constancia** (días seguidos con algo hecho): 7, 30, 100 y 365. **Tareas hechas**: 50, 200, 500, 1000 y 2500. **Horas** en total: 10, 50, 100, 250 y 500.
- Progreso (trofeo de Hoy; en Hogar hasta la 0.95) › **Logros del hogar**: una insignia por nivel (con el número del nivel), en gris hasta conseguirla y a color después, cada familia con su color; tocar abre el detalle.
- Estadísticas › **Logros del hogar**: la racha actual, la mejor, y cada logro con sus estrellas y lo que falta para el siguiente.
- Cada logro nuevo sale una vez en un **aviso emergente de trofeo** (platino). Los que ya había al instalar la versión no se celebran.
- **Pantalla de logros (0.107, lienzo de UX 52.1, LG1–LG4 A).** Arriba, la racha con los 7 días de esta semana (naranja al día, amarillo el día de respiro, gris con vencidas, discontinuo de vacaciones) y la mejor racha. Debajo, la **vitrina**: cuatro copas (bronce, plata, oro y platino) con cuántas lleváis; al tocar una dice qué la da y cuándo fue la última. Bronce, plata y oro se cuentan en este móvil desde la 0.107; el platino son los niveles de logros conseguidos. «Lo siguiente»: el logro al que menos le falta. «Retos del hogar» en tres anillos con el color de su metal (Hoy bronce, Semana plata, Mes oro); al tocar uno, una hoja con sus tres retos y lo que falta. «ⓘ Cómo funciona» explica racha, retos y logros y los cuatro metales. Los logros son medallas de platino con brillo, un anillo hacia el siguiente nivel y una estrella por nivel; al tocarlas, una hoja con cada nivel y su fecha (sacada de los registros; si no se puede, el día en que se vio en este móvil). Abajo, «Vuestra historia» y «El armario de Hogarín».
- **Día de respiro (0.107, GM1 A).** Cada semana (lunes a domingo), el primer día con vencidas no rompe una racha que ya había empezado; no suma como día al día.
- **Logros nuevos (0.107, GM5 A).** _Echar una mano_ (tareas hechas por quien no le tocaba: 5, 25, 100, 250) y _Gracias_ (gracias dadas en el hogar: 5, 25, 100, 250), solo con más de una persona; _Toda la casa_ (semanas acabadas con algo hecho en cada habitación: 1, 4, 12, 26); _Cuidar la casa_ (revisiones de tareas de mantenimiento: 1, 5, 15, 40); _Rutinas_ (días con todas las tareas de una rutina hechas: 5, 25, 100, 250).
- **Vuestra historia (0.107, GM4 A).** Lista de hitos con fecha, del más nuevo al más viejo: cada nivel de logro y el día en que se creó el hogar.
- **El armario de Hogarín (0.107, GM2 A).** Bufanda (Al día 7), gafas (50 tareas), pajarita (primera semana impecable), maceta (10 horas), gorro de chef (200 tareas) y corona (Al día 30). Nunca se compran. Cada móvil elige uno (se guarda solo en el móvil); Hogarín lo lleva en la app y en los widgets. Un disfraz de fiesta manda ese día. Si deja de estar desbloqueado (p. ej. al salir del modo de prueba), no se lleva.
- Se calcula en el móvil con el historial sincronizado (hasta 400 días), así que los dos móviles ven lo mismo.
- En el modo de prueba (HU13.1), «Simular valores de logros» saca en Progreso › Logros «−» y «+» por familia (parten de los reales) para ver cómo se ganan y se celebran. No toca el historial ni sincroniza; al salir todo queda como estaba, también los logros ya celebrados.

**HU11.6** Como hogar, queremos retos de cada día, semana y mes.

- Diarios (trofeo de **bronce**): _Todo hecho_ (sin vencidas ni pendientes y algo hecho hoy), _Buen ritmo_ (N tareas hoy) y _Manos a la obra_ (N minutos hoy).
- Semanales (**plata**): _Toda la casa_ (algo en cada habitación), _Semana productiva_ (N tareas) y _Semana al día_ (5 días al día sin ninguno con vencidas).
- Mensuales (**oro**): _Mes productivo_ (N tareas), _Horas de casa_ (N horas) y _Mes al día_ (20 días al día).
- Las N se ajustan a vuestra casa: el 80 % de lo que piden vuestras tareas por su frecuencia (con un mínimo), para que no sean ni imposibles ni regaladas.
- Al conseguir uno sale el **aviso emergente de trofeo**: baja desde arriba con el trofeo del color de su nivel, se queda unos segundos y al tocarlo abre los logros. Si hay varios, salen de uno en uno. Cada reto sale una vez por día, semana o mes en cada móvil.
- En Logros del hogar se ven los retos de hoy, de la semana y del mes con su progreso; en Hogar, el resumen («hoy 1/3 · semana 0/3 · mes 0/3»).
- **Reto del hogar (0.107, GM3 B).** Uno a la vez, elegido por cualquiera en Logros › «Un reto para todo el hogar»: _Toda la casa en una semana_ (algo hecho en cada habitación con tareas que se repiten, 7 días), _Cambio de temporada_ (hasta 8 tareas distintas de las de cada mes o más, 14 días) y _Puesta a punto_ (hasta 6 tareas de mantenimiento, 14 días); solo salen los que tienen sentido en la casa. Cuenta lo que haga cualquiera, sin nombres. Conseguido: trofeo de oro (una vez por reto en cada móvil). Si acaba el plazo, «no pasa nada: elegid otro». Se guarda en `household_settings.house_challenge` ({id, start}) y se sincroniza.
- **Confeti (0.107, CF1–CF3 A).** Con cada trofeo, confeti en su metal; con un logro, estrellas de platino; con la semana o el mes al día, casitas con ✓; al recibir unas gracias con la app abierta, corazones que suben. Con la decoración de fiesta, parte del confeti de las tareas es de temporada (copos en Navidad, Año Nuevo, Reyes y Año Nuevo lunar; calabazas en Halloween y Muertos; hojas en el Día de la Tierra y las linternas; corazones en San Valentín y el Orgullo). Ajustes › Aspecto › Confeti: Nada, Poco, Normal (por defecto) o Mucho; quien lo tenía apagado queda en Nada. Con «Quitar animaciones» no sale.

### M13 · Admin y modo de prueba

**HU13.1** Como admin del hogar, quiero probar partes de la app sin esperar ni tocar datos reales.

- Quien creó el hogar (la persona más antigua) es **siempre admin** y elige a otros admins en Hogar › Personas (interruptor «Admin» en cada persona; solo lo ve esa persona). Los demás ven la etiqueta «Admin» en quien lo sea. Quien sale del hogar deja de ser admin.
- La lista se sincroniza; el servidor solo acepta cambios de la lista si los sube quien creó el hogar.
- Se entra con 7 toques seguidos en «Tienes la versión…» (Ajustes › Versión); a quien no es admin se le dice que es solo para admins. Mientras está activo, Ajustes › Versión muestra el botón «Modo de prueba».
- Permite: lanzar un trofeo de cada nivel, simular valores de logros, volver a celebrar lo conseguido, enviar avisos de prueba (tarea, petición y resumen semanal) que se comportan como los reales, simular que hay versión nueva, volver a ver las novedades, ver el estado de la sincronización y sincronizar, ver cómo se explican los errores, redibujar el widget, ver cuántas filas hay en cada tabla y borrar ajustes de este móvil.
- Nada de esto cambia tareas ni se sincroniza.

**HU13.2** Como admin, quiero un registro para detectar errores y depurar.

- Se guardan en el móvil (no se sincronizan) los errores no capturados, los avisos y errores de la app y de las librerías, y eventos clave: arranque, cada sincronización (o su error), avisos programados, acciones del widget, comprobación de versión y trofeos conseguidos. Se guardan las últimas 1000 entradas.
- Modo de prueba › Ver el registro: filtrar por errores, avisos o info, ver el detalle (pila del error), **Compartir** como texto (para enviarlo) y borrar.

**HU12.1** Como miembro, quiero ver quién hizo qué cada día.

- Vista **semana** (tira de 7 días) y vista **mes**; navegar a semanas y meses anteriores.
- Cada día muestra puntos de color por persona (y color «Ambos» para conjuntas) con lo completado.
- Al elegir un día pasado: lista de lo hecho con hora, persona(s), minutos y si se cronometró.
- Filtro por persona: Todo el hogar · cada persona · Ambos.
- **Vista mes**: cuadrícula del mes; los días pasados se colorean según los minutos dedicados (5 tonos, más oscuro = más tiempo) y los futuros se muestran con borde discontinuo y los minutos previstos.
  - Al tocar un día: resumen con minutos de cada persona y de «Ambos», número de tareas y, si es hoy, lo que queda.
  - «Ver el día en la semana» abre ese día en la vista semana para ver el detalle o planificar.
  - Totales del mes: minutos hechos, minutos previstos y % del reparto.
- Las ausencias y vacaciones se ven como franjas sobre los días afectados.

**HU12.2** Como miembro, quiero planificar una tarea en un día y hora concretos.

- Los días futuros muestran lo **previsto**: tareas por urgencia/frecuencia y rutinas, en orden de hora.
- «Planificar» en una tarea permite fijar **día, hora y responsable** (persona, Ambos o «Rotación»).
- Una tarea planificada a mano conserva su fecha aunque la urgencia cambie; su aviso pasa a la hora fijada.
- Se puede añadir desde el calendario una tarea existente a un día («+ Planificar aquí»).
- Las ocurrencias planificadas a mano se marcan con un icono de chincheta.

**HU12.3** Como miembro, quiero planificar rutinas en el calendario.

- Las rutinas aparecen en sus días y hora.
- Al moverlas se elige **«Solo esta vez»** (cambia esa ocurrencia) o **«Toda la serie»** (cambia días/hora de la rutina).
- Al mover una rutina se mueven con ella las tareas que contiene ese día.

**HU12.4** Como hogar, queremos ver si un día está sobrecargado.

- Cada día futuro muestra los minutos previstos por persona; si una persona supera su tiempo libre declarado en el formulario inicial, se avisa y se sugiere otro día.

**HU12.6** Como miembro, quiero enterarme de que hay una versión nueva y de qué trae.

- Hoy muestra «Hay una versión nueva» con **Descargar** (abre la página de descarga) y **Ahora no** (no vuelve a avisar de esa versión, sí de la siguiente).
- Tras instalar una versión nueva, Hoy enseña **una vez** sus novedades (y las de las versiones intermedias).
- Ajustes › Versión: la versión instalada, «Buscar actualizaciones» y la página de descarga.
- Si el servidor exige una versión más nueva, el aviso de sincronización lleva también a la página de descarga.

**HU12.5** Como miembro, quiero usar la app en modo oscuro.

- Ajustes › Aspecto: **Automático** (sigue el tema del sistema, por defecto), **Claro** u **Oscuro**. La elección es de cada móvil y no se sincroniza.
- Al cambiar de tema la app se recarga un instante; el arranque, la barra de estado, el widget y los colores de personas y de la vista mes siguen el tema.
- Los textos mantienen un contraste mínimo de 4,5:1 en los dos temas (comprobado en los tests).

### M14 · Experiencia y acompañamiento

**HU14.1** Como miembro, quiero notar que he hecho una tarea y que se celebre terminar el día (0.29.0).

- Al marcar una tarea (en Hoy o en una habitación) el móvil vibra un instante y el ✓ aparece con un pequeño salto; después la tarea pasa a «Hechas hoy». Deshacer y marcar pasos también vibran, más suave. La vibración sigue el ajuste «Respuesta táctil» de Android.
- Cuando ya no te queda nada y hoy se ha hecho algo: tarjeta «¡Todo hecho por hoy!» con las tareas y el tiempo del día en el hogar y, desde 2 días, «N días seguidos al día» (la misma racha que los logros, contando hoy). Lleva a Logros.
- «Ordenar por» pasa a un icono en la cabecera de Hoy (verde si no es el orden por estado), con una hoja para elegir.

**HU14.2** Como miembro, quiero que la app tenga una mascota que me acompañe (0.29.0).

- Hogarín: la casa del logo con ojos, cejas y el ✓ como boca. 7 expresiones: contenta, celebrando, guiño, preocupada, pensativa, sorprendida y dormida. Parpadea de vez en cuando.
- Sale en las listas vacías, en la celebración del día, en las novedades de cada versión y en Ajustes › Aspecto, donde se puede ocultar (ajuste de este móvil).
- **Nueva identidad (0.74, lienzo de UX 12):** estilo «híbrido» (cuerpo plano con tejado, chimenea, brazos y patitas; ojos blancos y contorno oscuro del mismo color; el ✓ de la boca, más pequeño, no toca los ojos). Cada expresión tiene su pose de brazos. Al celebrar el día sujeta el objeto de la última tarea hecha que lo indique por su nombre (escoba, regadera, gorro de cocina, guantes o cesta de la colada). Color elegible en Ajustes › Aspecto (verde por defecto, menta, salvia, cielo, coral o violeta; ajuste de este móvil, también en los widgets). Los seis disfraces de fiesta están redibujados.
- **Logo (0.74):** la casa y el ✓ en una sola línea con esquinas redondeadas («L3») y el nombre con el ✓ como tilde de la í. Icono de la app: línea blanca sobre verde; avisos y ficha de Ajustes rápidos: el mismo trazo sin ojos y más grueso; arranque en verde con el logo y el nombre. Sale en la bienvenida y en Ajustes › Versión.

![Hogarín y sus expresiones](img/mascota.png)

**HU14.3** Como miembro, quiero que una lista vacía me diga qué hacer (0.29.0).

- Hoy sin tareas: «Añadir tarea» y «Ver habitaciones»; todo al día: «Añadir tarea» y «Ver el calendario». Una habitación sin tareas: «Añadir tarea» en esa habitación.
- Textos de 12 px como mínimo en toda la app (calendario, gráficas, insignias y pestañas).

**HU14.4** Como persona nueva, quiero que la app me enseñe en un minuto cómo funciona (0.30.0).

- Al crear un hogar o unirse a uno, Hoy abre un tutorial guiado: la pantalla se oscurece salvo lo que se explica y Hogarín lo cuenta en un bocadillo.
- Desde 0.43.0 cada paso es un caso de uso concreto y **lleva a la pantalla donde se hace**, resaltando el elemento exacto:
  1. Saludo (Hoy).
  2. «¿Ya has hecho «<primera tarea>»?»: marcar y deshacer (la fila, en Hoy).
  3. «¿Hoy no te da tiempo a «…»?»: aplazar (la misma fila). Los pasos 2 y 3 solo salen si hay una tarea a la vista.
  4. «Se te ocurre algo que hacer»: el campo «Añadir tarea…» de Hoy.
  5. «Tienes 10 minutos libres»: Hogarín abajo (lo urgente, rutina, cronómetro, preguntar).
  6. «Viene visita y la casa está manga por hombro»: la primera habitación en Habitaciones y «Hacer lo urgente».
  7. «¿Qué toca este fin de semana?»: la semana en Calendario, con las vacaciones.
  8. «Cada noche haces lo mismo»: «Nueva rutina» en Rutinas.
  9. En Hogar, la tarjeta de Personas: «¿Vives con alguien más?» (invitar) si estás solo, o «¿Alguien va más cargado esta semana?» (Reparto y «Recalcular reparto») si no.
  10. «¡Listo!», de vuelta en Hoy, con la lupa y «Decirte mis horarios».
- «Ya lo sé» (o atrás) lo cierra en cualquier paso; «N de M» dice cuánto queda. Una vez visto o saltado no vuelve a salir en ese móvil; Ajustes › Ayuda › «Ver el tutorial» lo repite.
- Quien ya usaba la app no lo ve al actualizar.

**HU14.5** Como persona nueva, quiero empezar a usar la app sin rellenar formularios (0.30.0).

- Crear el hogar o unirse lleva directamente a Hoy. Los horarios y las preferencias se ofrecen después: en el último paso del tutorial («Decirte mis horarios») y con una tarjeta en Hoy mientras no se hayan rellenado. Tras guardarlos, siguen las sugerencias como antes y se vuelve a Hoy.
- Consejos de la primera vez: una tarjeta de Hogarín con una o dos frases que se cierra con «Entendido» y no vuelve a salir en ese móvil. En Gastos (el saldo del mes), Calendario (tocar un día, apuntar días pasados) y Temporizador (la estimación se ajusta; el tiempo sigue al salir). En Hoy, si no hay widget en la pantalla de inicio, «Añadir el widget» lo coloca (con el diálogo de Android); «Ahora no» lo descarta.

**HU14.6** Como miembro, quiero marcar y aplazar tareas con un gesto (0.31.0).

- En Hoy y en una habitación, deslizar una tarea a la derecha la marca como hecha (o la deshace si ya lo estaba); a la izquierda, la aplaza (abre la hoja de aplazar). Cuenta a partir de un tercio de la fila; si se suelta antes, vuelve a su sitio. Detrás asoma «Hecha» o «Aplazar».
- El cronómetro y aplazar pasan a un menú «⋯» en la fila (con «Ver la tarea»); el carrito de Bring! se queda a la vista en las de compra.
- Con TalkBack, las mismas acciones están en el menú de acciones de la fila. Un consejo de Hogarín explica los gestos una vez (el tutorial ya los cuenta).

**HU14.7** Como miembro, quiero ver una tarea sin entrar en su formulario (0.31.0).

- Tocar una tarea abre su ficha: título, habitación y frecuencia, cuándo toca y a quién; «Hecha» (o «Deshacer «hecha»»), «Cronometrar» y «Aplazar»; sus pasos; lo que viene después; la planificación y, en las de compra, Bring! y Gastos.
- «Más» es un **desplegable** (fila con flecha, no un botón; 0.35.1) con el aviso diario, el tiempo (con «Hecha, con tiempo…»), pedírsela a alguien y compartirla.
- «Editar» (arriba y al final) abre el formulario, que lleva «Eliminar tarea». Si se elimina, la ficha lo dice y deja volver.

**HU14.8** Como miembro, quiero encontrar cada cosa donde la busco (0.32.0).

- **Hogar** queda para el hogar: Tú (rutina y preferencias, sugerencias, ausencias), Personas (con invitar, reparto de la semana, gastos, resúmenes y estadísticas) y Logros del hogar.
- **Ajustes** (engranaje arriba a la derecha de Hogar) para lo de este móvil: Avisos y permisos, Aspecto, Lista de la compra, Seguridad (código de recuperación y copia de seguridad), Sincronización, **Ayuda** («Ver el tutorial», «Volver a ver los consejos» y «Enviar una sugerencia») y Versión.
- Calendario ya no repite los accesos a Reparto y Estadísticas (están en Hogar).
- Las confirmaciones y avisos («¿Eliminar…?», «No se ha podido…») salen en una hoja propia, con los colores de la app en claro y oscuro y botones grandes, en lugar del cuadro del sistema. Lo que borra o saca a alguien va en rojo.

**HU14.9** Como persona que usa la app, quiero enviar una sugerencia o avisar de un fallo sin salir de la app (0.32.0).

- Ajustes › Ayuda › «Enviar una sugerencia», y «¿Qué te parece?» en la tarjeta de novedades de cada versión.
- Tipo (Idea · Algo no funciona · Otra cosa), mensaje de hasta 2000 caracteres, correo para responder (opcional) y «Adjuntar datos técnicos» (versión de la app y de Android, modelo y los 5 últimos errores del registro, solo origen y mensaje corto), que se ve antes de enviar. Nunca lleva nombres, tareas ni datos del hogar.
- Se guarda en el servidor y le llega por correo a quien hace la app. Sin conexión se queda en el móvil y se envía sola tras la siguiente sincronización; Hogarín da las gracias en los dos casos.
- Como mucho 5 al día por persona y solo desde un hogar registrado. Reintentar no la duplica. Sin servidor configurado, la pantalla lo explica.

**HU14.10** Como miembro, quiero que Hogarín me anime según cómo va el día (0.33.0).

- En Hoy, un bocadillo de Hogarín con un solo mensaje: saludo según la hora con lo que queda («¡Buenos días, Ana! Hoy te tocan 3 tareas, unos 25 min»); si ya has hecho algo, ánimo («¡Una menos! Quedan…»); con 3 o más vencidas, «¿Empezamos por la más corta (5 min)?» con un botón que la abre; algún día, en su lugar, una función que aún no se usa (pasos, rutinas).
- El texto cambia de un día a otro sin repetirse cada día. No sale si no queda nada (está la celebración), en vacaciones, durante el tutorial, si hay un consejo en pantalla ni con la mascota oculta. «Cerrar» lo quita hasta mañana.
- Nunca culpabiliza. Todo se decide en el móvil, sin conexión ni enviar datos.

**HU14.11** Como persona que usa la app, quiero preguntar dudas sin salir de la app (0.33.0).

- Ajustes › Ayuda › «Pregúntale a Hogarín»: escribe la duda («¿Por qué me toca a mí?», «no me llegan los avisos») y salen las preguntas que encajan, con una respuesta corta y, si hace falta, un botón a la pantalla. Sin nada escrito, todas.
- Se busca por palabras clave, sin tildes y sin conexión. Si no encuentra nada, ofrece enviar una sugerencia.

**HU14.12** Como miembro, quiero tener a mano los atajos de Hogarín (0.38.0).

- En Hoy, la cara de Hogarín (con la expresión de su mensaje del día o, si no hay, dormida en vacaciones, celebrando con todo hecho, preocupada con 3 o más vencidas o contenta) sustituye al botón +, dentro de un círculo de 60 dp con borde verde (0.39.1), centrada por su centro visual y con margen para que nada toque el borde; dormida, sin las «z» (0.39.3). TalkBack la anuncia «Hogarín: acciones, menú».
- Al tocarla, los atajos suben con una animación corta (sin animación con «reducir movimiento»), de abajo arriba: **Nueva tarea**; **Hacer lo urgente** (solo si alguna habitación tiene algo vencido o para hoy; con varias, se elige cuál); **Empezar una rutina** (solo si alguna toca hoy y tiene pendientes; con varias, se elige); **Cronometrar** (elige entre lo pendiente de Hoy; con un temporizador en marcha, «Ver el temporizador»); **Pregúntale a Hogarín** (la ayuda).
- Se cierra tocando fuera, con atrás o al elegir. Con la mascota oculta vuelve el + con el mismo menú.
- El tutorial lo explica en el paso «Añadir tareas y atajos».

**HU14.13** Como miembro, quiero ver a Hogarín en el widget (0.38.0).

- El widget «Hoy» la lleva pequeña junto a «Hoy» cuando hay pendientes y grande en el centro con «Todo al día», «De vacaciones» o «Sin hogar». Su cara: dormida en vacaciones; sin pendientes, celebrando si se ha hecho algo hoy y contenta si no; con 3 o más vencidas, preocupada; si ya se ha hecho algo, guiñando; si no, contenta. Sin hogar, pensativa.
- Con la mascota oculta en Ajustes no sale; cambiar el ajuste redibuja el widget.

## 4. Reglas de cálculo

| Regla                  | Definición                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Urgencia               | `días desde la última vez / frecuencia_días` (0–100 %; > 100 % = vencida). Congelada en vacaciones.                                                                                                                                                     |
| Próxima fecha          | `fecha completada + frecuencia_días`, salvo que la ocurrencia tenga **fecha fijada** en el calendario, que manda. Tras completarse, la siguiente vuelve a calcularse por frecuencia.                                                                    |
| Progreso de habitación | Desde la 0.39.2: `hechas hoy ÷ (hechas hoy + vencidas + para hoy)` de sus tareas (también las puntuales); sin nada para hoy, 100 %. La casa: lo mismo sumando todas las habitaciones. Antes, `100 % − media(min(urgencia, 100 %))` de todas sus tareas. |
| Duración estimada      | Mediana de las últimas 5 mediciones válidas de esa persona (o de «Ambos» si es conjunta); sin datos: tiempo típico por nombre o, si no, 10 / 25 / 45 min según intensidad.                                                                              |
| Carga de un registro   | `minutos × factor de intensidad` (1 → 1,0 · 2 → 1,25 · 3 → 1,5). Conjunta: cuenta **entera para cada participante**.                                                                                                                                    |
| Carga de una persona   | Suma de cargas de los últimos 14 días ÷ días presentes × 14. Desde la 0.105 (RF1), lo que toca cada más de 14 días reparte su esfuerzo a lo largo de su frecuencia (2 h cada 60 días cuentan 2 min al día durante 60 días, hasta un año).               |
| Rotación               | Se asigna a quien tenga menos carga y esté disponible. Si la diferencia es < 15 %, se prefiere a quien marcó «me gusta» (o a quien no marcó «prefiero evitar»); empate: quien la hizo hace más tiempo.                                                  |
| Puntos mostrados       | `round(carga / 10)`.                                                                                                                                                                                                                                    |
| Previsión diaria       | Suma de duraciones estimadas de lo previsto para cada persona ese día (conjuntas cuentan para cada participante).                                                                                                                                       |

## 5. Fuera de alcance (MVP)

Lista de la compra, gastos, recompensas con dinero, chat, cuentas infantiles, varios hogares por persona. (Desde la 0.104 hay mensajes del hogar opcionales, solo de texto y tareas.)

## 6. Decisiones cerradas en la v0.2 y v0.3

1. Tareas conjuntas: carga entera para cada participante; tiempo y estadísticas en el apartado «Ambos».
2. Temporizador: opcional en todas las tareas.
3. Sin cuenta: código de recuperación + copia de seguridad opcional.
4. Se pueden añadir personas; la experiencia está optimizada para parejas.
5. Calendario con historial diario por persona y planificación manual de tareas y rutinas (v0.3).

**Herramientas repartidas (0.106, lienzo de UX 51.2, MV1–MV6).** Cada herramienta, donde se busca. Casa, bajo «Toda la casa»: «Para la casa» con A fondo, Mantenimiento e Ideas para tu casa en filas de lista (MV5 B); cada fila lleva su aviso en una píldora («invierno», «1 garantía», «3 nuevas») o, sin aviso, para qué sirve; lo que tiene aviso pasa delante. Calendario: «¿Viene alguien?» junto a «Apuntar ausencia o vacaciones» (día elegido de hoy en adelante), que abre Visitas en ese día si cae en los próximos 7 (si no, pasado mañana, como antes) (MV1). Hogar: grupo «Juntos» con «Reparto de la semana» (con más de una persona), «Tope diario» (desde la 0.106.1; antes en Ajustes › Mi día) y «Bajar el ritmo» (MV3); grupo «Dinero» con «Gastos», el aviso «N sin coste» y el saldo del mes visto desde quien mira: «Sam te debe 12,00 €», «Debes 4,50 € a Sam», «Te deben 15,00 €», el primer pago entre otras personas o «Cuentas al día» (MV2). Las guías dejan Casa y siguen en cada tarea («¿Cómo se hace?»), Ayuda y el buscador (MV4). Tras actualizar, Casa enseña una vez «Hemos ordenado las herramientas» con dónde está cada una y ✕ para cerrarlo; en una instalación nueva no sale (MV6). Preguntas frecuentes, tutorial y consejos dicen los sitios nuevos.
