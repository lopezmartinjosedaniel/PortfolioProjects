# Pruebas en los móviles — Hogarín 0.11.1

Lista para comprobar en dos móviles reales lo que hasta ahora solo tiene pruebas automáticas (pendientes D1). Se tarda unos 15 minutos. Los móviles son **A** y **B**, los dos del mismo hogar.

Cómo usarla:

- Marca cada casilla cuando el resultado sea el esperado.
- Si algo no sale como dice «Debe pasar», haz una captura (y, si hay, del detalle del error en Hogar) y anota el número de la prueba.
- Las pruebas crean tareas de ejemplo: al final, en el paso 9, se borran.

## 0. Preparación

- [ ] **0.1** En Supabase, `comprobar.sql` da 41 filas, todas ✅.
- [ ] **0.2** Instala el APK nuevo en **A** y en **B** (encima del anterior, sin desinstalar).
  - **Debe pasar:** el icono es la casa blanca con ✓ sobre verde y, al abrir, la pantalla de arranque muestra la casa verde.
- [ ] **0.3** En los dos: Ajustes › Sincronización › «Sincronizar ahora».
  - **Debe pasar:** sale «Última vez: …» sin ningún error, y cada móvil ve las tareas del otro.

## 1. Tareas puntuales

- [ ] **1.1** En **A**, toca **+** y crea «Prueba sin fecha» con frecuencia **Una vez** y **Sin fecha**.
  - **Debe pasar:** aparece en Hoy de **A**, con «una vez, sin fecha» debajo del título. A los pocos segundos aparece también en **B**.
- [ ] **1.2** En **A**, crea «Prueba con fecha»: **Una vez** › «Elegir fecha…» › mañana.
  - **Debe pasar:** no sale en Hoy. En Calendario aparece **solo** mañana, no en días siguientes.
- [ ] **1.3** Marca «Prueba sin fecha» como hecha en **A**.
  - **Debe pasar:** pasa a «Hechas» (se puede deshacer). En **B** también se ve hecha.
- [ ] **1.4** (Al día siguiente) Abre Hoy en **A**.
  - **Debe pasar:** «Prueba sin fecha» ya no aparece; «Prueba con fecha» sí, porque es su día.
- [ ] **1.5** Edita «Prueba con fecha» y pásala a **Sin fecha**.
  - **Debe pasar:** aparece en Hoy y no cambia el % de la habitación en Habitaciones.

## 2. Peticiones

- [ ] **2.1** En **A**, abre una tarea que le toque a **A** (con su color) y toca **«Pedir a …»**.
  - **Debe pasar:** el aviso dice el nombre de quien la usa en **B**; al confirmar, la tarjeta pasa a «Pedida» y en Hoy sale «Se la has pedido a …».
- [ ] **2.2** En **B**, espera unos segundos con la app abierta (o «Sincronizar ahora»).
  - **Debe pasar:** llega una **notificación** «… te pide …». Además, la **campana** de Hoy lleva un número y la pestaña Hoy una insignia.
- [ ] **2.3** En **B**, toca la notificación.
  - **Debe pasar:** abre «Peticiones y avisos» con la petición en «Te piden».
- [ ] **2.4** En **B**, toca **Aceptar**.
  - **Debe pasar:** la tarea pasa a **B** en los dos móviles. A los pocos segundos, **A** recibe la notificación «… se encarga de …» y lo ve en «Novedades».
- [ ] **2.5** Repite 2.1 con otra tarea y en **B** toca **«No puedo»**.
  - **Debe pasar:** la tarea queda **sin responsable**, con la etiqueta «Hogar» en los dos móviles, y sale en «Pendientes del hogar». **A** recibe «… queda pendiente del hogar».
- [ ] **2.6** En **A** (o **B**), en esa tarea, toca **«Me la quedo»**.
  - **Debe pasar:** pasa a ser de quien la tocó, en los dos móviles.
- [ ] **2.7** Pide otra tarea en **A** y, antes de que **B** responda, toca **«Retirar»** en Peticiones y avisos.
  - **Debe pasar:** la petición desaparece en los dos y la tarea sigue siendo de **A**.
- [ ] **2.8** En Hogar › Estadísticas, mira la sección «Peticiones».
  - **Debe pasar:** cuenta las pedidas, aceptadas y rechazadas de esta prueba; las retiradas no.

> La caducidad a las 24 h no se puede probar rápido. Si pides algo y nadie responde, al día siguiente debería aparecer como «pendiente del hogar» y «no respondió a tiempo».

## 3. Bring!

- [ ] **3.1** En Hoy, toca el **carrito** de la cabecera.
  - **Debe pasar:** se abre Bring! (o su ficha en Google Play si no está instalada en ese móvil).
- [ ] **3.2** Crea una tarea puntual «Comprar pilas».
  - **Debe pasar:** su fila lleva tres botones: carrito, temporizador y aplazar, y en su detalle hay «Abrir Bring!». Los dos abren Bring!.
- [ ] **3.3** En Ajustes › Lista de la compra, desactiva «Accesos a Bring!».
  - **Debe pasar:** desaparecen los carritos de Hoy (vuelve a activarlo después).

## 4. Resumen semanal

- [ ] **4.1** Hogar › **Resumen semanal**.
  - **Debe pasar:** tareas y minutos de esta semana, comparación con la anterior, reparto por persona y «La semana que viene». La flecha ‹ muestra la semana pasada.
- [ ] **4.2** Ajustes › Avisos: «Resumen semanal» está activado.
- [ ] **4.3** (El domingo a las 19:00) Llega la notificación «Resumen de la semana».
  - **Debe pasar:** al tocarla se abre el resumen.

## 5. Avisos, temporizador y widget (que lo anterior siga bien)

- [ ] **5.1** Ajustes › Avisos › «Probar un aviso».
  - **Debe pasar:** llega en unos segundos.
- [ ] **5.2** Empieza el temporizador de una tarea, sal de la app y vuelve.
  - **Debe pasar:** la notificación fija sigue contando. «Hecha» desde la notificación marca la tarea.
- [ ] **5.3** Widget «Hoy»: toca el punto de una tarea.
  - **Debe pasar:** la fila desaparece del widget sin abrir la app; en el widget solo quedan las vencidas (punto rojo) y pendientes (ámbar). Queda hecha también dentro de la app y en el otro móvil. Sin nada pendiente, dice «Todo al día» y cuántas se han hecho hoy.
- [ ] **5.4** En el widget, toca el temporizador, el calendario y (en una tarea de compra) el carrito.
  - **Debe pasar:** se abre Hogarín con el temporizador en marcha, con la hoja de aplazar de esa tarea, o Bring!, respectivamente.
- [ ] **5.5** Al día siguiente, mira el widget.
  - **Debe pasar:** salen las que tocan hoy y las vencidas (puede tardar hasta 30 min tras la medianoche, o abre la app).
- [ ] **5.6** En Hoy, cambia el orden (chip «Orden: …») a Habitación, Más cortas y Más ligeras, y pliega una sección.
  - **Debe pasar:** se agrupan por habitación o se ordenan de menos a más; la sección plegada solo muestra título y recuento, y sigue plegada al volver a la app.

## 5 bis. Actualizaciones

- [ ] **5.7** Instala la 0.14.0 encima de la 0.13.0 y abre Hoy.
  - **Debe pasar:** sale «Novedades de la 0.14.0»; tras «Entendido» no vuelve a salir.
- [ ] **5.8** Ajustes › Versión › «Buscar actualizaciones».
  - **Debe pasar:** dice «Es la última». Cuando la CI publique una versión más nueva, Hoy muestra «Hay una versión nueva» y «Descargar» abre la página.

## 5 ter. Logros

- [ ] **5.9** Hogar › Logros del hogar, y tócalo para ver el detalle.
  - **Debe pasar:** la racha «al día» tiene sentido con lo que recordáis de los últimos días, y cada logro muestra lo que falta. Lo mismo en los dos móviles.
- [ ] **5.10** Ajustes › Versión: toca 7 veces seguidas «Tienes la versión…» (con quien creó el hogar).
  - **Debe pasar:** se abre «Modo de prueba». En el otro móvil, lo mismo dice que es solo para quien creó el hogar.
- [ ] **5.10b** En el modo de prueba, toca Bronce, Plata, Oro y Platino.
  - **Debe pasar:** baja desde arriba un aviso de trofeo de cada color, de uno en uno; al tocarlo se abren los logros.
- [ ] **5.10c** «Simular valores de logros» y en Hogar › Logros pulsa «+» en Al día.
  - **Debe pasar:** la insignia pasa a color y sale el trofeo de platino. «Salir del modo de prueba de logros» vuelve a lo real.
- [ ] **5.10d** Prueba los avisos de prueba (tarea, petición, resumen), «Simular que hay versión nueva» y «Volver a ver las novedades».
  - **Debe pasar:** cada aviso llega a los 5 s y al tocarlo abre lo mismo que uno real; Hoy muestra la tarjeta de versión nueva y la de novedades.
- [ ] **5.10e** Ver el registro.
  - **Debe pasar:** aparecen el arranque, las sincronizaciones y los avisos programados; «Compartir» abre el menú de Android con el texto.
- [ ] **5.10f** Haz las tareas de hoy hasta dejar Hoy vacío.
  - **Debe pasar:** sale el trofeo de bronce «Todo hecho»; en Logros del hogar, los retos de hoy lo marcan conseguido.
- [ ] **5.11** Deja Hoy sin vencidas varios días seguidos (o haz tareas hasta pasar de 50).
  - **Debe pasar:** al alcanzar un nivel sale el aviso de trofeo de platino, una sola vez.

- [ ] **5.12** En el móvil de quien creó el hogar, Hogar › Personas › activa «Admin» en otra persona y sincroniza.
  - **Debe pasar:** en el móvil de esa persona sale «Admin» y los 7 toques en la versión abren el modo de prueba. Al desactivarlo, se le dice que es solo para admins. En su móvil no hay interruptores.

- [ ] **5.13** Con la copia de seguridad de Google activada (Ajustes › Google › Copia de seguridad), pulsa «Crear copia ahora», desinstala Hogarín y vuelve a instalar el APK.
  - **Debe pasar:** al abrir, está tu hogar y en unos segundos sincroniza sin pedir el código. Si Android no restauró nada, sale la bienvenida (usa «Recuperar mi hogar»).
  - Con cable también se puede forzar: `adb shell bmgr backupnow app.hogarin`, desinstalar e instalar con `adb install`.

- [ ] **5.14** (Con Firebase configurado.) Cierra Hogarín del todo en el móvil B. Desde el A, pide una tarea a B.
  - **Debe pasar:** en unos segundos B muestra «A te pide …» sin abrir la app, y su widget se actualiza. En Xiaomi, si no llega, activa «Inicio automático» para Hogarín y quita el ahorro de batería.

- [ ] **5.15** Hogar › Personas › «Reparto de la semana». Toca una tarea de pasado mañana y elige a otra persona.
  - **Debe pasar:** sale «a mano» y cambian los minutos de arriba. En el otro móvil, tras sincronizar, se ve igual. Cuando se haga la vez anterior, esa tarea pasa a la persona elegida.

- [ ] **5.16** Como admin, Hogar › Personas › «Añadir persona sin móvil» (p. ej. «Abuela»). Marca en Hoy una tarea que le toque.
  - **Debe pasar:** sale «Sin móvil» en Personas, recibe tareas en el reparto y el aviso dice «hecha por Abuela»; en Estadísticas suma para ella. En el otro móvil aparece tras sincronizar. «Darle la app» genera una invitación con la que entra como esa persona.

- [ ] **5.17** Habitaciones › «Seleccionar», marca cocina, salón y baño y pulsa «Añadir tarea a 3 habitaciones». Crea «Barrer» cada 3 días.
  - **Debe pasar:** cada una de esas habitaciones tiene su «Barrer». Mantener pulsada una habitación también entra en la selección.

- [ ] **5.18** Crea «Recoger tendedero» con Frecuencia › «Después de otra tarea» › «Lavadora» y «2 días después».
  - **Debe pasar:** no sale en Hoy; su detalle dice «Espera a que alguien haga «Lavadora»». Marca «Lavadora»: el aviso dice ««Recoger tendedero» en 2 d» y, pasados 2 días, sale en Hoy (en el otro móvil también, tras sincronizar). Deshacer «Lavadora» la devuelve a la espera.

- [ ] **5.19** Marca «Hacer la compra» como hecha en Hoy: escribe 42,50 y elige quién pagó. Repite desde el otro móvil con otro importe. Luego, Hogar › «Gastos de la compra».
  - **Debe pasar:** no se marca hasta guardar el coste (cancelar la deja pendiente); el aviso dice «· 42,50 €». En Gastos salen las dos compras, el total, lo que pagó cada uno y el saldo (uno en positivo y el otro en negativo por la misma cantidad), con «X paga … a Y». Tocar una compra deja corregirla. Desde el widget, «Hecha» en la compra abre Hoy pidiendo el coste.

- [ ] **5.20** Crea «Sacar la basura» con Frecuencia › «Días concretos» › martes y viernes, y «Reciclaje» › «Un día de la semana al mes» › 1.º sábado.
  - **Debe pasar:** el formulario dice cuándo toca la próxima; en la lista sale «Los martes y viernes»; en el calendario solo aparece esos días y el primer sábado. Hecha el martes, vuelve el viernes. En el otro móvil (0.25.0) se ve igual tras sincronizar.

- [ ] **5.21** Hogar › «Gastos del hogar» › «Añadir gasto»: «Luz», 60 €, pagó la otra persona. Como admin, «Cambiar» el reparto a 60 % / 40 %. Luego «Saldar el mes».
  - **Debe pasar:** el total suma la luz y las compras; los saldos cambian al cambiar el reparto; tras saldar, los saldos quedan a 0 y en la lista sale «X pagó a Y» sin sumar al total. En el otro móvil se ve igual tras sincronizar.

- [ ] **5.22** Hogar › «Resumen del mes»: mira el mes en curso y el anterior (‹). «Compartir el resumen» con «Incluir los gastos» y sin él, y mándalo por WhatsApp.
  - **Debe pasar:** las cifras coinciden con el resumen semanal y con «Gastos del hogar»; el texto se lee bien, dice «hasta hoy» en el mes en curso y no lleva importes sin «Incluir los gastos».

- [ ] **5.23** Edita «Limpiar el baño» y añade los pasos «Espejo», «Lavabo», «Váter» y «Suelo» (el último escrito sin pulsar «+»). Marca dos en el detalle, empieza el cronómetro y marca otro allí. Termina la tarea.
  - **Debe pasar:** se guardan los cuatro pasos; en Hoy sale «2/4 pasos» y luego «3/4 pasos»; en el otro móvil se ven las mismas marcas tras sincronizar; al terminar, los pasos quedan desmarcados.

- [ ] **5.24** Marca una tarea en Hoy y otra en una habitación; deshaz una; marca un paso. Termina todo lo tuyo de hoy.
  - **Debe pasar:** el móvil vibra un instante (si «Respuesta táctil» está activada), el ✓ aparece con un salto y la tarea baja a «Hechas hoy». Al terminar sale «¡Todo hecho por hoy!» con la mascota celebrando y, si ayer también estaba todo, la racha.
- [ ] **5.25** Mira las listas vacías (Hoy, una habitación sin tareas, Rutinas, Gastos de un mes sin gastos), cambia el orden de Hoy con el icono de la cabecera y oculta la mascota en Ajustes › Aspecto.
  - **Debe pasar:** cada lista vacía tiene la mascota y, donde toca, un botón que lleva a hacerlo; el icono de ordenar queda verde con un orden distinto de «Estado»; al ocultar la mascota desaparece de todas partes. En tema oscuro se ve igual de bien.
- [ ] **5.26** Borra los datos de la app (o instálala en otro móvil) y crea un hogar nuevo. Sigue el tutorial hasta el final y pulsa «Decirte mis horarios»; guarda y aplica las sugerencias.
  - **Debe pasar:** tras «Crear mi hogar» se llega directamente a Hoy con Hogarín saludando por tu nombre. Cada paso resalta lo que explica (la primera tarea, el +, las pestañas Habitaciones, Rutinas y Hogar) sin que el bocadillo lo tape; «N de M» avanza. Tras las sugerencias se vuelve a Hoy y la tarjeta «¿A qué hora estás en casa?» ya no sale. Al cerrar y abrir la app el tutorial no vuelve; Ajustes › Ayuda › «Ver el tutorial» lo repite. Uniéndose con una invitación sale la variante «Te enseño… cómo os organizáis» sin el paso de invitar.
- [ ] **5.27** En un hogar nuevo pulsa «Ya lo sé» en el segundo paso. Luego abre Gastos, Calendario y el cronómetro de una tarea; en Hoy, pulsa «Añadir el widget».
  - **Debe pasar:** el tutorial se cierra y no vuelve. Cada pantalla enseña una vez su consejo de Hogarín y, tras «Entendido», no vuelve a salir. «Añadir el widget» abre el diálogo de Android para colocarlo; una vez puesto, la tarjeta desaparece. Quien ya tenía la app antes de actualizar no ve el tutorial.
- [ ] **5.28** En Hoy, desliza una tarea a la derecha hasta el final y suelta; desliza otra a la izquierda; desliza una tercera solo un poco. Luego desplaza la lista arriba y abajo. Usa «⋯» en una fila.
  - **Debe pasar:** la primera se marca (vibra, ✓ y baja a «Hechas hoy»); deslizarla a la derecha en «Hechas hoy» la deshace. La segunda abre la hoja de aplazar. La tercera vuelve a su sitio sin hacer nada. El desplazamiento vertical no mueve las filas de lado. «⋯» ofrece «Cronometrar», «Aplazar» y «Ver la tarea». Con TalkBack, las acciones de la fila incluyen «Marcar como hecha» y «Aplazar».
- [ ] **5.29** Toca el nombre de una tarea. Pulsa «Hecha» y luego «Deshacer «hecha»»; abre «Más»; pulsa «Editar», cambia la frecuencia y guarda; vuelve a «Editar» y «Eliminar tarea».
  - **Debe pasar:** se abre la ficha (no el formulario) con su estado, a quién le toca y los pasos. «Hecha» la marca sin salir (en una compra pide el coste). «Más» es una fila con flecha (no parece un botón) que despliega aviso, tiempo, pedir y compartir y se vuelve a plegar; con TalkBack dice si está desplegado. «Más opciones» del formulario se ve igual. Al guardar se vuelve a la ficha con la frecuencia nueva. Al eliminar, la ficha dice «Tarea eliminada» con «Volver».
- [ ] **5.30** Abre Hogar y pulsa el engranaje. Recorre Ajustes; en Ayuda pulsa «Volver a ver los consejos». Elimina un gasto y saca a alguien (cancela).
  - **Debe pasar:** Hogar tiene Tú, Personas (con reparto, gastos, resúmenes y estadísticas) y Logros; Ajustes tiene Avisos, Aspecto, Lista de la compra, Seguridad, Sincronización, Ayuda y Versión. Calendario ya no tiene los iconos de reparto y estadísticas. Los consejos de Gastos, Calendario y el cronómetro vuelven a salir. Las confirmaciones salen en una hoja de la app (en tema oscuro también), con el botón de borrar en rojo y «Cancelar» que no hace nada.
- [ ] **5.31** Ajustes › Ayuda › «Enviar una sugerencia»: tipo «Algo no funciona», un mensaje, tu correo y «Adjuntar datos técnicos». Envía. Repite en modo avión y vuelve a conectar. Envía 6 en un día.
  - **Debe pasar:** los datos técnicos se ven antes de enviar y no llevan nombres ni tareas. Sale «¡Gracias!» y el correo llega al buzón configurado, con «Responder a» tu correo. En modo avión dice que se enviará sola; al volver la conexión y sincronizar, llega. La sexta del día dice que ya van 5. Desde las novedades, «¿Qué te parece?» abre el mismo formulario.
- [ ] **5.32** En Hoy, escribe en «Añadir tarea…»: «Regar las plantas cada 3 días en la terraza» (si no tienes terraza, otra habitación), «basura los martes y viernes», «llamar al fontanero mañana» y «limpiar el horno». Deshaz la última. Escribe otra y pulsa «Más opciones».
  - **Debe pasar:** mientras escribes, debajo sale lo que entiende (nombre · cuándo · habitación). Cada una se crea al pulsar + o Intro con eso; la del fontanero sale mañana y desaparece al hacerla. «Deshacer» quita la tarea. «Más opciones» abre el formulario con el nombre, la frecuencia y la habitación ya puestos. En una habitación, sin decir dónde, se crea en esa.
- [ ] **5.33** (Desde 0.101, sin «Más opciones»: ver 5.123.8.) Pulsa + en Hoy: mira el formulario y abre «Más opciones». Edita una tarea con pasos y otra sin nada especial.
  - **Debe pasar:** de entrada solo se ven nombre, habitación y frecuencia; «Más opciones» enseña días concretos, después de otra tarea, intensidad y pasos. Al editar la de pasos, «Más opciones» ya está abierto; en la otra, cerrado.
- [ ] **5.34** Con tareas pendientes, abre Hoy por la mañana y por la tarde; marca una. Deja 3 vencidas y vuelve. Cierra el mensaje. Luego Ajustes › Ayuda › «Pregúntale a Hogarín»: busca «por qué me toca», «notificaciones», «subtareas» y «xilófono».
  - **Debe pasar:** Hogarín saluda según la hora con las tareas y los minutos que quedan; tras marcar una, anima. Con 3 vencidas propone la más corta y el botón la abre. «Cerrar» lo quita hasta mañana; con la mascota oculta no sale. En Ayuda, cada búsqueda da primero la respuesta que toca (reparto, avisos, pasos), con su botón; «xilófono» dice que no lo sabe y ofrece enviar una sugerencia.
- [ ] **5.35** Deja una habitación con 2 tareas vencidas y 1 para hoy. En Habitaciones pulsa «Hacer lo urgente» en su tarjeta. Marca la primera con «Hecha · siguiente», salta la segunda y bloquea el móvil: en la notificación pulsa «Hecha». Vuelve a la app. Repite desde dentro de la habitación con un cronómetro de otra tarea en marcha.
  - **Debe pasar:** solo sale el botón en habitaciones con pendientes; dentro, dice «3 tareas · ~N min». Empieza por la vencida más antigua y el cronómetro arranca solo. «Hecha» en la notificación pasa a la siguiente de esa habitación; al volver, la pantalla sigue ahí. Al acabar, el resumen dice cuántas hechas, los minutos y que la saltada sigue en Hoy. Con otro cronómetro en marcha pregunta antes de descartarlo. Una rutina sigue funcionando igual.
- [ ] **5.36** Actualiza desde la 0.34. Abre una tarea que nunca hayas cronometrado («Sacar la basura») y otra que sí. Crea «Limpiar los cristales» y «Llamar al gestor» (intensidad alta).
  - **Debe pasar:** la basura dice «~5 min, aproximado»; la cronometrada conserva su tiempo y dice «medido». Los cristales nacen con ~30 min; lo del gestor, con ~45. En el formulario, la intensidad ya no lleva minutos y la nota explica de dónde sale el tiempo.
- [ ] **5.37** En un hogar de dos, en Hoy toca el chip «Para mí» y elige «Todas», luego la otra persona y vuelve a «Para mí». Toca «Orden: Estado» y elige «Más cortas primero» y «Más ligeras primero». Pon la letra del sistema al máximo y mira los botones largos («Hacer lo urgente · …»).
  - **Debe pasar:** encima de las tareas se ven los dos chips con lo elegido (en verde si no es lo de por defecto). «Todas» muestra todo con a quién le toca; la otra persona, solo lo suyo y lo conjunto. Ya no aparece la sección «De …». Al hacer lo tuyo, «Lo tuyo está hecho» ofrece «Ver todas». Más cortas y más ligeras dan órdenes distintos (planchar: ligera pero larga). Los botones de dos líneas quedan centrados. En un hogar de una persona solo sale el chip de orden.
- [ ] **5.38** Hogar › Ausencias: elige tu nombre, «Días sueltos» y marca tres días no seguidos, uno en el mes siguiente (usa la flecha); quita uno y añade. Luego «Del… al…»: toca el día 20 y después el 16, y añade como «Todo el hogar». En Calendario › Mes, toca un día futuro y «Apuntar ausencia o vacaciones».
  - **Debe pasar:** los días marcados se rellenan en verde y debajo se resumen («2 ene, 5 ene y 3 feb»). Al añadir salen en la lista como tramos separados y en el calendario llevan una barra gris. En «Del… al…», tras el primer toque el botón dice «Falta el último día»; con el segundo se marcan del 16 al 20. Volver a marcar días ya apuntados dice «Esos días ya están apuntados». Desde el Calendario se abre con ese día ya marcado y en su mes.
- [ ] **5.39** Hogar › Personas con alguien sin móvil, con la letra del sistema normal y al máximo.
  - **Debe pasar:** el nombre y sus líneas («N min en 14 días», «Sin móvil · la gestiona un admin») ocupan todo el ancho sin partirse palabra a palabra; «Darle la app» y «Sacar» van debajo, a la misma altura y alineados con el texto.
- [ ] **5.40** Abre «Orden: …» en Hoy y desliza la hoja hacia abajo poco a poco y suéltala; repite hasta más de un tercio; luego un gesto rápido corto. Prueba también aplazar, el «⋯» de una fila, una confirmación (borrar un gasto) y un gasto nuevo (desde el título).
  - **Debe pasar:** todas llevan un asa gris arriba. La hoja sigue al dedo; si se suelta pronto vuelve a su sitio, y si se baja más de un tercio o con un gesto rápido se cierra sin elegir nada. Arrastrar empezando sobre una opción no la elige. En el gasto, la lista sigue haciendo scroll.
- [ ] **5.41** En un hogar de dos, marca una tarea que le toca a la otra persona. En el aviso pulsa «Cambiar» y elige a la otra persona; luego «Deshacer». Márcala otra vez y, en su ficha, «Cambiar quién la hizo» › «Ambos». Mira Hoy › «Hechas hoy» y Reparto de la semana.
  - **Debe pasar:** el aviso dice «hecha por ti» con «Cambiar» y «Deshacer»; tras elegir, dice «hecha por Luis» y «Deshacer» quita la tarea hecha. En la ficha sale «Hecha hoy por ti y Luis». En «Hechas hoy» la fila dice quién la hizo. Los minutos de 14 días de Hogar › Personas cambian según quién la hizo. En un hogar de una persona no sale «Cambiar».
- [ ] **5.42** En Cocina, escribe en «Añadir tarea…» «sacar basura» (ya existe «Sacar la basura»); créala igual. En el formulario (+), escribe «Fregar plato» en Cocina y luego elige Baño. Vuelve a Hoy. Pulsa «Revisar», mira la pareja y elige «Quedarse con «Sacar la basura»». Crea otra repetida y pulsa «No son la misma».
  - **Debe pasar:** mientras escribes sale «Ya existe «Sacar la basura» en Cocina.» sin impedir crearla; en el formulario el aviso tiene «Ver» y desaparece al cambiar a Baño. En Hoy sale «¿Tarea repetida?». Al fusionar queda una sola, con el historial de las dos (Calendario) y sin duplicar en Rutinas. «No son la misma» quita el aviso y no vuelve.

- [ ] **5.43** Aplaza dos tareas (+1 día y +3 días). En Hoy, abre «Aplazadas»: salen las dos, la de mañana primero, con «Aplazada hasta …». Cambia el chip a otra persona y vuelve. Marca una como hecha desde ahí; abre la otra y pulsa «Quitar aplazamiento».
- [ ] **5.44** Marca una tarea y ábrela. En «Lo apuntado hoy», «Guardar cambios» está apagado. Marca a otra persona y sube 5 min: sale «Sin guardar: …». Pulsa «Descartar»; vuelve a cambiarlo y «Guardar cambios»: «Hecha hoy por …» y el tiempo cambian y dice «Cambios guardados.». Repite con «Cambiar» en el aviso al marcar otra.

- [ ] **5.45** En Hoy, toca a Hogarín (abajo a la derecha): suben los atajos. Prueba cada uno: «Nueva tarea», «Hacer lo urgente» (con una y con varias habitaciones con vencidas), «Empezar una rutina» (con una que toque hoy), «Cronometrar» (elige una; repite con el temporizador en marcha) y «Pregúntale a Hogarín». Ciérralo tocando fuera y con atrás. Activa «Quitar animaciones» de Android y ábrelo. Oculta la mascota en Ajustes: vuelve el + con el mismo menú. Con TalkBack: «Hogarín: acciones, menú».
- [ ] **5.46** Con el widget en la pantalla de inicio: con pendientes, Hogarín pequeña junto a «Hoy» (contenta; guiñando tras marcar una; preocupada con 3 vencidas). Marca todo: grande, celebrando, con «Todo al día». Oculta la mascota en Ajustes y vuelve al inicio: el widget sale sin ella.

- [ ] **5.47** En un hogar de dos, marca una tarea que le toca a la otra persona. En «Hechas hoy» su círculo es el tuyo y dice «Hecha por ti». Abre la ficha, en «Lo apuntado hoy» marca a la otra persona y «Guardar cambios»; vuelve: círculo de la otra persona y sin nota. Marca a las dos: «Ambos».

- [ ] **5.48** En un hogar de dos, marca varias tareas como hechas con una persona (hoy o días atrás de esta semana desde Calendario). Abre Hogar › Reparto de la semana › «Recalcular reparto»: la hoja enseña la semana de cada uno antes → después y qué tareas cambian; «Cancelar» no toca nada. «Recalcular»: las tareas cambian de persona en Hoy y en el otro móvil tras sincronizar. Vuelve a pulsarlo: «El reparto ya está equilibrado». Comprueba que una fija, una conjunta y una pedida no se mueven.

- [ ] **5.49** En Habitaciones, mira una habitación con 3 tareas vencidas o de hoy: 0 % y «0 de 3 hechas · …». Marca una: 33 % y «1 de 3 hechas · quedan 2»; el porcentaje de arriba (la casa) sube igual. Una habitación sin nada para hoy marca 100 % y «Nada para hoy». Abre la habitación: «Hoy: 1 de 3 hechas (vencidas y de hoy)».

- [ ] **5.50** En Hoy, toca la lupa. Escribe «NEVERA», «baño» (sin y con tilde), «espejo» (un paso del baño) y «limpiar cocina»: comprueba el orden, «Paso: Espejo» y la habitación como botón arriba. Abre un resultado y vuelve. Escribe algo que no exista y pulsa «Crear «…»». Repite desde la lupa de Habitaciones. Con TalkBack, cada resultado lee nombre, habitación y cuándo toca.

- [ ] **5.51** Marca una tarea con el ✓: el confeti sale del ✓ y no tapa nada (puedes tocar otra fila mientras cae). Desliza otra a la derecha: sale de donde soltaste. Márcala desde su ficha: sale del centro. Haz lo último de hoy: llueve confeti con «¡Todo hecho por hoy!». Cierra y abre la app: no vuelve a llover. Acaba una rutina en el modo rutina: llueve. Consigue un logro: estallido dorado bajo el aviso.
- [ ] **5.52** Pon Ajustes › Aspecto › «Confeti» en Nada y marca una tarea: sin confeti (sí vibra y sale el ✓). Vuelve a Normal, activa «Quitar animaciones» en Accesibilidad del móvil y marca otra: sin confeti. Con TalkBack, el confeti no se lee.

- [ ] **5.53** Con TalkBack, en Hoy: cada tarea lee «Nombre. Vencida hace N días, Habitación. N de M pasos. Nota» y ofrece «Marcar como hecha» y «Aplazar» en las acciones. Las cabeceras plegables dicen si están abiertas. En Logros, «N de M niveles». En Estadísticas, «Aviso: reparto desequilibrado». Repite en Habitaciones, una habitación, la ficha, Nueva tarea, Calendario, Rutinas, Hogar, Buscar y Ajustes, y apunta en `docs/auditoria-accesibilidad.md` lo que no se entienda.
- [ ] **5.54** Con el tema claro y luego el oscuro y la letra del móvil al máximo, recorre esas mismas pantallas: ningún texto cortado ni solapado, «Ambos» y las iniciales de las personas se leen bien, y las casillas sin marcar se distinguen.

- [ ] **5.55** En Hogar › «Invitar a alguien», escanea el QR con la cámara de otro móvil **sin Hogarín**: abre la página con «Te han invitado a un hogar» y el código. Descarga e instala, vuelve a la página y toca «Abrir en Hogarín»: abre «Unirme a un hogar» con el código puesto. Únete: en Hoy sale el tutorial («Te enseño en un minuto cómo os organizáis…»). Repite con «Enviar el enlace» por WhatsApp: el enlace se puede tocar. En un móvil que ya tenga Hogarín y haya visto el tutorial, únete a otro hogar: vuelve a salir.

- [ ] **5.56** En Ajustes › «Ver el tutorial»: cada paso abre su pantalla y resalta lo que explica. En Hoy, la primera tarea (con su nombre en el título), el campo «Añadir tarea…» y Hogarín. En Habitaciones, la primera habitación. En Calendario, la semana. En Rutinas, «Nueva rutina». En Hogar, Personas: «invitar» si estás solo, «reparto» si no. Al acabar vuelve a Hoy. El bocadillo nunca queda fuera de la pantalla ni tapa lo resaltado (prueba con letra grande y con varias personas). «Ya lo sé» a mitad también vuelve a Hoy y no repite el tutorial.

- [ ] **5.57** En Hoy, «⋯» de una tarea semanal › «Eliminar tarea». Sin motivo no deja; con «No es necesario», desaparece de Hoy y el aviso dice cuándo vuelve (en una semana). «Deshacer» la devuelve. Con «Otra» y un texto, el texto aparece en Estadísticas. En una tarea de una sola vez no sale la opción.
- [ ] **5.58** Estadísticas › «Tareas eliminadas de Hoy»: cuenta las eliminadas en los dos móviles, el motivo más repetido va primero y «Qué cambiar» abre la tarea o el reparto.

- [ ] **5.59** Habitaciones › activa «Ver todas las tareas en lista»: salen todas las tareas de cada habitación, lo vencido arriba. Toca una (abre la ficha) y el lápiz de otra (abre «Editar la tarea»). Cierra y abre la app: sigue en lista.
- [ ] **5.60** Con dos personas: en la ficha de una tarea (desde Hoy) ya no hay «Rotar / Siempre / Juntos»; sí «La hicimos juntos». En «Editar la tarea» › Reparto, cambia a «Siempre María» y guarda: el icono de la fila en Hoy pasa a María. Sin guardar («atrás»), no cambia.
- [ ] **5.61** Pon «Fregar el suelo del baño» rotativa y «Limpiar la ducha» siempre de María, las dos para hoy y los dos con carga parecida. Hogar › Recalcular reparto: el suelo del baño va a María «(con «Limpiar la ducha», misma habitación)».

- [ ] **5.62** Edita «Fregar los platos» › Momento del día › «Noche» y guarda. En Hoy › Ordenar › «Momento del día»: aparece en «Noche» y su línea dice «por la noche». El grupo de la franja actual lleva «· ahora». En el otro móvil, tras sincronizar, también está en «Noche».

- [ ] **5.63** Estos días (Navidad), Hogarín lleva gorro rojo en Hoy (botón y listas vacías), en Ajustes y en el widget. Ajustes › «Disfraces en fiestas» lo apaga en la app y, al volver a la pantalla de inicio, en el widget. Con Hogarín desactivado, el interruptor de disfraces no sale.

- [ ] **5.64** Nueva tarea «Aspirar» › Habitación › «Toda la casa»: el texto dice la duración (por habitación × habitaciones). Guarda: hay una sola tarea, en Hoy se lee «Toda la casa · … · ~N min (M × K habitaciones)» y aparece en la ficha de cada habitación y en Habitaciones › lista. Márcala: el progreso de todas las habitaciones sube. Edítala y quita «Toda la casa»: vuelve a una sola habitación.

- [ ] **5.65** En Hoy, las vencidas tienen la barra roja; las que tocan hoy, naranja. En Habitaciones › lista, los puntos siguen los mismos colores. Ajustes › «Ver los consejos otra vez»: en Hoy sale «La rayita de colores» con la leyenda. «Pregúntale a Hogarín» › «barra» la encuentra. «Ver el tutorial»: después de «¿Ya has hecho…?» sale «¿Y la rayita de colores?» resaltando la fila.

- [ ] **5.66** Ajustes › Widgets › «Racha» y «Tiempo de hoy»: se ofrecen para la pantalla de inicio (también en el selector de widgets del móvil, con su imagen). La racha y los minutos coinciden con la app; al marcar algo en la app (o en el widget de Hoy) cambian al salir. Con todo hecho: «¡Todo hecho por hoy!» y «Hecho hoy». Tocar cualquiera abre la app.

- [ ] **5.67** Aplaza una tarea a pasado mañana. En Hoy › Aplazadas › «⋯»: salen «Quitar aplazamiento» y «Cambiar el día». «Quitar aplazamiento» la devuelve a Hoy (o a su día) y «Deshacer» la vuelve a aplazar.

- [ ] **5.68** En Calendario › Semana, toca «Hecho · …» y luego «Queda · …»: cada apartado se pliega por separado (se siguen viendo el recuento y los minutos). Cambia de día y sal y vuelve a la pestaña: siguen como los dejaste.

- [ ] **5.69** Añade el widget «Hogarín · Racha» desde el selector de widgets: ocupa 2×1 (como el de racha de Duolingo), con la racha y la frase a la izquierda y Hogarín a la derecha, sin recortes. Agrándalo a 2×2: sigue viéndose bien. Añade «Hogarín · Tiempo de hoy»: ocupa 3×1, con el título, la cifra y la línea de tareas llenando el widget sin márgenes grandes arriba ni abajo.

- [ ] **5.70** Widget «Racha» en 2×1: fondo crema, llama y cifra arriba, frase entera en una línea y Hogarín asomando por abajo sin círculo. Agrándalo a 2×2: Hogarín crece sin salirse por los lados. Hazlo lo más bajo posible: Hogarín desaparece y el texto no se corta.
- [ ] **5.71** Widget «Tiempo de hoy» en 3×1: fondo verde claro, cifra grande, barra de lo hecho y «N tareas · llevas X» sin solaparse. Redúcelo a 2×1: la línea de abajo queda en «N tareas». Agrándalo a 3×2: todo sigue centrado y legible.

- [ ] **5.72** Widget «Tiempo de hoy» en 3×1 con una sola tarea pendiente («1 tarea · llevas X min»): la línea de abajo se ve entera, sin cortarse por el borde inferior.

- [ ] **5.73** Actualiza a la 0.55: el icono de la app es Hogarín sobre crema, centrada y sin tocar los bordes (prueba también con iconos temáticos de Android 13: se ve la silueta con ojos y ✓). Al abrir, el arranque es crema. En Hoy y en el botón redondo, Hogarín tiene volumen, patitas y mofletes; el ✓ de la boca no toca los ojos en ninguna cara (celebrando, preocupada, dormida…) ni con el gorro de Navidad. Los fondos son crema y los títulos de las pestañas usan la letra redondeada.

- [ ] **5.74** Widget «Hoy» en 4×2: fondo crema, «Hoy · 3 de 8 · quedan …» con barra, la siguiente tarea en tarjeta con «Hecha» y debajo otra con «+N más». Toca «Hecha»: desaparece y sube la siguiente; la barra avanza. Redúcelo a 4×1: queda una fila con Hogarín, la tarea y «Hecha», sin cortes. Agrándalo a 4×3 o más: aparece la lista con temporizador y aplazar. Con el tema oscuro se ve igual. Sin pendientes: «¡Todo al día!» con lo hecho.

- [ ] **5.75** Hoy: arriba Hogarín, «¡Buenos días/tardes/noches, (tu nombre)!» y la fecha. La tarjeta verde muestra el anillo «hechas/total», «Quedan …» y las vencidas; con racha de 2 días o más, la píldora amarilla. Marca una tarea con el círculo de la derecha: el anillo avanza. Desliza otra: sigue funcionando. Habitaciones: cada tarjeta con su anillo y porcentaje; arriba «Toda la casa» con «Lo urgente», que abre el recorrido de la habitación más atrasada. La pestaña activa lleva una píldora verde.

- [ ] **5.76** Con dos móviles en el hogar, en el que no es admin: en Hogar › Personas no salen «Sacar» ni «Nuevo móvil» en las demás personas. En el de quien creó el hogar, sí (y en su propia fila no). Haz admin a la otra persona: ya los ve en las demás, pero no en quien creó el hogar. Ajustes › Diagnóstico: comparte el registro y comprueba que no aparece ningún código ni enlace `hogarin://unirse?t=…` completo.

- [ ] **5.77** Hoy: bajo la tarjeta del día salen píldoras (en hogar compartido «Para mí», «Todas» y cada persona; siempre «Urgentes» y el orden). Toca «Urgentes»: solo quedan las vencidas; sin vencidas sale «Nada urgente». Abajo a la derecha, «Añadir» con la cara de Hogarín abre el menú; al bajar por la lista se queda en círculo y vuelve a «Añadir» arriba. En la pantalla de inicio, «Hoy» y las cifras de los widgets salen en la letra redondeada de la app.

- [ ] **5.78** Hoy: bajo la tarjeta del día hay una sola fila: «Mías | Todas» (en hogar compartido) y «Ver». En «Ver» elige otra persona, activa «Solo lo urgente» y cambia el orden: la lista cambia al momento y el botón muestra un punto amarillo. Pestaña «Casa»: las habitaciones en filas, cada una con su anillo y una línea; ▶ en las que tienen algo pendiente abre lo urgente; «Todas las tareas» cambia a la lista; «Seleccionar» sigue marcando varias.

- [ ] **5.79** Calendario: una fila con «Semana | Mes» y «Ver» (en hogar compartido); en otra semana sale «Volver a hoy» bajo la fecha. Rutinas: las de hoy arriba con barra y «Empezar»/«Seguir»; tocar una abre la edición, con «Desactivar rutina». Hogar: personas en filas; el ⋯ solo sale si puedes hacer algo con esa persona y ofrece solo lo permitido. Ficha de una tarea: «Hecha» con dos iconos al lado; tocar «Aviso diario» elige hora (o, si ya tiene, cambiarla o quitarla).

- [ ] **5.80** Hoy: el reloj de arena abre «¿Cuánto tiempo tienes?»; cambiar de 15 a 30 min añade tareas; tocar una la saca y entra otra; «Empezar» recorre la tanda y «Hecha» en la notificación pasa a la siguiente. Widget Hoy: «15′» abre la tanda. Casa → chispas: cambiar el día y «Toda la casa» recoloca el plan; «Fijar» las pone en el calendario y «Deshacer» las devuelve. Ficha de una tarea → «Nota»: se ve en la ficha y al cronometrarla, y en el otro móvil tras sincronizar. Mantener pulsado el icono: los tres accesos abren su pantalla.

- [ ] **5.81** Tras instalar la 0.64: el hogar sigue sincronizando (Ajustes › Sincronizar ahora). En la página de descarga sale «SHA-256 del APK» y coincide con `sha256sum` del archivo descargado. Los botones del widget siguen funcionando.

### 5.82 Privacidad y tus datos (0.66.0)

1. Ajustes › Privacidad y tus datos: toca cada fila de «Qué se guarda y dónde»: sale su explicación.
2. Exportar mis datos › Hoja de cálculo › Exportar y compartir: guarda el archivo y ábrelo en una hoja de cálculo; las tildes se ven bien y hay secciones Personas, Tareas, Lo hecho, Rutinas, Ausencias y Gastos. Repite con JSON.
3. En un móvil de prueba con hogar compartido: Borrar mis datos y salir. El botón no se activa hasta escribir BORRAR. Tras borrar, sale la bienvenida; en el otro móvil, tras sincronizar, la persona aparece como «Persona que se fue».
4. Con el móvil que creó el hogar: Borrar el hogar entero pide escribir el nombre. En otro móvil, la fila dice «solo quien lo creó».
5. Hojas inferiores (Ver y ordenar, por ejemplo): arrastra hacia abajo desde el asa o el título, también empezando encima de un chip: se cierra. El botón de abajo queda por encima de los botones de Android.
6. Aviso de incidente: en el SQL Editor, `insert into public.app_notices (id, title, body) values ('prueba', 'Aviso de prueba', 'Texto');`, sincroniza: sale en Hoy; «Entendido» lo cierra. Después: `delete from public.app_notices where id = 'prueba';`.

### 5.83 Modo oscuro y accesibilidad (0.67.0)

1. Ajustes › Aspecto › Oscuro: la tarjeta del día es verde suave; las hojas inferiores se distinguen del fondo; el «+» de añadir sin texto se ve (gris, no transparente).
2. Negro puro: el fondo es negro y la app se recarga; los widgets también pasan a negro (al salir de la app).
3. Ajustes de Android › Pantalla › Tamaño de fuente al máximo: al volver, la app se recarga; los títulos no crecen más de 1,5 veces y los nombres largos de tareas bajan de línea. Los botones de Hoy (Mías/Todas, ⧗, Ver) bajan de línea si no caben.
4. Una tarea vencida lleva «!» antes del nombre; en el widget, el punto lleva «!» (vencida) o «✓» (hecha).
5. Accesibilidad › Quitar animaciones: marcar una tarea, abrir una hoja y conseguir un trofeo no se mueven.
6. Con TalkBack: al marcar una tarea se lee «… hecha. Deshacer disponible»; en una fila, el menú de acciones tiene Marcar, Aplazar y Cronometrar.

### 5.84 · Estadísticas y «Tu año en casa» (0.68)

1. Hogar › Estadísticas: cambia entre Semana, Mes y Año. Las cifras muestran ▲ o ▼ frente al periodo anterior, salen hasta tres frases de Hogarín y el calendario de calor tiene un cuadro por día.
2. Con dos personas, cambia el reparto entre Minutos, Esfuerzo y Organiza: los porcentajes cambian y el texto de ayuda explica cada medida.
3. Crea una tarea nueva: en Organiza suma una a quien la creó.
4. Abre y cierra «Por habitación», «Evolución · 8 semanas» y el resto: con TalkBack se anuncia si están abiertas.
5. En Hoy (del 20/12 al 6/1) sale «Tu 2026 en casa está listo». «Ahora no» la quita; «Verlo» abre las tarjetas.
6. Pasa las tarjetas tocando la mitad derecha o «Siguiente», vuelve con la izquierda o «‹». En la última, «Compartir la imagen» abre el menú de compartir con una imagen de la tarjeta.
7. Resumen semanal y mensual: bajo los minutos sale el cambio en % y debajo las frases de Hogarín.
8. Con nombre y letra grandes, el saludo de Hoy cabe en una línea (la letra se reduce un poco).

### 5.85 · Bienvenida y primeros pasos (0.69)

1. Borra los datos (o instala limpia). La bienvenida tiene 5 pasos (desde la 0.105) con puntos de progreso; «Siguiente» se activa al poner tu nombre.
2. Paso 2: pon 2 baños y 0 lavaderos. Paso 3: activa Perro y Plantas. El plan («N tareas · ~M min al día») cambia con cada cambio y con la exigencia del paso 4.
3. «Crear mi hogar»: en Casa salen «Baño 1», «Baño 2» y «Mascotas»; no hay lavadero.
4. El tutorial tiene 4 pantallas (hola, marcar hecha, añadir, listo). Después, en Hoy, «Primeros pasos · 0/5».
5. Marca una tarea: se tacha la primera. «Activa los avisos» abre la explicación de Hogarín y luego el permiso de Android.
6. ✕ oculta la tarjeta; Ajustes › «Ver «Primeros pasos» en Hoy» la trae de vuelta.
7. Con letra grande: «Habitaciones» y los títulos de sección caben en una línea.

### 5.86 · Análisis de uso (0.70)

1. Instala limpia y crea el hogar. En «Primeros pasos» sale «¿Ayudas a mejorar Hogarín?». Toca «No, gracias»: desaparece y Privacidad tiene el interruptor apagado.
2. Enciéndelo en Privacidad. Marca una tarea, abre Habitaciones y sal de la app.
3. Ajustes › Sincronización: comparte el «Id de cuenta» (0.70.1). En GitHub, Actions › «Hogarín · Android» › Run workflow con ese id en «operador».
4. Vuelve a abrir Ajustes: sale «Análisis de uso (operador)». En Resumen hay 1 instalación activa y 1 tarea marcada.
5. Journeys enseña `/hoy` y `/habitaciones`; Funnels › Bienvenida tiene los pasos con cifras; Logs, «Sin errores» o los agrupados.
6. Apaga el interruptor en Privacidad: lo pendiente se borra y no se envía más.
7. En otro móvil (no operador) Ajustes no tiene la entrada y `/analisis` dice «Solo para operadores».

### 5.87 · Restaurar una copia sin código válido (0.71)

1. En un móvil de prueba con un hogar compartido, haz una copia (Ajustes › Copia de seguridad). Luego borra el hogar entero (Privacidad y tus datos › «Borrar el hogar»).
2. Recuperar › «Desde una copia» con ese archivo y su código: sale «Copia restaurada y hogar conectado». Ajustes › Sincronización sincroniza sin error y la otra persona aparece sin móvil.
3. Hogar › Personas › invita a la otra persona con «Nuevo móvil»: al aceptar en su móvil vuelve a ser ella, con su historial.
4. Con un hogar que siga en el servidor y un código cambiado después de la copia: sale «Copia restaurada: falta una invitación». Al unirte con una invitación de «Nuevo móvil», lo que solo tenía la copia aparece en el hogar de los dos.
5. En modo avión, restaura una copia de un hogar borrado: sale «No se ha podido hablar con el servidor». Quita el modo avión: se conecta solo.

### 5.88 · Mucho historial (0.71)

1. Con un hogar de varios meses, abre Estadísticas y cambia Semana / Mes / Año: responde al momento.
2. Marca una tarea en Hoy: el widget y la racha se actualizan sin parón.

### 5.89 · Código de recuperación sin capturas (0.72)

1. Ajustes › Código de recuperación › «Mostrar» y haz una captura de pantalla: Android dice que la app no la permite.
2. Con el código a la vista, abre «Recientes»: la miniatura de Hogarín sale en negro. Al volver, el código está tapado.
3. Toca «Mostrar» y espera un minuto: se tapa solo.

### 5.90 · Cómo te aviso (0.73)

1. Ajustes › Avisos › «Resumen por la mañana» y elige una hora dentro de dos minutos: llega un solo aviso con lo de hoy y, al tocarlo, se abre Hoy.
2. Vuelve a «Una a una» con dos tareas sin hora propia: a la hora por defecto llega un solo aviso «2 tareas para las…».

### 5.91 · Colores del móvil (0.73, Android 12+)

1. Ajustes › Aspecto › Color › «Colores del móvil»: la app se recarga con los colores del fondo de pantalla.
2. Cambia el fondo del móvil y vuelve a abrir Hogarín: los colores cambian; los de las personas, no.

### 5.92 · Ficha de Ajustes rápidos (0.73)

1. Ajustes › Aspecto › «Añadir la ficha» (Android 13+) o desde el lápiz del panel: aparece «Hogarín · Quedan N hoy».
2. Tócala › «Ya lo hice» › una tarea: se abre Hoy con la tarea hecha y «Deshacer».
3. Tócala › «Añadir tarea» › escribe «Limpiar el horno el sábado»: se añade.

### 5.93 · Nueva identidad (0.74)

1. Instala la 0.74: el icono es la casa de una línea blanca sobre verde (también en un launcher con iconos redondos) y el arranque, verde con el logo y «Hogarín».
2. Un aviso de prueba (Ajustes › Avisos) y la ficha de Ajustes rápidos: el icono pequeño es la casa de una línea sin ojos y se distingue bien.
3. Hogarín en Hoy, en una habitación vacía y en vacaciones: con brazos y contorno; el ✓ de la boca no toca los ojos.
4. Marca como hecha «Regar las plantas» como última tarea del día: la celebración sale con la regadera.
5. Ajustes › Aspecto › Color de Hogarín › Coral: cambia en la app y, en unos segundos, en los widgets; el logo y el icono siguen verdes.

### 5.94 · Animaciones al estilo de Hogarín (0.75)

1. Marca una tarea con el ✓: el círculo se aplasta y rebota, el ✓ se dibuja, sale un anillo y confeti con contorno (tiras, puntos, ✓ y estrellas) y, a los 0,4 s, la fila sale hacia la derecha. El anillo del día avanza y Hogarín, arriba, guiña y salta.
2. Haz lo último de hoy: dos cañones de confeti desde las esquinas de abajo, luego lluvia, y Hogarín salta en «¡Todo hecho por hoy!». Si la racha sube, la llama 🔥 salta y suelta chispas.
3. Consigue un logro: el aviso baja con un rebote, lo recorre un brillo y después cae confeti dorado.
4. Ajustes › Aspecto › Color de Hogarín › Coral: parte del confeti sale coral.
5. Abre una hoja (Ordenar por, Más opciones): sube con un pequeño rebote. Cambia de pestaña: el contenido entra un poco de lado. Abre Rutinas y Casa: las filas entran una tras otra.
6. Activa el ahorro de batería y vuelve a la app: Hogarín de la cabecera deja de «respirar».
7. Activa «Quitar animaciones» en la accesibilidad del móvil: no sale confeti, nada se mueve y todo funciona igual.

### 5.95 · Más animaciones (0.76)

1. Abre una lista vacía (p. ej., Gastos sin gastos o Duplicados sin ninguno): Hogarín se mueve según su cara (zetas, burbujas o respira). Ayuda: Hogarín piensa con burbujas.
2. Ajustes › Copia de seguridad › hacer una copia: Hogarín echa humo por la chimenea y, al acabar, salta un ✓. Invitar y Unirse muestran lo mismo mientras esperan.
3. Con el hogar sincronizado, en Hoy, Calendario y Casa desliza hacia abajo desde arriba: Hogarín asoma con humo, «Buscando cambios…», y luego «Al día». En modo avión dice «Sin conexión ahora».
4. Provoca un error (p. ej., Unirse con un código caducado): la tarjeta se agita, el móvil vibra y Hogarín sale preocupado.
5. Consigue un logro: la medalla del aviso da una vuelta. Abre Logros y Estadísticas: las barras crecen y las cifras cuentan; vuelve a entrar: ya no se repite.
6. Abre una tarea con pasos y márcalos: cada cuadro rebota con el ✓ dibujado; al marcar el último, Hogarín guiña y propone «Marcar como hecha». Tócalo: la tarea queda hecha.
7. Empieza el cronómetro de una tarea de 1 min: el anillo se llena y late al llegar al minuto; termina: confeti y Hogarín salta.
8. Toca el botón de Hogarín en Hoy (o el + sin mascota): las opciones salen en abanico y el + gira hasta ser una ×.
9. Pulsa y mantén un botón principal: se hunde sobre su canto. Un botón secundario, un chip o un icono se aplastan. Cambia un interruptor (Ajustes, Planificar): el botón cruza con rebote y TalkBack lo lee como interruptor.
10. Tras actualizar, en Novedades Hogarín cae con un rebote y suelta estrellas; en la bienvenida, en cada paso.
11. Con el ahorro de batería: sin zetas, burbujas ni humo en bucle. Con «Quitar animaciones»: nada se mueve y todo funciona igual.

### 5.96 · Tareas compactas (0.77)

1. Abre Hoy tras actualizar: las tareas ocupan dos líneas, con una franja de color a la izquierda según la urgencia, y caben bastantes más sin desplazar.
2. Hoy › Ver › «Tamaño de las filas»: prueba Cómoda (como antes, con «…» y barra), Compacta y Mínima (una línea con los minutos). Sal y vuelve a entrar: se mantiene. Abre una habitación y el calendario › un día: usan el mismo tamaño.
3. Aplazadas: salen agrupadas por día («Mañana · 3», «5 ene · 1») y las filas no repiten «Aplazada hasta…».
4. Pliega Vencidas y Para hoy: se juntan en una fila de chips arriba; toca un chip y la sección se despliega.
5. En compacta, mantén pulsada una tarea: sale su menú (Cronometrar, Aplazar…). Desliza a la derecha y a la izquierda: marca y aplaza como siempre.
6. Con letra grande y TalkBack: la fila se lee entera (nombre, estado, habitación, minutos) y el círculo se acierta al primer toque.
7. Baja por la lista de Hoy: el botón de Hogarín se aparta; sube un poco: vuelve.

### 5.97 · Gestos en los avisos (0.78)

Necesita un hogar compartido con alguna petición o novedad.

1. Hoy › campana: desliza una novedad a la derecha. Vibra al pasar la mitad, desaparece y sale «Archivado · Deshacer». Toca «Deshacer»: vuelve.
2. Desliza otra a la izquierda: sale «Aplazar hasta…» con En 1 hora, Esta tarde, Mañana y El lunes. Elige «En 1 hora»: desaparece y abajo pone «1 aviso aplazado». Pasada la hora, vuelve y la campana lo cuenta.
3. Mantén pulsada una novedad: la cabecera se vuelve verde con ✕, «1» y cuatro símbolos. Toca otra: «2». Toca la papelera: desaparecen. Pulsa «atrás» con la selección en marcha: se cancela sin salir.
4. Con una petición que te hacen: deslizar a la derecha no la archiva («Responde»). Selecciónala y toca la papelera: pregunta «¿Responder No puedo?»; al confirmar, la otra persona ve la respuesta.
5. Archiva una y abre «Archivados» al final: toca «Devolver» y vuelve a su sección.
6. Con TalkBack: en un aviso, las acciones ofrecen Archivar, Aplazar, Eliminar y Seleccionar.

### 5.98 · Grupo del hogar (0.79)

Necesita un hogar compartido y un grupo de WhatsApp, Telegram o Signal.

1. Abre Hoy: sale «¿Tenéis un grupo del hogar?» y un bocadillo en la cabecera. Cierra la tarjeta con ✕: no vuelve.
2. Toca el bocadillo › en la app de mensajería copia el enlace del grupo › pégalo. Escribe algo que no sea un enlace: avisa en rojo. Con el enlace: «✓ Grupo de WhatsApp» y «Guardar».
3. Toca el bocadillo: se abre el grupo. En el otro móvil, tras sincronizar, el bocadillo también lo abre.
4. Mantén pulsada una tarea › «Enviar al grupo…» › «Ya está» › «Compartir…»: sale «Compartir» de Android con el texto.
5. Mantén pulsado el bocadillo (o Ajustes › Grupo del hogar) › «Quitar el enlace»: pregunta y lo quita en los dos móviles.

### 5.99 · Fecha de la cabecera y encadenadas (0.80)

1. Hoy con la letra del móvil normal: la fecha sale entera («Sábado, 26 de diciembre») si cabe. Sube la letra al máximo en Ajustes de Android: pasa a «Sáb, 26 dic» o «Sáb 26», siempre en una línea y sin encoger. Con TalkBack se lee completa.
2. Crea «Tender la ropa» 1 día después de «Poner la lavadora» (sin hacer la lavadora). En la habitación, «Tender la ropa» lleva «Espera a «Poner la lavadora»» y no «Toca mañana»; si la lavadora toca hoy o está vencida, lleva «Bloquea «Tender la ropa»».
3. Marca «Tender la ropa»: sale «Falta «Poner la lavadora»». Prueba «Marcar las dos» (quedan hechas las dos), «Marcar solo…» y «Cancelar». Lo mismo desde el detalle con «Hecha».
4. En un hogar compartido con la lavadora asignada a otra persona: la pregunta dice «le toca a…» y ofrece «Pedírselo al grupo…» con el texto listo.

## 6. Corregir días pasados

- [ ] **6.1** Calendario › un día de ayer › «+ Apuntar algo que se hizo».
  - **Debe pasar:** queda registrado en ese día, y en el otro móvil también.
- [ ] **6.2** Toca ese registro y cambia quién lo hizo.
  - **Debe pasar:** el cambio se ve en el calendario de los dos móviles.

## 7. Sin conexión

- [ ] **7.1** Pon **A** en modo avión, marca una tarea como hecha y quita el modo avión.
  - **Debe pasar:** se sube sola en unos segundos y **B** la ve hecha.

## 8. Copia de seguridad

- [ ] **8.1** Ajustes › Copia de seguridad › «Hacer una copia y guardarla…».
  - **Debe pasar:** se guarda el archivo sin error.

## 9. Limpiar

- [ ] **9.1** Borra «Prueba con fecha», «Comprar pilas» y las demás tareas de prueba (detalle de la tarea › «Eliminar tarea»).

## Resultado

Anota aquí lo que haya fallado (número de prueba y qué pasó), o pásame las capturas:

-

### 5.100 · Tareas en el calendario del móvil (0.81)

1. Ajustes › Calendario del móvil › activa «Ver mis tareas en el calendario»: pide el permiso de calendario. Niégalo: el interruptor sigue apagado y explica cómo darlo.
2. Dalo: en la app de calendario del móvil aparece el calendario «Hogarín» con tus tareas y las conjuntas de los próximos 14 días (las de otra persona, no). Las que tienen hora de aviso, en su hueco; las demás, de todo el día. Sin recordatorio del calendario.
3. Marca una como hecha en Hogarín y vuelve al calendario: su evento ya no está y sale la siguiente fecha. Cambia la hora de aviso de una tarea: el evento se mueve.
4. Borra a mano un evento en el calendario y vuelve a Hogarín: se crea de nuevo.
5. Elige otro calendario en «Calendario»: los eventos pasan a ese. «Quitar del calendario»: se borran todos y el interruptor se apaga.

### 5.101 · Avisos y calendario sin abrir la app (0.82)

1. Activa el calendario del móvil y deja la app cerrada (deslízala fuera de «Recientes») un día entero con el móvil cargando por la noche: al día siguiente siguen llegando los avisos y el calendario muestra los 14 días a partir de hoy.
2. Pide a otra persona del hogar que marque una de tus tareas conjuntas sin que abras Hogarín: en unas horas desaparece de tu calendario y no te avisa.
3. En Ajustes › Registro, busca «segundo-plano: Avisos (…) y calendario al día» con una hora en la que no abriste la app.
4. En un Xiaomi con ahorro de batería: anota si la puesta al día llega a ejecutarse (la guía de batería de Hogarín lo mejora).

### 5.102 · Aviso de encadenadas en todas partes (0.82)

1. Con «Tender la ropa» después de «Poner la lavadora» y la lavadora sin hacer, cronometra «Tender la ropa» y guarda: pregunta «Falta «Poner la lavadora»». «Marcar las dos» deja las dos hechas.
2. Lo mismo desde «Hacer lo urgente» de su habitación y desde «Tengo 15 minutos» (botón «Hecha · siguiente»).
3. En la ficha de «Tender la ropa», «La hicimos juntos»: pregunta antes.
4. En el widget, «Hecha» en «Tender la ropa»: abre Hoy con la pregunta en lugar de marcarla.

### 5.103 · «La hago yo» (0.83)

1. Hogar con Ana y Luis (dos móviles). En el móvil de Ana, en Hoy, mantén pulsada una tarea de Luis: la primera opción es «La hago yo». Tócala: la tarea pasa a «Lo mío», con «La haces por Luis», y sale «Deshacer» unos segundos.
2. En el móvil de Luis, al sincronizar: aviso «Ana hace «…» por ti» y la novedad en Peticiones y avisos. La tarea sale como «Ana la hace por ti».
3. «Deshacer» en el móvil de Ana: vuelve a Luis y su aviso desaparece de la bandeja.
4. Ábrela desde la ficha: tarjeta «Es de Luis» con «La hago yo»; después, «La haces tú» con «Devolver a Luis».
5. Hazla: cuenta para Ana en Estadísticas; la siguiente vez se reparte como siempre.
6. En una pendiente del hogar, el botón dice «La hago yo» (antes «Me la quedo»). Las conjuntas no tienen la opción.

### 5.104 · Hogar borrado por falta de uso (0.83)

1. En un servidor de pruebas, pon la última conexión del hogar a hace 13 meses (`update household_activity set last_seen_at = now() - interval '13 months'`) y ejecuta `select purge_expired()`: el hogar desaparece del servidor.
2. Abre la app en un móvil del hogar y sincroniza: no da error; Hoy enseña «Tu hogar vuelve a estar en el servidor» hasta tocar «Entendido». Los datos siguen en el móvil y vuelven a subir.
3. Con un hogar que sí existe y del que un admin te sacó, sincronizar sigue diciendo «No perteneces a este hogar» (no se crea otro).

### 5.105 · Reparto automático (0.84)

1. Hogar con Ana y Luis. Al día siguiente de unirse Luis, abre Hogar › Reparto: la tarjeta «Se ajusta solo cada día» dice cuántos cambios ha hecho hoy y por qué; las tareas de hoy no han cambiado.
2. Toca «Deshacer» en un cambio: la tarea vuelve a quien la tenía y al día siguiente no se mueve (queda elegida a mano hasta que se haga).
3. Al lado de cada persona se ven sus minutos y cuántas intensas tiene en la semana.
4. Abre una tarea rotativa: debajo de «Le toca a…» sale el motivo («Eres quien menos carga lleva…», «Ese día ya estás en esa habitación», «Por turno…»).
5. Con «La hago yo» o reasignando a mano, la ficha dice «Elegida a mano: la próxima vez se reparte sola».
6. En el perfil de Luis, marca hoy como día fuera de casa: al día siguiente, entre los dos, las tareas de ese día van antes a quien está en casa.

### 5.106 · Tipo de tarea (0.85)

1. Abre «Poner una lavadora»: bajo los datos sale «👕 Ropa». Tócalo: hoja «Tipo de tarea» con «Según el nombre (Ropa)» y los 8 tipos. Elige «Limpieza»: la ficha lo muestra al momento y en el otro móvil al sincronizar.
2. En Hoy › Ver y ordenar › Tipo, elige «Cocina»: solo quedan las de cocina y el botón de la vista queda marcado. Si no hay ninguna, sale «Nada de este tipo» con «Ver todo». Al salir y volver a Hoy, vuelve a «Todos».
3. En Buscar, sin escribir nada, toca «🧽 Limpieza»: lista todas las de limpieza por fecha. Escribe «baño»: solo las de limpieza que coinciden.

### 5.107 · Calendario que no aparecía (0.85.1)

1. Con el calendario ya activado en una versión anterior, instala la 0.85.1 y abre la app: en Google Calendar (u otra app) › Ajustes, aparece «Hogarín» y se ven tus tareas de los próximos 14 días.
2. Una tarea sin hora sale como «todo el día» en su día (no el día antes).
3. En Ajustes › Calendario sale «Al día (hh:mm): N tareas en el calendario».
4. Elige otro calendario: las tareas aparecen en el nuevo sin tocar nada más, y desaparecen del anterior.

### 5.108 · Revisión del reparto (0.86)

Con dos móviles (Ana creó el hogar, Luis se unió):

1. Luis se pone vacaciones de mañana a 5 días. Ana hace una tarea diaria: le vuelve a tocar a Ana (Luis no estará), aunque Luis vaya con menos carga.
2. Luis crea una rutina suya con «Hacer la cama» (que era de Ana): al sincronizar, pasa a Luis y su ficha dice «Está en su rutina». Al quitarla de la rutina, a la siguiente vez vuelve a rotar.
3. En el perfil de Luis: fuera de lunes a viernes de 9:00 a 18:00. Una tarea «por la tarde» de un martes tiende a ir a Ana; una «por la noche», a cualquiera.
4. Al día siguiente, el móvil de Ana hace el ajuste; el de Luis no (en Reparto dice «desde otro móvil»). Si Luis recibe tareas, en Hoy sale «Nueva para ti» con su día; «Entendido» la quita.
5. Si Ana no abre la app en dos días, el ajuste lo hace el móvil de Luis.

### 5.109 · Seguridad, sexta fase (0.87)

1. Con el calendario activado, Ajustes › Privacidad › «Borrar mis datos» (o «Borrar mis datos y salir»): en Google Calendar ya no está el calendario «Hogarín» ni sus eventos.
2. Con dos móviles: quien creó el hogar lo borra (Ajustes › Privacidad › «Borrar el hogar entero»). Al sincronizar el otro móvil, sale el aviso «Quien creó el hogar lo ha borrado del servidor…» y el hogar no vuelve a aparecer en el servidor.

### 5.110 · Avisos con la pantalla bloqueada y seguridad (0.88)

1. Ajustes › Avisos › «En la pantalla bloqueada» › «Sin nombres». Programa una tarea para dentro de un par de minutos y bloquea el móvil: sale «Tienes una tarea ahora · Toca para verla», sin botones. Una petición de otra persona sale como «Tienes una petición nueva».
2. Cambia a «No mostrar» y repite: con el móvil bloqueado no sale nada de Hogarín; al desbloquear, el aviso completo con sus botones.
3. Con un temporizador en marcha, cambia el nivel: la notificación fija se actualiza al momento.
4. Privacidad y tus datos › «En este móvil» › «Avisos con la pantalla bloqueada» lleva a Ajustes y enseña el nivel elegido.
5. Invita a alguien: el enlace es `…/hogarin/#t=…` y al abrirlo en el navegador la página enseña la invitación. Un enlace antiguo con `?t=` sigue funcionando.
6. Exporta tus datos dos veces: en la caché del móvil solo queda la última exportación.

### 5.111 · Ponerse al día, comprobar avisos y conexión (0.89)

1. Con 8 o más vencidas de otros días, Hoy enseña «Se han juntado N de otros días». «Ponerse al día» abre la lista con todas marcadas; desmarca una y pulsa «Empezar desde hoy»: las marcadas salen de vencidas y vuelven en su próxima vez; la desmarcada sigue. «Deshacer» las devuelve. En Estadísticas no aparecen como eliminadas.
2. «Ahora no» quita la tarjeta; en Hoy › Ver y ordenar sigue la fila «Ponerse al día».
3. Ajustes › Avisos › «Comprobar avisos»: con el permiso de notificaciones quitado sale ✕ y «Permitir». Con el ahorro de batería activo sale ✕ y «Arreglar», con los pasos de tu marca y botones que abren los ajustes; al volver se comprueba otra vez.
4. Apaga en Android el canal «Peticiones entre la casa»: sale «Canal … · Apagado» con «Abrir».
5. Con el permiso quitado, Hoy enseña «Puede que no te lleguen los avisos» una vez.
6. Con dos móviles: deja uno 3 días sin abrir Hogarín. En el otro, Hogar dice «Sin conectar desde el …» con «Avisarle» (abre compartir). Si le has pedido algo, Hoy lo avisa.
7. En el móvil que no se conectaba, Privacidad › Tu conexión › apaga «Enseñar cuándo me conecté»: en el otro desaparece el aviso, y en este tampoco se ve el de los demás.

### 5.112 · Más órdenes en Hoy (0.90)

1. Hoy › Ver y ordenar › Orden: elige «Tipo». Las tareas salen agrupadas por tipo (🍳 Cocina, 👕 Ropa…) y las que no tienen tipo, en «Sin tipo» al final; cada grupo se pliega.
2. Elige «Más largas primero»: la de más minutos arriba. Elige «Más intensas primero»: la que más cansa arriba; entre dos igual de intensas, la más larga.

### 5.132 · Guías de tareas (0.105)

1. Abre una tarea «Fregar el suelo» que te toque hoy: sale «¿Primera vez con esta tarea?». Toca «Ver guía»: se abre la guía con qué necesitas, 5 pasos y el aviso de la lejía. Al cerrar y volver, el aviso ya no sale.
2. Abre otra tarea con guía que te toque (por ejemplo, «Limpiar el baño»): sale el aviso. Toca «No volver a mostrar»: no vuelve a salir en ninguna tarea; «ⓘ ¿Cómo se hace?» sigue ahí.
3. En la guía, «Usar como pasos de esta tarea»: la ficha muestra los pasos para marcarlos. Repite: pregunta antes de cambiarlos.
4. «Buscar un vídeo en YouTube»: avisa y abre YouTube (app o navegador) con «cómo fregar el suelo».
5. Crea una tarea «Fregar suelo cocina»: tiene guía. Una tarea «Pagar el alquiler» no tiene el botón.
6. Con TalkBack: el botón se lee «¿Cómo se hace? Guía de…», y los pasos se leen en orden.
7. Casa › herramientas: «Cómo se hace» abre la lista por grupos. Busca «plancha»: queda solo la guía de planchar. Ábrela: no ofrece «Usar como pasos».
8. Ayuda › «Cómo se hace cada tarea» abre la misma lista.
9. Buscar «fregar»: aparecen las tareas y, arriba, las guías de fregar; al tocar una se abre la guía.

### 5.133 · Ajustes: índice y «Reportar un error» (0.105)

1. Ajustes: arriba hay chips (Avisos, Mi día, Aspecto…); cada uno lleva a su sección.
2. Ajustes › Ayuda: «Reportar un error» está a la vista, sin entrar en «Ayuda, tutorial y sugerencias».

### 5.131 · Disfraces renovados e icono con el color de la fiesta (0.105)

1. Ajustes › Disfraces en fiestas: elige Navidad y abre Hoy. El gorro es grande y va sobre el tejado, con copos alrededor; el brazo que saluda no lo tapa.
2. Mira la cabecera de Hoy (Hogarín pequeño): el gorro se distingue.
3. Prueba San Valentín, Holi, Día de la Tierra, Día de las Mujeres y Orgullo: cada objeto se reconoce de un vistazo (corazón grande, nube de colores, brote, lazo violeta, banderín arcoíris).
4. Botón redondo de Hogarín en Hoy: el objeto se ve entero, sin cortarse por arriba, y sin el ambiente.
5. Pon a dormir o a pensar a Hogarín con un disfraz: las zetas y las burbujas salen en su sitio, junto a la cabeza.
6. Widgets «Hoy» y «Racha» con disfraz: el objeto cabe entero.
7. Activa «Icono de la app en fiestas» y sal de la app: el icono lleva el fondo de color de la fiesta (azul noche en Navidad) y el objeto grande. Con iconos temáticos de Android, el icono monocromo es el de siempre.
8. El fondo del icono está lleno de adornos de la fiesta (copos, bolas y estrellas en Navidad) por todos los lados; ninguno toca el logo ni el gorro.
9. El gorro de Navidad se apoya en el pico del tejado: ribete blanco recto, cono rojo y pompón. Con el brote del Día de la Tierra, el tallo sale de dentro de la chimenea.
10. Haz que Hogarín celebre, se preocupe y duerma: el objeto salta, se ladea y se cae de lado; dormida no hay ambiente.
11. Día de las Mujeres: el lazo violeta se reconoce. El widget de Hoy pone «8M · Día Internacional de las Mujeres», sin «Feliz».
12. Widget de Hoy en 4×2 con Navidad: arriba «¡Felices fiestas!» y una guirnalda; en tema oscuro todos los adornos se ven. En 4×1 no sale la franja.
13. Carnaval: los ojos se ven dentro del antifaz dorado, en Hogarín y en el icono. Halloween: el sombrero de bruja se distingue sobre el naranja del icono.
14. 8M, Día de la Tierra y Orgullo: el icono tiene solo el color de la fecha, sin adornos, y el lazo o el banderín se ven. En el widget, en lugar de la guirnalda, una línea de color.
15. Con un lanzador de iconos redondos, ningún objeto se sale del círculo (el banderín arcoíris, los farolillos, la nube de Holi, los brotes de Nowruz).
16. Ajustes › Disfraces en fiestas: «Días internacionales de la ONU» está apagado. Enciéndelo: aparecen los 13 días, todos marcados. Quita uno y comprueba que se queda quitado al volver.
17. Pon la fecha del móvil en el 22 de marzo: Hogarín lleva la gota de agua, sin ambiente; el widget dice «Día Mundial del Agua» (sin «¡Feliz!») con una línea azul; el icono (si se disfraza) es azul y sin adornos.
18. Con Halloween elegido, pon el 29 de octubre: manda Halloween (sombrero), no el día de los Cuidados. Con el Orgullo elegido, el 5 de junio lleva la hoja y el 6 vuelve el banderín.
19. Apaga el interruptor: ningún día internacional se muestra, y las demás fiestas elegidas siguen igual.

### 5.130 · Chat en su pantalla y tarjetas enteras (0.104.4)

1. Hoy › bocadillo de la cabecera: abre la pantalla «Chat», con esa cabecera y la flecha para volver.
2. La campana abre «Peticiones y avisos» sin pestañas: ahí ya no está el chat.
3. Ficha de una tarea compartida: ya no salen sus mensajes ni «Hablar de esta tarea en el hogar».
4. Envía «Prueba» con una tarea: el mensaje ocupa casi todo el ancho y la tarjeta enseña el nombre y la habitación enteros.
5. Toca el aviso de un mensaje nuevo: abre la pantalla «Chat».
6. Ajustes › Mensajes del hogar › «Ver el chat en este móvil» apagado: el bocadillo vuelve a abrir el grupo.

### 5.129 · Las hojas suben por encima del teclado (0.104.3)

1. Chat del hogar › «+ Tarea» › escribe en «Buscar una tarea»: la hoja sube por encima del teclado y los resultados se ven (si son muchos, la lista se hace más corta y se desplaza).
2. Toca un resultado con el teclado abierto: se elige al primer toque.
3. Repite con otras hojas con texto: coste de una compra, nota de una tarea, enlace del grupo del hogar, minutos, gasto. El campo y sus botones quedan a la vista.
4. Cierra el teclado con «atrás»: la hoja vuelve abajo, por encima de los botones de Android, sin hueco.

### 5.128 · El teclado no tapa el chat (0.104.2)

1. Abre el chat del hogar y toca el cuadro de escribir: al subir el teclado, «+ Tarea», el cuadro y «Enviar» suben con él y se ven justo encima.
2. Elige una tarea con «+ Tarea» y vuelve a tocar el cuadro: la tarjeta de la tarea también queda a la vista.
3. Cierra el teclado con «atrás»: el cuadro vuelve abajo, por encima de los botones de Android.
4. Cambia al panel de emojis del teclado (más alto o más bajo): el cuadro se ajusta.

### 5.127 · Menús sin «Cancelar» y acceso al chat desde Hoy (0.104.1)

1. Casa › «⋯»: «Más de la casa» enseña «Importar tareas…» arriba y «Eliminadas hace poco…» debajo, sin «Cancelar». Se cierra tocando fuera, con «atrás» o deslizando hacia abajo.
2. Ficha de un aparato › Quitar: sigue saliendo «Cancelar» junto a «Dejar las tareas» y «Quitar también las tareas».
3. Cualquier «¿Seguro?» (eliminar una tarea, sacar a alguien del hogar): sigue con «Cancelar».
4. Con los mensajes del hogar encendidos: el bocadillo de la cabecera de Hoy sale relleno y abre directamente la pestaña «Mensajes». Con un mensaje sin leer lleva un «1»; la campana ya no lo cuenta. Mantenerlo pulsado abre «Conectar el grupo del hogar» (o cambiarlo). Con los mensajes apagados, el bocadillo abre el grupo como antes.
5. Dentro del hilo, con la barra de botones de Android: «+ Tarea», el cuadro de escribir y «Enviar» quedan por encima de los botones. Toca el cuadro: el teclado no los tapa y se puede escribir y enviar.

### 5.126 · Mensajes del hogar (0.104)

Hace falta aplicar `20270401000000_mensajes.sql` en el servidor (la app avisa si falta) y dos móviles del mismo hogar.

1. Ajustes del móvil que administra: «Mensajes del hogar» apagado. En el otro móvil dice «Lo enciende quien administra el hogar» y no hay interruptor. La campana de Peticiones no tiene pestañas.
2. Enciéndelo: sale «Se borran solos a los» con 90 días marcado. En los dos móviles, Peticiones y avisos enseña «Peticiones | Mensajes».
3. Escribe «¿Quién baja la basura?» y envía: sale a la derecha. En el otro móvil llega en segundos; la campana de Hoy suma 1 y la pestaña dice «Mensajes · 1». Al abrirla, el número se va.
4. «+ Tarea», busca una tarea y envía con texto: el mensaje lleva su tarjeta; al tocarla abre la ficha. En esa ficha salen «1 mensaje sobre esta tarea» y «Hablar de esta tarea en el hogar», que abre el hilo con la tarea ya puesta.
5. Escribe más de 400 caracteres: sale «Quedan N caracteres» y no deja pasar de 500.
6. Mantén pulsado tu mensaje › «Borrar para todo el hogar»: queda «Mensaje borrado» en los dos móviles. Desde quien administra, mantén pulsado uno ajeno › «Ocultar»: «Mensaje oculto por quien administra». Quien no administra no puede borrar mensajes ajenos.
7. Con la app cerrada en el segundo móvil, envía dos mensajes: llega un único aviso «2 mensajes nuevos del hogar». Pon en Tu rutina unas horas de sueño que incluyan ahora: el aviso no llega hasta la hora de despertar.
8. Ajustes › «Avisarme de los mensajes» › «Solo lo mío»: un mensaje sin tu nombre no avisa; uno que te nombra («Sam, ¿puedes?») sí. «No»: no avisa. Oculta la pestaña: desaparece de Peticiones y la campana no los cuenta.
9. Con el grupo de WhatsApp conectado, el hilo enseña «Abrir el grupo de WhatsApp» y «Enviar al grupo…» sigue en las tareas.
10. Quien administra cambia a «30 días» y luego apaga: la pestaña desaparece en los dos móviles y no se puede escribir.

### 5.125 · Herramientas de Casa y Hogarín menos a menudo (0.103)

1. Casa: bajo «Toda la casa» sale «HERRAMIENTAS DE LA CASA» con Visitas, A fondo, Mantenimiento, Gastos y Bajar el ritmo, cada una con icono y nombre. La fila se desliza a los lados y las habitaciones solo bajan una línea. En la cabecera ya no está el ✨: quedan la lupa, «⋯» y «Seleccionar».
2. Cada botón abre su pantalla. Con TalkBack dice el nombre, el aviso si lo hay y para qué sirve.
3. Marca una compra sin poner el coste: «Gastos» lleva «1 sin coste», con borde verde, y pasa el primero. Apunta el coste: el aviso se va y vuelve a su sitio.
4. Pon a un aparato una garantía que acabe dentro de 2 semanas: «Mantenimiento» lleva «1 garantía». En marzo u octubre, «A fondo» lleva «primavera» u «otoño»; con un plan en curso, «3 de 9».
5. «⋯» abre «Más de la casa» con «Importar tareas · desde otra app o una lista» y «Eliminadas hace poco · recupera lo borrado».
6. Con «Seleccionar» activo la fila no sale.
7. Hogarín en Hoy: el saludo no sale todos los días (uno de cada tres). Ciérralo con ✕: no vuelve en tres días. Pregúntale «¿dónde está mantenimiento?»: responde con la fila de herramientas.
8. Hogar › Ayuda › «Ver el tutorial»: en Casa habla de «Lo urgente» y de «Visitas» en «Herramientas de la casa».

9. Hoy: en la cabecera, trofeo, lupa y campana; el carrito ya no está. Una tarea de compra sigue con su carrito, que abre Bring!.
10. Cambia la vista de Hoy a «Compacta» y luego a «Mínima»: cada tarea tiene «⋯» y abre las mismas opciones que en «Cómoda»; mantener pulsada la fila también.
11. Hogar: bajo las personas, «Ayuda · Preguntas, tutorial y sugerencias». Abajo de Ayuda, «Más ayuda»: tutorial, «Primeros pasos», consejos, «Reportar un error» y «Enviar una sugerencia». En Ajustes solo queda «Ayuda, tutorial y sugerencias».
12. Mantén pulsados el trofeo, la lupa, la campana, el ⋯ de Casa, el engranaje de Hogar y la impresora del Calendario: cada uno enseña su nombre abajo; al soltar no se abre nada.

### 5.124 · Varias personas pagan y cuentas conjuntas (0.102)

1. Con dos móviles en 0.101 y el servidor ya en 0.102: la app pide actualizar. Instala la 0.102 en los dos.
2. Marca «Hacer la compra», escribe 40 y en «¿Quién pagó?» marca a dos personas: debajo sale lo de cada persona (20,00 € cada parte). Guarda. En Gastos: «pagaron … a partes iguales»; en el saldo, cada persona ha pagado 20,00 €.
3. Abre esa compra en Gastos › «Ajustar importes»: pon 25 y 10. Dice «Suma 35,00 € de 40,00 €» y no deja guardar; con 25 y 15, «Cuadra». Guarda: «pagaron Ana (25,00 €) y Sam (15,00 €)».
4. Con dos personas marcadas, «+ Cuenta conjunta»: propone «Cuenta de … y …». «Crear cuenta»: el chip de la cuenta sale el primero y queda elegido.
5. Gastos › «Cuentas conjuntas · Ver»: la cuenta con sus titulares y «A partes iguales». Cámbiala a «Por porcentaje» 60/40 (con 60/30 avisa y no guarda). Una compra de 40 € con la cuenta: 24,00 € y 16,00 €. Las compras de antes no cambian.
6. Desde el móvil de una persona que no administra el hogar ni es titular: la cuenta se ve pero no se puede cambiar, y «+ Cuenta conjunta» con otras dos personas dice que la crean sus titulares o quien administra el hogar.
7. Marca la siguiente compra: propone lo último elegido en ese móvil (la cuenta).
8. Saca del hogar a una de las dos personas titulares: la cuenta pasa a «Archivadas» y deja de salir en «¿Quién pagó?»; sus gastos siguen igual.

### 5.123 · Quién vive en casa, quién puede hacerla, fiestas y priorizar (0.101)

1. Bienvenida: el paso 1 pide «¿Cuántas personas vivís?» (2 de entrada, de 1 a 8) y «¿Cómo vivís?» sin nada marcado. Toca «Solo yo»: el contador pasa a 1. Marca «Otra mascota»: el plan suma «Poner comida y agua».
2. Textos neutros: en Hoy el filtro dice «Todo el hogar»; al marcar una tarea entre dos, «En común»; el temporizador ofrece «La hacemos a la vez».
3. Editar una tarea que rota › «Quién puede hacerla»: todas marcadas. Desmarca a todas menos una: dice «Solo X: la tarea es suya» y no deja desmarcar la última. Guarda: la ficha dice «Solo la puede hacer X» y la tarea es suya.
4. Pon una ausencia a esa persona para hoy: la tarea queda sin asignar y la ficha dice «Nadie de quien puede hacerla está en casa».
5. Ajustes › «Disfraces en fiestas ›»: «Festivos de España» (o tu país) marcado y ninguna fiesta elegida. Marca «Orgullo»: en junio Hogarín lleva el banderín en la app y en los widgets.
6. Elige «Calendario de festivos del móvil»: pide permiso de calendario. Sin calendario de festivos, avisa y usa los del país.
7. Enciende «Disfrazar también el icono» un día con disfraz y sal de la app: al rato el icono lleva el mismo objeto. Apágalo y sal: vuelve el de siempre. Los accesos del icono (mantener pulsado) siguen saliendo.
8. Editar una tarea: no hay «Más opciones». En Frecuencia salen «Días concretos» y «Después de otra tarea»; debajo, «Temporada · Todo el año ›», que al tocarla enseña los meses. Más abajo, «Esfuerzo» (Baja, Media, Alta y la duración estimada) y «+ Añadir pasos». Una tarea con pasos o temporada los enseña abiertos.
9. Hoy › ⋯ de una tarea › «Priorizar» (es lo primero): sale ★ delante del nombre y la fila con fondo suave; con TalkBack dice «priorizada». En el otro móvil, al sincronizar, también. Ver y ordenar › «Solo las priorizadas»: solo quedan esas, y el punto de «Ver» se enciende. Orden «Prioridad»: «Priorizadas» arriba y «El resto» debajo. Márcala hecha: pierde la ★; si la deshaces, la recupera.
10. Calendario › Semana: bajo la tira de días, la tarjeta del día (cada persona, En común, Tareas hechas, Queda hoy) con «Apuntar ausencia o vacaciones», que abre Ausencias con ese día. En un día pasado no sale el botón. Al final, «Totales de la semana» con las mismas líneas que los del mes. Con el filtro en una persona, los números cambian.

### 5.122 · Reportar un error (0.100)

1. Abre la ficha de una tarea, vuelve a Hoy y toca Hogarín › «Reportar un error»: «¿Dónde?» viene marcado en «Hoy» y el dispositivo dice «Android … · tu modelo». «Enviar» está apagado hasta escribir qué falla.
2. Escribe «Prueba de reporte», elige «No hizo nada» y envía: «¡Gracias por avisar!». En el correo de sugerencias llega «Hogarín · Algo no funciona: Prueba de reporte» con Dónde, Qué estaba haciendo, Qué esperaba, Qué ha hecho la app y Dispositivo.
3. Sin conexión: dice que se enviará solo y llega al volver la conexión.
4. Pregúntale a Hogarín › «no funciona»: sale «¿Algo no funciona?» con el botón «Reportar un error». En Ajustes › Ayuda también está.

### 5.121 · Lo que no se ve, modo calma y cómo repartimos (0.99)

1. Hoy › Añadir › «Ya lo hice»: escribe «Pedir cita del pediatra»; el tipo se marca solo en «Gestiones y papeles». Elige 15 min y «Apuntar»: sale «Apuntado… · Deshacer». No aparece ninguna tarea nueva.
2. Progreso › Resumen semanal: «Lo que no se ve · 15 min · Pedir cita del pediatra». «Ver todo» abre la lista de 30 días; «Quitar» la borra con «Deshacer».
3. Con dos personas: Reparto de la semana › «Cómo repartimos · A partes iguales». Elige «Acordado», sube a la otra persona a 60 % y «Guardar y recalcular el reparto». Las filas ponen «objetivo 40 %» y «objetivo 60 %»; la otra persona recibe más minutos.
4. En el otro móvil, al sincronizar, Hoy enseña «⚖️ Ana ha cambiado cómo repartís · Ahora: 40 / 60». «Vale» lo quita; en tu móvil no sale.
5. Ajustes › Apariencia › «Modo calma»: en Hoy, «Vencidas» pasa a «De otros días» sin número, ni «Aplazadas» lleva número. Una tarea vencida hace 4 días dice «Toca desde el jueves» en ámbar, sin «!». El widget Hoy dice «toca desde hace 4 días» sin rojo. Al quitarlo vuelve todo como antes.
6. Exportar mis datos: la hoja «Lo que no se ve» lleva lo apuntado.

### 5.120 · Frecuencia real y mantenimiento (0.98)

1. Con una tarea semanal hecha 4 veces o más cada unos 14 días: Hoy enseña «1 tarea se hace con otro ritmo». «Ahora no» la quita hasta el lunes.
2. «Revisar»: sale «Lo hacéis cada 2 semanas · Semanal → cada 2 semanas». Con dos personas, «Cambiar y recalcular el reparto» enseña los minutos de cada una antes → después; «Deshacer» lo deja como estaba.
3. La ficha de esa tarea tiene la fila «Frecuencia real · Cada 2 semanas» (0.99.1); al tocarla lo explica y ofrece «Cambiar frecuencia». Reparto de la semana y Sugerencias tienen «1 tarea con otro ritmo · Revisar».
4. Casa › Mantenimiento (en «⋯» hasta la 0.102) › «+ Añadir aparato» › Lavavajillas: sale en Cocina con sus 2 tareas (tipo Mantenimiento). Pon marca y garantía hasta dentro de 3 semanas: Hoy avisa «La garantía de «Lavavajillas» acaba pronto»; «Vale» lo quita.
5. En otro móvil del hogar, el aparato y su ficha aparecen al sincronizar. «Quitar aparato › Dejar las tareas»: el aparato se va y las tareas siguen.

### 5.119 · Limpieza a fondo y días llenos (0.97)

1. Casa › A fondo (en «⋯» hasta la 0.102): elige Cocina y Baño, 4 semanas. El plan sale por semanas con fechas. «Empezar el plan»: las tareas salen en Hoy el día que tocan, con tipo Limpieza.
2. Hoy: tarjeta «🧽 Limpieza a fondo · 0 de N · semana 1 de 4» con lo de esta semana. Al tocarla, el avance y «Dejar el plan».
3. Con la fecha del móvil en marzo u octubre y sin plan: «¿Limpieza a fondo de primavera?». «Ahora no» la quita hasta octubre.
4. Haz todas las tareas del plan: la tarjeta desaparece y salta el logro «Una limpieza a fondo» (Progreso › Logros).
5. Ajustes › Calendario del móvil › «Tener en cuenta mis citas»: pide el permiso. Con 4 citas un día, Planificar marca ese día «· lleno» y lo avisa; «Pasar lo que sobra» no mueve nada a ese día.

### 5.118 · Hogar con las personas y ausencias por horas (0.96)

1. Hogar: solo Personas y «Reparto de la semana». Toca tu fila: «Lo tuyo» con Mi rutina, Ausencias y Sugerencias.
2. Hoy › trofeo: Progreso con los resúmenes, Estadísticas y los logros. Al acabar el día, «Ver los logros» abre Progreso.
3. (Hasta la 0.102; desde la 0.103, ver 5.125.) Casa › ⋯: Gastos del hogar, Importar tareas, Bajar el ritmo y Eliminadas hace poco abren su pantalla.
4. Ausencias: quita «Todo el día», elige un día suelto de 9:00 a 14:00 para otra persona. Una tarea suya «por la mañana» pasa a ti; una «por la tarde» sigue siendo suya. El Calendario pone «Unas horas fuera».
5. Con una ausencia tuya hoy de 9:00 a 14:00, un aviso a las 10:00 llega a las 14:00. Con tope diario, Hoy dice «(hoy menos: estarás fuera unas horas)».
6. «Del… al…» sin «Todo el día»: la lista dice «(desde las 16:00) – … (vuelve a las 20:00)». Una hora de vuelta anterior a la de salida en el mismo día no deja añadir.

### 5.117 · Importar, bajar el ritmo, imprimir y silenciar (0.95)

1. Hogar › Importar tareas: pega «Baño: limpiar el váter cada semana», «Terraza: regar cada 3 días» y «Limpiar la nevera». «Ver qué entiende» muestra tres tareas; Terraza sale como «(nueva)» y la nevera, «sin «cada…»: la habitual» (cada 30 días). Una que ya existe sale «no se creará». «Crear N tareas»: aparecen en Casa; «Deshacer» las quita, también la Terraza.
2. Ajustes › Exportar en CSV y, en otro hogar de prueba, Importar tareas › Elegir un archivo CSV con ese archivo: salen las tareas con su habitación, cada cuánto, minutos y nota.
3. Hogar › Bajar el ritmo: «Un 25 % menos» en Toda la casa lista «cada 7 → 9 días»…; las diarias no salen. «Cambiar N tareas» y «Deshacer» vuelve atrás. Prueba en una sola habitación.
4. Calendario › icono de imprimir: se abre la ventana de imprimir de Android con la semana en A4 apaisado, una fila por persona y casillas; «Guardar como PDF» funciona.
5. En la ficha de una tarea, «Avisos de esta tarea» → «Apagados en este móvil»: a su hora no avisa en este móvil, pero sí en el de otra persona; sigue en Hoy.

### 5.116 · Temporada, pausa, tope diario y accesos (0.94)

1. Editar tarea › «Temporada · Todo el año ›» (bajo Frecuencia): elige abr–sep (fuera de ese tiempo). Sale «Solo toca de abril a septiembre…»; guarda. La tarea desaparece de Hoy; en Casa dice «Fuera de temporada · vuelve en abril» y el calendario la pone el 1 de abril. En el otro móvil del hogar, también.
2. En la ficha, «Pausar»: desaparece de Hoy y Casa dice «En pausa». «Reactivar»: vuelve a Hoy para hoy, sin salir como vencida.
3. Hogar › Juntos › Tope diario (hasta la 0.106, Ajustes › Mi día): 30 min, con más de 30 min para hoy. Hoy avisa «Hoy te tocan ~N min, más que tu tope de 30». «Así está bien» lo quita hasta mañana. «Pasar lo que sobra» lista qué se mueve y a qué día; «Mover N tareas» las aplaza; lo vencido y lo diario no se mueve.
4. Mantén pulsado el icono: sale «Temporizador». Sin uno en marcha, deja elegir una tarea de hoy y empieza a contar.
5. Ajustes › Avisos › Peticiones: apágalo; desde otro móvil pide algo: no llega aviso (sí sale en Peticiones).

### 5.115 · Duración estimada a mano (0.93)

1. Abre una tarea: sale la fila «Duración · ~N min». Tócala, sube a 25 y «Guardar»: la fila y «Hecha, con tiempo…» dicen ~25 min y el pie, «puesta a mano». En el otro móvil del hogar, también.
2. Cambia el nombre o la intensidad en Editar tarea: la duración sigue en 25. En Editar › Esfuerzo, «Duración estimada» se cambia con −5 −1 +1 +5.
3. Cronometra la tarea (o márcala con tiempo): la duración vuelve a la mediana de lo medido y desaparece «puesta a mano».
4. Pon una a mano y pulsa «Que se calcule sola»: vuelve a la calculada.
5. En una tarea de toda la casa, pon 60: la ficha dice ~60 min y cada habitación cuenta su parte.

### 5.114 · Mi orden, recuperar, varias y gracias (0.92)

1. Hoy › Ver y ordenar › «Mi orden»: se abre «Mi orden»; arrastra una tarea por el asa ≡ y pulsa «Listo». Hoy sale en ese orden y aparece «Cambiar mi orden». Con TalkBack, en una fila: acciones «Mover arriba» y «Mover abajo», y anuncia la posición.
2. Elimina una tarea: sale «Eliminada «…» · Deshacer»; pulsa Deshacer y vuelve. Elimina una habitación con tareas y recupérala en Hogar › Eliminadas hace poco: vuelve con sus tareas. En el otro móvil del hogar también.
3. En Casa, mantén pulsada una tarea: salen casillas y la barra «N elegidas · Cambiar…». Cambia cada cuánto a tres tareas (una puntual): dice cuántas cambiaron y cuántas no. Prueba también «Elegir varias» dentro de una habitación.
4. Con dos móviles: Luis marca «Fregar»; en el de Ana, en «Hechas hoy», sale «Gracias»; púlsalo (pasa a «💚 Gracias», se puede deshacer). A Luis le llega «💚 Ana te da las gracias». En lo hecho por una misma no sale. Apaga «Gracias» en Ajustes › Avisos y no llega. El resumen semanal de Luis dice «1 gracias esta semana, por «Fregar»».

### 5.113 · Tablets y licencias (0.91)

1. Ajustes › Versión › «Licencias de código abierto»: sale «N bibliotecas. Gracias a quienes las hacen.»; busca «react» y «apache»; abre una y el texto se puede seleccionar.
2. En una tablet o un plegable abierto en vertical (600–839 dp): Ajustes, Hogar y Rutinas ocupan una columna centrada, sin estirarse de lado a lado.
3. En una tablet en horizontal (840 dp o más): en Hoy, toca una tarea; su ficha sale a la derecha y la fila queda marcada. «Editar» abre el formulario; «Hecha» la marca sin salir de Hoy.
4. En Casa, toca una habitación: sale a la derecha; dentro, toca una tarea y «Habitación» vuelve atrás. En Calendario, el día elegido sale a la derecha (semana y mes).
5. Gira la tablet a vertical: vuelve a una sola columna sin perder lo que estabas haciendo. En el móvil nada cambia.

### 5.134 · Ideas para tu casa (0.105)

1. Casa › herramientas: «Ideas para tu casa» lleva el aviso «N nuevas». Ábrela: el aviso desaparece.
2. «Añadir» en «Limpiar el microondas»: sale «Deshacer»; la tarea está en Cocina y la idea ya no sale.
3. «Deshacer»: la tarea desaparece y la idea vuelve.
4. «No me interesa» en otra idea: pasa a Descartadas; «Recuperar» la devuelve.
5. «Ajustar» abre el formulario con el nombre y la frecuencia puestos.
6. Añade un lavavajillas en Mantenimiento: aparece «Vaciar el lavavajillas» como nueva.

### 5.135 · Alta del hogar en 5 pasos (0.105)

1. Instala limpia: la bienvenida tiene 5 puntos de progreso.
2. Paso 2: con 3 personas salen «Persona 2» y «Persona 3». Escribe «Sam» y deja la otra vacía.
3. Paso 4: marca Lavavajillas y Aire; el plan suma sus tareas de mantenimiento.
4. Paso 5: abre Cocina y apaga «Limpiar la nevera»; el contador baja a «4 de 5».
5. «Crear mi hogar»: en Hogar › Personas está Sam como persona sin móvil; en Casa › Mantenimiento, el lavavajillas en Cocina y el aire en el Salón; «Limpiar la nevera» no existe.
6. «Crear ya con lo sugerido» desde el paso 2 sigue funcionando.

### 5.136 · Datos de uso explicados en el alta (0.105, lienzo de UX 48.1)

1. Instala limpia: en el primer paso, bajo «Tu nombre», sale la nota del candado sobre los datos.
2. Escribe el nombre del hogar y toca «Privacidad y tus datos»: se abre la pantalla con «Qué se guarda y dónde» y el interruptor de datos de uso, sin «Tus derechos» (aún no hay hogar).
3. Atrás: vuelves al primer paso con lo escrito.
4. Crea el hogar sin responder a los datos de uso: en Hoy, «Primeros pasos» sigue preguntando «¿Ayudas a mejorar Hogarín?».
5. Con TalkBack: la nota se lee entera y el enlace se anuncia como enlace.

### 5.137 · Frecuencia y cadenas en el reparto (0.105, RF1–RF3)

1. Con dos personas, una hace una tarea de cada 60 días de 2 h (p. ej. limpieza a fondo). Pasados 15 días, en Casa › Reparto su carga sigue siendo algo mayor que la de la otra (antes volvía a cero).
2. Encadena «Tender» 1 día después de «Lavadora». Quien completa «Lavadora»: con cargas parecidas, «Tender» le toca a esa persona; «¿Por qué a mí?» dice «Haces la tarea encadenada con esta».
3. Con mucha diferencia de carga, «Tender» va a quien menos lleva aunque no pusiera la lavadora.
4. Casa › Reparto de la semana: «Lavadora» y «Tender» de días seguidos salen con la misma persona cuando van parejos.
5. «Recalcular reparto» no separa una cadena de días distintos si van parejos.

### 5.138 · Orden lógico de las tareas (0.105, lienzo de UX 49.1)

1. En una habitación con «Recoger», «Quitar el polvo», «Aspirar» y «Fregar el suelo» para hoy: en Hoy salen en ese orden y «Fregar el suelo» dice «Después de «Aspirar…»».
2. Marca «Fregar el suelo» antes de aspirar: se marca sin preguntar nada.
3. Cambia el tamaño de las filas: en Compacta la línea va al principio de los datos (dos líneas, como siempre); en Mínima no sale texto y la fila sigue en una línea; en Cómoda, una píldora como la de las encadenadas.
4. Con «Mi orden», el orden que pusiste no cambia; la línea «Después de…» sigue.
5. Ficha de «Fregar el suelo» › Orden: «Después de «Aspirar…»» con «Lógico»; tócalo: pasa a «Quitado» y en Hoy desaparece la línea. Vuelve a tocarlo.
6. «Hacer después de…» › elige «Regar las plantas»: sale como «Propio»; en otro móvil del hogar aparece tras sincronizar. Tócalo › Quitar.
7. Con dos personas parejas en carga: aspirar y fregar del mismo día van a la misma persona; «¿Por qué a mí?» lo explica.
8. TalkBack en Mínima: la fila lee «Después de «…»».

### 5.139 · Guirnalda en todos los widgets y vista previa de fiesta (0.105.1, lienzo de UX 44.5)

1. En un día de fiesta (por ejemplo, Nochevieja), con «Disfraces en fiestas» encendido: «Racha» (2×1) y «Tiempo de hoy» (3×1) llevan la guirnalda arriba, a lo ancho; la cifra se lee entera y nada se corta. En claro, oscuro y negro.
2. Encoge «Racha», «Tiempo» y «Hoy» al mínimo: la guirnalda sigue, más fina, y Hogarín sale más pequeña; la cifra, la frase y «Hecha» se leen enteras.
3. Android 15+: abre la app, sal y mantén pulsado el escritorio › Widgets › Hogarín: las tres vistas previas van de fiesta (Hogarín disfrazado, guirnalda y, en Hoy, el saludo).
4. Día siguiente sin fiesta (o apaga «Disfraces en fiestas»): abre la app y vuelve al selector: vuelven las vistas previas de siempre.
5. Android 14 o anterior: el selector enseña las de siempre y la app no da ningún error.

### 5.140 · Widgets rehechos: Racha centrada, Hogarín más grande y tamaño mínimo (0.105.3, lienzo de UX 50.1–50.3)

1. «Racha» en 2×1: la llama y la cifra centradas en una línea, la frase debajo en una línea entera (sin «…») y Hogarín asomando abajo en el centro. En 3×1 la frase va completa; en 2×2 Hogarín sale grande.
2. «Tiempo de hoy» en 3×1: la cifra a la izquierda y Hogarín asomando abajo a la derecha, con el brazo dentro del cuadro. Ponlo más alto que ancho: todo centrado y Hogarín debajo.
3. «Hoy» en 4×2: Hogarín de 40 dp junto a «Hoy»; si sobra sitio bajo la tarea destacada, salen más tareas en filas de una línea y la última dice «+N más».
4. En fiestas: la guirnalda va de borde a borde en los tres widgets y no se sale por las esquinas; en «Hoy», el saludo va en su línea debajo.
5. Intenta encoger cada widget al mínimo: de ancho, Racha no baja de 120 dp, Tiempo de 180 dp y Hoy de 300 dp (4 columnas en la mayoría de móviles); en el mínimo nada se corta.
6. (0.105.4) Amplía cada widget a dos filas y vuelve a reducirlo: los tres vuelven a una fila. En una fila, la cifra, la frase y «Hecha» se leen enteras.

### 5.141 · Herramientas repartidas (0.106, lienzo de UX 51.2, MV1–MV6)

1. Actualiza desde la 0.105.4: en Casa sale una vez «Hemos ordenado las herramientas» con dónde está cada una; ciérralo con ✕ y no vuelve. En una instalación nueva no sale.
2. Casa: bajo «Toda la casa», «Para la casa» con A fondo, Mantenimiento e Ideas para tu casa en filas; sin aviso, cada una dice para qué sirve; con aviso (temporada, garantía, ideas nuevas), la píldora y pasa arriba. No hay nada que deslizar a los lados.
3. Calendario: toca un día de hoy en adelante; «¿Viene alguien?» abre Visitas con ese día elegido (si es dentro de los próximos 7). En un día pasado no sale.
4. Hogar: «Juntos» con «Reparto de la semana» (si hay más de una persona) y «Bajar el ritmo»; «Dinero» con «Gastos», «N sin coste» si falta algún coste y el saldo del mes («Sam te debe…», «Debes… a…» o «Cuentas al día»), que coincide con el de la pantalla de Gastos.
5. La ficha de una tarea con guía sigue teniendo «¿Cómo se hace?», y Ayuda › «Cómo se hace cada tarea» abre todas las guías.
6. TalkBack: cada fila lee el nombre, el aviso o el valor y para qué sirve.
7. (0.106.1) Hogar › Juntos: «Tope diario» debajo de «Reparto de la semana», con el valor («Sin tope» o «N min»); al tocarlo se elige y Hoy avisa con el tope nuevo. Ajustes ya no tiene «Mi día».

### 5.142 · Logros, confeti y juego sin presión (0.107, lienzo de UX 52.1)

1. Logros del hogar: la racha con los 7 días de la semana, la vitrina (4 copas con su número), «Lo siguiente», los tres anillos (Hoy bronce, Semana plata, Mes oro) y las medallas de platino con estrellas. Nada se corta con la letra grande.
2. Toca una copa de la vitrina: dice qué la da y cuándo fue la última. Consigue un reto de hoy: el bronce sube en 1.
3. Toca un anillo: hoja con sus tres retos y lo que falta. Toca «ⓘ Cómo funciona»: racha, retos, logros y los cuatro metales.
4. Toca una medalla: hoja con sus niveles; los conseguidos con fecha.
5. Deja una tarea vencida un día de la semana con racha: el día sale en amarillo y la racha sigue. Un segundo día con vencidas esa semana sí la rompe.
6. «Un reto para todo el hogar»: elige «Toda la casa en una semana» y haz algo en cada habitación (desde dos móviles): trofeo de oro y confeti dorado. En el otro móvil se ve el mismo reto. «Dejar el reto» lo quita en los dos.
7. El armario de Hogarín: los bloqueados dicen con qué logro se abren; elige uno desbloqueado y Hogarín lo lleva en Hoy y en los tres widgets. Con un disfraz de fiesta, manda el disfraz.
8. Confeti: al recibir unas gracias con la app abierta, corazones; con un logro (modo de prueba, «+»), estrellas de platino. Ajustes › Aspecto › Confeti: Nada no saca nada, Mucho saca más. Quien lo tenía apagado ve «Nada» marcado.
9. Vuestra historia: los hitos del hogar con su fecha, el último arriba y «Creasteis el hogar» al final.
10. TalkBack: la racha dice los días de la semana; cada copa, anillo y medalla dice su número y su metal.

### 5.143 · Primer día más ligero y una tarjeta a la vez (0.108, lienzo de UX 54, RV1–RV4)

1. Instalación nueva, alta con lo que sale por defecto: el plan dice «~75 min al día» y Hoy, el primer día, pide parecido (no más de 4 horas). Las diarias están hoy; las semanales salen repartidas en los próximos días (Calendario) y las mensuales en las próximas 4 semanas.
2. Casa el primer día: no todas las habitaciones salen en naranja con «N para hoy».
3. Hoy el primer día, con los avisos sin permiso: solo sale la tarjeta de los avisos encima de la lista y la primera tarea se ve sin bajar. Al tocar «Ahora no», sale «Primeros pasos».
4. «Primeros pasos»: la última fila es «Ayuda a mejorar Hogarín»; al tocarla, una hoja con «Sí, vale» y «No, gracias». Al elegir, la fila desaparece y Ajustes › Privacidad lo refleja.
5. El consejo «Más rápido, deslizando» sale solo después de marcar la primera tarea.
6. Hogar › Personas: cada persona dice «N min en 14 días» (o «1 h 20 min en 14 días»), que sube al marcar una tarea.
7. Paso 4 del alta, Mantenimiento y la ficha de un aparato: iconos de línea, no emojis; las mascotas del paso 2, también.
8. TalkBack: la fila de datos de uso dice «Ayuda a mejorar Hogarín. Datos de uso anónimos, tú decides».

### 5.144 · Habitación propia en el alta y aviso de otro aparato (0.109, lienzo de UX 55, PA1 A y PA2 B)

1. Instalación nueva, paso 3: «+ Otra habitación» abre un campo; escribe «Estudio» y toca ✓. Sale en la lista con «−» para quitarla y «Tu plan» sube 2 tareas.
2. Escribe el nombre de una habitación que ya está (p. ej. «cocina»): ✓ queda apagado. Con 6 propias, «+ Otra habitación» ya no sale.
3. Paso 4: debajo de los aparatos, «¿Falta alguno (robot aspirador, piscina…)? Añádelo después en Casa › Mantenimiento › «Otro aparato»».
4. Paso 5: «Estudio 2 de 2» con «Quitar el polvo» y «Aspirar», cada 7 días; se pueden apagar.
5. Crea el hogar: en Casa sale «Estudio» con sus tareas, y su primer día está repartido como el resto (5.143).
6. TalkBack: el campo se lee «Nombre de la habitación», el botón «Añadir esta habitación» y cada propia tiene «Quitar Estudio».

### 5.145 · Tablet en horizontal (0.110, lienzo de UX 53, PL2 A)

1. En un móvil, gira el dispositivo: Hogarín se queda en vertical, como siempre.
2. En una tablet (o un plegable abierto), gírala: la app pasa a horizontal y vuelve a vertical sin perder lo que tenías abierto.
3. Las pestañas van en una barra estrecha a la izquierda, con el icono y el nombre debajo; la pestaña activa, en su píldora.
4. En horizontal, Hogar: a la derecha «Elige algo de la lista». Toca «Gastos»: se abre al lado con su título; toca «Ayuda»: cambia sin perder la lista.
5. Ajustes en horizontal: «Privacidad y tus datos», «Copia de seguridad» o «Comprobar avisos» se abren a la derecha; «Reportar un error» se abre a pantalla completa.
6. En vertical (tablet), Hogar y Ajustes van en una sola columna centrada y cada opción abre su pantalla como en el móvil.
7. Hoy en horizontal: el botón «Añadir» con la cara de Hogarín se ve entero, dentro de la lista.

### 5.146 · Varios dispositivos por persona (0.111, lienzo de UX 35, MD1 A)

1. En el móvil, Hogar › tu fila › «Tus dispositivos»: sale este móvil como «Este · principal, con el código de recuperación». Toca «Añadir otro dispositivo»: sale un QR y un código.
2. En una tablet con Hogarín recién instalada, «Me han invitado a un hogar» › «Escanear el QR»: no pide nombre y el botón dice «Añadir este dispositivo». Al tocarlo entra en el hogar como tú, con tus tareas y tu color.
3. El móvil sigue funcionando. Marca una tarea en la tablet: en el móvil sale hecha por ti (una sola vez). Si otra persona marca una, el aviso llega al móvil y a la tablet; si la marcas tú, no te avisa a ti.
4. «Tus dispositivos» en los dos: la tablet con su nombre y «Se conectó hoy». Desde el móvil, «Quitar» la tablet: la tablet dice que ya no tiene acceso.
5. Vuelve a añadirla. Desde la tablet, «Quitar» el móvil: la tablet pasa a ser «principal» y en Ajustes › Copia de seguridad enseña su código de recuperación; el móvil pierde el acceso.
6. En la tablet (antes de ser principal), Ajustes › Copia de seguridad dice que el código está en el dispositivo principal.
7. Espera más de 10 minutos con el QR abierto e intenta usarlo: dice que la invitación ha caducado. Úsalo dos veces: la segunda dice que ya se ha usado.

### 5.147 · Versión web (0.112, lienzo de UX 53, PL3 A y PL4 A)

1. En el ordenador (Chrome, Edge o Firefox), abre la página de descarga y toca «Usar en el navegador». La primera vez la página se recarga sola una vez; sale la bienvenida.
2. Crea un hogar. Marca una tarea, recarga la página: sigue marcada. Cierra el navegador y vuelve: sigue todo.
3. Ajustes: no salen Avisos, Widgets, Ficha de Ajustes rápidos ni Calendario del móvil. Primeros pasos tiene tres.
4. Desde el móvil, «Tus dispositivos» › «Añadir otro dispositivo». En el ordenador, abre el enlace del QR: «Usar en el navegador» entra directo en «Añadir este dispositivo». Lo que marques en uno sale en el otro.
5. En el iPhone (Safari), abre «Usar en el navegador» y «Compartir › Añadir a pantalla de inicio»: se abre como app, con el icono de Hogarín.
6. Escribe a mano una dirección interna (…/hogarin/app/ayuda): abre la Ayuda. Una inventada fuera de la app dice que no existe.
7. En una ventana privada de Firefox o un navegador antiguo: explica que ese navegador no puede abrir Hogarín.

### 5.148 · iPhone con la web (0.113, lienzo de UX 53, PL5 B)

1. En el iPhone, abre la página de descarga en Safari: no sale «Descargar para Android»; sale «Usar en el navegador» como botón principal y los pasos «En el iPhone o el iPad».
2. Toca «Usar en el navegador» y crea un hogar. En Hoy sale «Añade Hogarín a la pantalla de inicio»; «Entendido» la quita y no vuelve.
3. Compartir › «Añadir a pantalla de inicio». Ábrela desde el icono: se ve a pantalla completa, sin la barra de Safari, y la tarjeta no sale.
4. Lo mismo en un iPad (que se presenta como un Mac): también reconoce que es un iPad.
5. Una semana sin abrirla desde el icono: los datos siguen ahí.

### 5.149 · Avisos en el navegador (0.114, lienzo de UX 53, PL7 A)

Antes: claves VAPID creadas con `node scripts/vapid.mjs`, `VAPID_PUBLIC_KEY` como variable del repositorio, las dos claves como secretos de la función «avisar» y la función desplegada.

1. En el ordenador, Ajustes › «Avisos en este navegador» › «Activar avisos»: el navegador pide permiso; al aceptarlo, la tarjeta dice «Activados».
2. Con la pestaña cerrada, otra persona marca una tarea en su móvil: llega «Hay novedades en tu hogar». Al tocarlo se abre Hogarín con el cambio.
3. Con Hogarín abierta y a la vista, no sale aviso pero el cambio aparece solo.
4. En el iPhone, sin añadirla a la pantalla de inicio, la tarjeta explica que primero hay que añadirla. Desde el icono, «Activar avisos» y repite el paso 2 con el iPhone bloqueado.
5. Bloquea los avisos en los ajustes del sitio: la tarjeta explica cómo volver a permitirlos.

### 5.150 · APK más pequeño (0.115, RN2 A)

El APK quita los recursos de Android que nada usa. Instala la 0.115 encima de la anterior y revisa que no falte ninguna imagen:

1. La mascota (Hoy vacío, al terminar lo del día, disfraces) y los iconos de tareas y aparatos.
2. Los widgets: la vista previa al añadirlos y el contenido ya puestos.
3. El icono de los avisos en la barra de estado y el icono de la app (también el de fiesta, si hay).
4. La pantalla de inicio al abrir, en claro y en oscuro.
5. Las fuentes de títulos (Nunito) en Hoy y en Logros.

### 5.151 · Días plegables en Aplazadas (0.115.1)

Con tareas aplazadas a dos días distintos:

1. En Hoy, toca el subtítulo de un día de «Aplazadas» (p. ej. «El martes · 1»): sus tareas se ocultan y la flecha apunta abajo. Vuelve a tocarlo: reaparecen.
2. Pliega un día, cierra la app y ábrela: sigue plegado.
3. TalkBack lee «El martes, 1, botón, contraído/expandido».

### 5.152 · Todo el mes en Calendario (0.116)

Con tareas previstas en varios días del mes:

1. Calendario › Mes: debajo de la cuadrícula sale «Todo el mes · N tareas», con un subtítulo por día. Los 7 días desde hoy salen abiertos; los demás, plegados.
2. Toca una tarea prevista: se abre «Planificar»; cámbiala de día y vuelve: aparece en el día nuevo.
3. Toca un día plegado en la cuadrícula: su grupo se abre. Pliega un día abierto, cierra la app y ábrela: sigue plegado.
4. Elige una persona en «Ver las tareas de»: solo salen sus tareas.
5. En la pantalla de arranque, el logo ya no tiene ojos (claro y oscuro) y se ve entero, sin recortar el tejado ni el nombre, en un móvil con Android 12 o posterior.
