# Historias de usuario — Hogarín

_Versión del producto: 0.115.1 · enero de 2027._

Backlog del producto organizado por **épicas** (los módulos del
[documento funcional](03-funcional.md)). Cada historia lleva prioridad (MoSCoW), la versión en
que se entregó y sus criterios de aceptación en forma **Dado / Cuando / Entonces**. El detalle
exhaustivo de cada comportamiento, versión a versión, está en
[`docs/especificacion-funcional.md`](../especificacion-funcional.md); los identificadores son los
mismos.

**Leyenda.** Prioridad: **M** imprescindible · **S** importante · **C** deseable · **W** ahora no.
Estado: ✅ hecho · ⏸ aplazado. «MVP» = versiones 0.1–0.18. Las historias nuevas de este documento
(sin número en la especificación) van marcadas con ★.

## Resumen

| Épica                                  | Historias | Hechas |
| -------------------------------------- | --------- | ------ |
| E1 · Alta, invitación y recuperación   | 8         | 7      |
| E2 · Bienvenida y sugerencias          | 5         | 5      |
| E3 · Habitaciones                      | 2         | 2      |
| E4 · Tareas                            | 30        | 30     |
| E5 · Hoy y vencidas                    | 5         | 5      |
| E6 · Reparto                           | 23        | 23     |
| E7 · Temporizador                      | 2         | 2      |
| E8 · Rutinas                           | 1         | 1      |
| E9 · Avisos y widgets                  | 12        | 12     |
| E10 · Ausencias y vacaciones           | 3         | 3      |
| E11 · Estadísticas, resúmenes y logros | 6         | 6      |
| E12 · Calendario y planificación       | 8         | 8      |
| E13 · Gastos (HU6.8, 6.9, 6.22 y 6.23) | 4         | 4      |
| E14 · Experiencia y acompañamiento     | 31        | 30     |
| E15 · Privacidad y datos               | 6         | 6      |
| E16 · Administración y diagnóstico     | 4         | 4      |
| E17 · Análisis de uso                  | 5         | 5      |

---

## E1 · Alta, invitación y recuperación

**HU1.1 · Crear el hogar sin cuenta** — M · MVP · ✅
Como primera persona, quiero crear el hogar sin registrarme para empezar en menos de 2 minutos.

- Dado que abro la app por primera vez, cuando doy un nombre al hogar y el mío, entonces el hogar
  se crea sin pedir correo ni contraseña.
- Entonces se genera un código de recuperación que puedo consultar en Ajustes.

**HU1.2 · Invitar a otras personas** — M · MVP (enlace web 0.42.1) · ✅
Como miembro, quiero invitar a las personas con las que vivo con un enlace o QR.

- Dado que toco «Invitar», entonces obtengo un QR, un enlace web y un código, de un solo uso y
  válidos 48 h.
- Cuando la otra persona abre el enlace sin la app, entonces la página le ofrece descargarla,
  abrirla con la invitación o copiar el código.
- Cuando acepta, entonces su móvil baja tareas, habitaciones y rutinas y entra en el reparto con
  la carga media del hogar.
- Se pueden añadir personas en cualquier momento (máximo 6) y sacarlas conservando su historial.

**HU1.3 · Recuperar el hogar** — M · MVP (automático 0.18) · ✅
Como miembro que cambia de móvil, quiero recuperar el hogar.

- Dado un móvil nuevo, cuando escribo mi código de recuperación o acepto una invitación de
  reingreso, entonces vuelvo a ser la misma persona con mi historial.
- Dado que restauro la copia de Android, cuando abro la app, entonces el hogar vuelve solo.
- Si no se puede, Hoy avisa de que el móvil no tiene acceso con el botón para recuperarlo.

**HU1.4 · Copia de seguridad opcional** — S · MVP · ✅
Como miembro, quiero activar una copia de seguridad.

- Desactivada por defecto; manual (compartir archivo) o diaria en una carpeta elegida.
- El archivo va cifrado con el código de recuperación; un código equivocado se detecta.
- Restaurar recupera hogar, tareas, rutinas, preferencias e historial.

**HU1.5 · Enterarme al momento** — S · 0.19 · ✅
Como miembro, quiero enterarme al momento de lo que pasa en casa.

- Cuando otra persona cambia algo o me pide una tarea, entonces mi móvil sincroniza en segundos
  aunque la app esté cerrada, avisa de las peticiones y actualiza el widget.
- El aviso que viaja por Google no lleva ningún dato del hogar.
- Sin Firebase, los cambios llegan al abrir la app.

**HU1.6 ★ · Permisos dentro del hogar** — M · 0.58 · ✅
Como persona que creó el hogar, quiero que nadie pueda sacarme ni cambiar lo de otros sin permiso.

- Solo un admin ve y usa «Sacar», «Nuevo móvil» y «Darle la app», y nunca sobre quien creó el hogar (salvo «Nuevo móvil» si no tiene móvil, tras restaurar una copia: 0.71).
- Cuando un móvil sube un cambio no permitido, entonces el servidor lo ignora y devuelve la fila buena.
- Solo quien creó el hogar puede borrarlo. Máximo 20 invitaciones por hora.

**HU1.7 ★ · Restaurar aunque el servidor no reconozca el código** — S · 0.71 · ✅
Como miembro, quiero restaurar mi copia aunque el servidor ya no tenga mi hogar o mi código.

- Si el hogar ya no está en el servidor, se vuelve a crear con lo de la copia; las demás personas vuelven con una invitación de «Nuevo móvil».
- Si el hogar sigue, pido una invitación de «Nuevo móvil» y al unirme se añade lo que solo tenía la copia.

**HU1.8 ★ · Usar Hogarín en varios dispositivos** — M · 0.111 (lienzo 35, MD1 A) · ✅
Como miembro, quiero usar Hogarín en el móvil y en la tablet a la vez como la misma persona.

- En «Lo tuyo» › «Tus dispositivos»: «Añadir otro dispositivo» enseña un QR de un solo uso que
  vale 10 minutos; el otro dispositivo lo escanea al unirse y entra como la misma persona, sin
  pedir nombre y sin que el primero pierda el acceso. Como mucho 5 además del principal.
- La lista dice cuál es este, cuál es el principal (el del código de recuperación) y cuándo se
  conectó cada uno. «Quitar» le quita el acceso; el principal solo se quita desde otro, que pasa
  a ser el principal.
- Lo hecho cuenta una sola vez (es la misma persona) y los avisos llegan a todos sus
  dispositivos, menos al que hizo el cambio.
- «Nuevo móvil» y el código de recuperación siguen moviendo el dispositivo principal.
- Sin conexión se reintenta solo al sincronizar.

**HU1.9 · Usar Hogarín en el navegador** — M · 0.112 (lienzo 53, PL3 A y PL4 A) · ✅
Como miembro sin Android (ordenador o iPhone), quiero usar Hogarín en el navegador.

- La misma app, compilada para el navegador y publicada junto a la página de descarga
  («Usar en el navegador»). Los datos se guardan en ese navegador y se sincronizan igual.
- Se crea un hogar, se une con una invitación (también «Añadir otro dispositivo») o se recupera
  con el código, como en el móvil.
- Sin widgets, avisos, calendario del móvil ni ficha de Ajustes rápidos: no se ofrecen. En
  Primeros pasos quedan tres.
- Dado un navegador que no puede guardar la base de datos (modo privado o muy antiguo), cuando se
  abre, entonces explica qué navegadores sirven.

**HU1.10 · Usar Hogarín en el iPhone** — S · 0.113 (lienzo 53, PL5 B y PL6 A) · ✅ (web)
Como miembro con iPhone o iPad, quiero usar Hogarín como una app.

- La página de descarga reconoce el iPhone y el iPad: esconde el APK, pone «Usar en el navegador»
  como botón principal y explica cómo añadirla a la pantalla de inicio.
- Dado Safari sin la web en la pantalla de inicio, cuando abro Hoy, entonces una tarjeta explica
  cómo añadirla y por qué (Safari borra los datos de las webs que no se abren en una semana);
  «Entendido» la quita.
- La app nativa de iOS se compila en las máquinas macOS de GitHub Actions (simulador, sin
  firmar), para tenerla lista. Repartirla por TestFlight necesita la cuenta de Apple (99 $ al
  año) y se hará cuando haya quien la pruebe. Los avisos en el iPhone llegan con los avisos
  web (HU1.11).

**HU1.11 · Avisos en el navegador** — M · 0.114 (lienzo 53, PL7 A) · ✅
Como miembro que usa la web (o el iPhone con la web), quiero enterarme cuando alguien del hogar
cambia algo.

- Ajustes › «Avisos en este navegador» › «Activar avisos» pide permiso al navegador. En el iPhone
  y el iPad, primero hay que añadirla a la pantalla de inicio; la tarjeta lo explica.
- Dado el permiso, cuando otra persona del hogar sube un cambio, entonces llega un aviso
  «Hay novedades en tu hogar» (sin decir qué) y, si Hogarín está abierta y a la vista, solo
  sincroniza. Tocar el aviso abre Hogarín.
- Los recordatorios a una hora siguen siendo de la app de Android: la web no puede programarlos.
- Con el permiso bloqueado, la tarjeta dice cómo permitirlo en los ajustes del sitio.

## E2 · Bienvenida y sugerencias

**HU2.1 · Formulario de rutina y preferencias** — S · MVP (opcional desde 0.30) · ✅
Como persona nueva, quiero responder un formulario corto para recibir un plan a mi medida.

- Rutina diaria (levantarse, acostarse, fuera de casa, teletrabajo), preferencias por tarea
  (me gusta · me da igual · prefiero evitar) y exigencia del hogar; ≤ 2 min y se puede saltar.

**HU2.2 · Sugerencias según mis respuestas** — S · MVP · ✅
Como persona, quiero recibir sugerencias acordes a mis respuestas.

- Tareas por habitación con frecuencia según exigencia; se aceptan, editan o descartan.
- La asignación favorece «me gusta» y evita «prefiero evitar» sin romper el equilibrio.
- Horas de aviso en mis franjas libres y rutinas sugeridas.

**HU2.3 · Cambiar mis respuestas** — C · MVP · ✅
Como persona, quiero cambiar mis respuestas más adelante.

- Desde Hogar › Mi rutina; al guardar, la app ofrece regenerar sugerencias sin tocar lo aceptado.

**HU2.4b · Alta del hogar en 5 pasos** — M · 0.105 · ✅
Como persona que crea un hogar, quiero incluir a quienes viven conmigo, los aparatos y solo las
tareas que de verdad hacemos, en pocos pasos (lienzo de UX 46.2: AL1 C, AL2 A, AL3 A, AL4 A, AL5
A).

- Pasos: hogar y tu nombre; quién vive (contador, cómo vivís, nombres opcionales y mascotas);
  habitaciones; aparatos (sin nada marcado) y plantas o coche; vuestras tareas por habitación con
  interruptores, todo encendido, y la exigencia.
- Cada nombre puesto crea una persona sin móvil; quien tenga móvil entra luego como esa persona
  con «Darle la app». Los vacíos solo cuentan para repartir.
- Cada aparato va a su habitación con su mantenimiento. «Crear ya con lo sugerido» en todos los
  pasos.

**HU2.4 ★ · Bienvenida en 4 pasos con plan previo** — M · 0.69 · ✅
Como persona nueva, quiero contar cómo es mi casa en pocos pasos y ver el plan antes de crearlo.

- Paso 1: nombre del hogar, el mío y quién vive en casa. Paso 2: habitaciones con contador
  (0–6, numeradas «Baño 1», «Baño 2»). Paso 3: mascotas, plantas y coche. Paso 4: exigencia.
- Cuando cambio algo, entonces el plan («N tareas · ~M min al día», y por persona) se actualiza.
- «Crear ya con lo sugerido» salta el resto en cualquier paso; «Me han invitado» y «Recuperar
  mi hogar» siguen en el primer paso.
- Dado un hogar de 3 o más personas, entonces cocina y baño se sugieren más a menudo.

**HU2.5 ★ · Primeros pasos en Hoy** — S · 0.69 · ✅
Como persona nueva, quiero saber qué hacer después de crear el hogar.

- Tras crear o unirme, un tutorial corto (hola, hecha, nueva, listo) y la tarjeta «Primeros
  pasos · 0/5»: primera tarea, activar avisos, invitar o mirar el reparto, rutina, widget.
- Cada paso se tacha solo al hacerlo; ✕ la oculta y Ajustes la recupera.
- Cuando toco «Activa los avisos», entonces Hogarín explica para qué antes del permiso de Android;
  si lo deniego, me lleva a los ajustes del sistema.

**HU2.6 ★ · Quién vive en casa, sin suponer** — S · 0.101 · ✅
Como persona nueva, quiero decir cuántas personas vivimos sin tener que elegir un tipo de familia.

- Paso 1: «¿Cuántas personas vivís?» con un contador de 1 a 8 (2 de entrada). «¿Cómo vivís?»
  (Solo yo, Pareja, Familia, Piso compartido, Otra convivencia) es opcional y no viene marcado;
  «Solo yo» y «Pareja» ponen el contador en 1 y 2.
- «¿Hay mascotas?» (Perro, Gato, Otra mascota) también en el paso 1; «Otra mascota» sugiere
  «Poner comida y agua» y «Limpiar su espacio».

## E3 · Habitaciones

**HU3.1 · Poner al día una habitación** — S · 0.34 · ✅
Como persona, quiero poner al día una habitación de una vez.

- «Hacer lo urgente» (con «N tareas · ~M min») recorre sus vencidas y las de hoy con el
  cronómetro encadenado: «Hecha · siguiente», «Saltar», «Pausar», «Terminar», y un resumen.
- Si se cierra la app, se retoma donde iba. Si hay otro temporizador, pregunta antes.

**HU3.2 ★ · Habitaciones compactas con progreso** — S · 0.39.2 / 0.60 · ✅
Como miembro, quiero ver de un vistazo cómo va cada habitación hoy.

- Cada habitación en una fila con anillo de progreso del día y «N vencidas · tarea, cuándo».
- «Toda la casa · N %» arriba y «Lo urgente» lleva a la habitación que más lo necesita.
- «Habitaciones | Todas las tareas» cambia a la lista completa (HU4.15).

## E4 · Tareas

**HU4.1 · Crear y editar tareas** — M · MVP (varias habitaciones 0.22) · ✅
Crear o editar una tarea con título, habitación(es), frecuencia, intensidad, modo y avisos.

- Puedo crearla en varias habitaciones a la vez: una tarea por habitación.
- Modo rotativa (por defecto), fija o conjunta. Duración inicial por tiempo típico del nombre.

**HU4.2 · Tareas de una vez** — M · 0.10 · ✅
Como persona, quiero apuntar algo que solo hay que hacer una vez.

- Sin fecha sale cada día hasta hacerla; con fecha, ese día, y si no se hace queda vencida.
- Hecha, desaparece al día siguiente y queda en el historial.

**HU4.3 · Ir a Bring! desde la compra** — C · 0.11 · ✅
Como hogar que usa Bring!, queremos llegar a la lista desde Hogarín.

- Las tareas de compra llevan un carrito que abre Bring! (o su ficha en Play). Se puede ocultar.

**HU4.4 · Tareas encadenadas** — S · 0.23 · ✅
Como hogar, queremos que una tarea genere otra unos días después.

- «Después de otra tarea» con espera de 0 a 60 días. Mientras la anterior no se hace, la
  encadenada espera: no sale en Hoy, no avisa, no vence.
- Cuando hago la anterior, entonces la encadenada toca N días después. Sin ciclos.

**HU4.5 · Días concretos** — S · 0.25 · ✅
Como hogar, queremos tareas que tocan días concretos.

- Días de la semana, «el 1.º/último sábado del mes» o un día del mes.
- Hecha un día que no toca cuenta para la vez más cercana. Las vacaciones se saltan.

**HU4.6 · Pasos de una tarea** — S · 0.28 · ✅
Como persona, quiero que una tarea tenga pasos para no olvidarme de nada.

- Hasta 20 pasos; se marcan en la ficha y el temporizador y se sincronizan («2/5 pasos»).
- Al marcar la tarea como hecha, los pasos se desmarcan para la próxima vez.

**HU4.6c · Ideas para tu casa** — S · 0.105 · ✅
Como hogar, quiero que Hogarín me sugiera tareas o mejoras que quizá no tenemos, sin que las
añada por su cuenta (lienzo de UX 46.1: TR1 A, TR2 C, TR3 A, TR4 A, TR5 A).

- Casa › «Ideas para tu casa», con el aviso «N nuevas» solo cuando hay ideas sin ver. Nunca en Hoy
  ni como notificación.
- Pestañas Tareas, Mejoras y Descartadas; cada idea dice dónde va, cada cuánto, cuánto lleva y por
  qué se sugiere. Solo salen las que encajan (habitaciones, aparatos, temporada) y que ninguna
  tarea cubre ya.
- «Añadir» la crea con un toque y Deshacer; «Ajustar» abre el formulario; «No me interesa» la
  lleva a Descartadas, de donde se recupera.

**HU4.6b · Guía de una tarea** — S · 0.105 · ✅
Como persona que hace una tarea por primera vez (por ejemplo, al independizarme), quiero ver cómo
se hace sin tener que pedirlo ni buscar un ajuste (lienzo de UX 45: TG1 A, TG2 A + C, TG3 A, TG4
A, TG5 A + C).

- En la ficha, «ⓘ ¿Cómo se hace?» abre una guía: qué necesitas, de 3 a 6 pasos, un truco y, si
  hay productos, un aviso de seguridad.
- Hay guía para las tareas de las plantillas y para las propias con un título parecido.
- «Usar como pasos de esta tarea» copia la guía a los pasos (si ya tenía, pregunta antes).
- «Buscar un vídeo en YouTube» abre una búsqueda fuera de Hogarín, avisando antes.
- La primera vez que me toca una tarea con guía, un aviso «¿Primera vez con esta tarea?» con «Ver
  guía» y «No volver a mostrar». Sin juicio: nunca se da por hecho que alguien no sabe.
- Todas las guías se consultan siempre en Casa › «Cómo se hace» y en Ayuda, por grupo y con
  buscador; Buscar también las encuentra (lienzo 45.2: TG6 C, TG7 A, TG8 A).

**HU4.7 · Añadir con una frase** — S · 0.33 · ✅
Como persona, quiero añadir una tarea escribiendo una frase.

- Dado «Regar las plantas cada 3 días en la terraza», entonces entiende nombre, frecuencia y
  habitación y lo muestra antes de crear. «Más opciones» abre el formulario relleno.

**HU4.8 · Formulario sencillo** — S · 0.33 · ✅
Como persona, quiero un formulario de tarea sencillo.

- A la vista: nombre, habitación y frecuencia. «Más opciones» despliega el resto. Desde 0.101
  (lienzo 37) no hay «Más opciones»: todas las frecuencias a la vista, «Temporada · Todo el año ›»
  bajo Frecuencia, «Esfuerzo» (intensidad y duración estimada) y «+ Añadir pasos»; temporada y
  pasos se ven abiertos si la tarea ya los tiene.

**HU4.9 · Evitar duplicados** — C · 0.37 · ✅
Como hogar, no queremos la misma tarea dos veces en una habitación.

- Al escribir, aviso «Ya existe «…» en …» sin bloquear.
- Si ya hay parejas repetidas, «Tareas repetidas» deja quedarse con una (unificando historial) o
  marcarlas como distintas.

**HU4.10 · Ver y deshacer aplazamientos** — S · 0.37.1 · ✅
Como persona, quiero ver lo que he aplazado y deshacerlo.

- Sección «Aplazadas» en Hoy; en la ficha, «Quitar aplazamiento».

**HU4.11 · Buscar** — S · 0.40 · ✅
Como persona, quiero buscar una tarea sin recorrer las habitaciones.

- Busca mientras escribo en nombre, habitación y pasos, sin tildes; hasta 50 resultados con
  cuándo toca. Sin resultados, «Crear «…»».

**HU4.12 · Celebrar lo hecho** — C · 0.41 · ✅
Como persona, quiero que hacer las cosas se celebre.

- Confeti al marcar; lluvia de confeti al terminar el día o una rutina; en su metal con cada trofeo, platino con cada logro, corazones con las gracias y de temporada en fiestas (0.107); Nada, Poco, Normal o Mucho.
- Se apaga en Ajustes y no sale con «Quitar animaciones».

**HU4.13 · Accesibilidad** — M · 0.42 / 0.67 · ✅
Como persona con baja visión o que usa TalkBack, quiero leer y manejar la app.

- Texto ≥ 4,5:1 y marcas ≥ 3:1 en todos los temas (prueba automática).
- Filas, barras y emojis con etiqueta; objetivos táctiles ≥ 48 dp; letra grande sin cortes.

**HU4.14 · Quitar una tarea de hoy** — S · 0.44 · ✅
Como miembro, quiero quitar una tarea de hoy diciendo por qué, sin que cuente como hecha.

- Motivo obligatorio; vuelve en su siguiente vez; no suma a nadie; se puede deshacer.
- Estadísticas muestra las más quitadas y qué cambiar.

**HU4.15 · Todas las tareas por habitación** — C · 0.45 · ✅
Como miembro, quiero ver todas las tareas de cada habitación sin entrar en cada una.

**HU4.16 · Momento del día** — C · 0.46 · ✅
Como miembro, quiero decir en qué momento del día se hace cada tarea y ordenar Hoy así.

- Mañana, tarde, noche o cuando sea; Hoy agrupa por momento y marca «· ahora».

**HU4.17 · Tareas de toda la casa** — S · 0.48 · ✅
Como miembro, quiero una tarea que afecte a toda la casa sin repetirla en cada habitación.

- Una sola tarea; su duración = minutos por habitación × número de habitaciones.

**HU4.18 ★ · Nota en la tarea** — C · 0.63 · ✅
Como miembro, quiero dejar una nota en una tarea (dónde está el producto, cómo se hace).

- Hasta 300 caracteres; se ve en la ficha, el temporizador y los recorridos; se sincroniza.

**HU4.19 ★ · Aviso si falta la anterior** — S · 0.80 · ✅
Como miembro, quiero que Hogarín me avise si marco una tarea encadenada sin haber hecho la anterior.

- Dado que «Tender la ropa» va después de «Poner la lavadora» y esta no está hecha, cuando marco la
  primera, entonces pregunta «Falta «Poner la lavadora»» con marcar las dos, solo esta, pedírselo al
  grupo (si es de otra persona) o cancelar.
- Vale en Hoy, una habitación, la ficha y «Hecha» desde un aviso; desde la 0.82 también en el
  temporizador, «Hacer lo urgente», «Tengo X minutos», «La hicimos juntos» y el widget.

**HU4.20 ★ · Encadenadas a la vista** — C · 0.80.3 · ✅
Como miembro, quiero ver en la fila que una tarea va después de otra: «Espera a «…»», «Bloquea «…»»
o «Después de «…»».

**HU4.21 ★ · Tipo de tarea** — S · 0.85 · ✅
Como persona, quiero ver y filtrar las tareas por tipo, para planificar por tandas.

- 8 tipos; se pone solo por el nombre y se cambia en la ficha («Según el nombre» lo devuelve).
- Filtro en Hoy (Ver y ordenar › Tipo, mientras dure la visita) y chips en Buscar.
- El reparto lo usa como la habitación habitual (HU6.16).

**HU4.30 ★ · Deshacer y recuperar lo eliminado** — M · 0.92 · ✅
Como miembro, quiero «Deshacer» justo después de eliminar una tarea o una habitación, y poder
recuperarla durante 30 días en Hogar › Eliminadas hace poco, con quién la eliminó y cuándo.

- Una habitación vuelve con sus tareas; una tarea vuelve a su habitación (o a otra si ya no está) y
  con sus encadenadas.

**HU4.31 · Cambiar varias tareas a la vez** — M · 0.92 · ✅
Como miembro, quiero elegir varias tareas (pulsación larga en Casa o «Elegir varias» en una
habitación) y cambiar de una vez cada cuánto, a quién le toca, el tipo o la habitación, o
eliminarlas. Se dice cuántas no admitían el cambio.

**HU4.32 ★ · Cambiar la duración estimada** — S · 0.93 · ✅
Como miembro, quiero cambiar los minutos que suele llevar una tarea desde su ficha (fila
«Duración») o en Editar tarea, porque la calculada no siempre me vale.

- Es del hogar y cuenta en el reparto. Vale hasta la próxima vez que se cronometre o se apunte el
  tiempo; luego vuelve a mandar la mediana. «Que se calcule sola» la quita antes.
- En las de toda la casa se pone el total y se reparte entre las habitaciones.

**HU4.33 ★ · Tareas de temporada y en pausa** — M · 0.94 · ✅
Como miembro, quiero que una tarea solo toque unos meses (regar la terraza de abril a septiembre)
o dejarla en pausa sin fecha, para que no me salga ni cuente cuando no hace falta.

- «Temporada» en Editar tarea, bajo Frecuencia (meses; desde 0.101, una fila que se abre). Fuera de temporada no sale en Hoy, ni en el
  calendario, ni cuenta en el reparto; Casa dice «Fuera de temporada · vuelve en abril».
- «Pausar» en la ficha. En pausa, igual; Casa dice «En pausa». «Reactivar» la hace tocar desde
  hoy, sin arrastrar como vencido el tiempo en pausa.

**HU4.34 ★ · Importar tareas** — M · 0.95 · ✅
Como miembro que viene de otra app (o de una lista en notas), quiero pegar mi lista o elegir un
CSV y que Hogarín proponga las tareas, para no escribirlas una a una.

- Hogar › Importar tareas. Una tarea por línea; la habitación delante con dos puntos y «cada…»
  detrás, como en Añadir rápido. Se quitan viñetas y casillas de otras apps.
- CSV: el que exporta Hogarín (sección Tareas) u otro con columnas Tarea, Habitación y Cada.
- Se revisa antes de crear: las parecidas a una que ya existe empiezan fuera; sin «cada…» se usa
  la frecuencia de una tarea parecida de las plantillas o semanal. Una habitación que no existe
  se crea (vacía). «Deshacer» lo quita todo.

**HU4.35 · Bajar el ritmo** — S · 0.95 · ✅
Como miembro, quiero que las tareas de toda la casa o de una habitación se hagan menos a menudo
de una vez (un 25 % menos o la mitad), viendo antes el cambio y con «Deshacer». Las diarias, de
días concretos, encadenadas o de una vez no cambian.

**HU4.36 ★ · Limpieza a fondo** — M · 0.97 · ✅
Como hogar, queremos un plan de unas semanas con lo que no está en el día a día (horno, juntas,
cristales por fuera, colchones, armarios…), sin juntarlo todo un sábado.

- Casa › Para la casa › A fondo (en «⋯» hasta la 0.102), o la tarjeta de Hoy en marzo («de primavera») y octubre («de
  otoño»), que se quita con «Ahora no» hasta la próxima temporada.
- Se eligen habitaciones y 2, 4 o 6 semanas; se ve el plan semana a semana. Las tareas son
  puntuales con fecha (tipo Limpieza), en los días con menos carga, sin vacaciones ni días llenos.
- Mientras dura, Hoy enseña el avance y lo de esta semana. Lo que no se hace en su semana pasa a
  hoy. «Dejar el plan» quita lo que falta.
- Al acabar, logro del hogar «A fondo» (1, 2, 4 y 8 limpiezas).

**HU4.37 ★ · Frecuencia real** — M · 0.98 · ✅
Como hogar, queremos que Hogarín note cuándo una tarea se hace de verdad más o menos a menudo de
lo puesto y nos proponga cambiarlo, sin tener que mirar cada ficha.

- Una vez por semana, Hoy enseña «N tareas se hacen con otro ritmo» con «Revisar» y «Ahora no».
  La misma lista se abre desde Reparto de la semana y Sugerencias («Otro ritmo»).
- Cuenta la mediana de los 6 últimos huecos, con al menos 4 veces hechas, y solo si la
  diferencia es de un 30 % o más; propone un valor redondo (cada 10 días, cada 2 semanas…). No
  entran las diarias, las de días concretos, las encadenadas, las puntuales, las pausadas ni las
  de temporada.
- Al cambiar, se recalcula el reparto de la semana y se ve la carga de cada persona antes y
  después, con «Deshacer». «Dejarlas así» no vuelve a proponerlas hasta 4 veces hechas más.
- La ficha solo enseña «Lo hacéis cada…» cuando no coincide.

**HU4.38 ★ · Mantenimiento con garantías** — M · 0.98 · ✅
Como hogar, queremos apuntar los aparatos de casa y que Hogarín se acuerde de sus revisiones y
de cuándo acaba la garantía.

- Casa › Para la casa › Mantenimiento (en «⋯» hasta la 0.102). Catálogo de 12 aparatos (caldera, aire, lavavajillas, lavadora,
  secadora, nevera, campana, horno, cafetera, termo, purificador y detectores de humo) y «Otro».
- Al añadir uno se crean sus tareas con la frecuencia recomendada, de tipo Mantenimiento y en la
  habitación donde suele estar. Son tareas normales: salen en Hoy y entran en el reparto.
- Ficha opcional: marca, modelo, compra, garantía y nota (manual, teléfono del técnico). Se
  sincroniza con el hogar. Un mes antes de que acabe la garantía, Hoy avisa hasta tocar «Vale».
- Al quitar un aparato se eligen quitar también sus tareas o dejarlas sueltas.

## E5 · Hoy y vencidas

**HU5.1 ★ · Saber qué toca hoy** — M · MVP (renovada 0.57–0.60) · ✅
Como miembro, quiero abrir la app y saber en 2 segundos qué me toca.

- Hoy muestra el saludo, la tarjeta del día («Quedan X», anillo de hechas, racha), las vencidas
  primero y después las de hoy, con barra de urgencia y responsable.
- «Mías | Todas» y «Ver» (de quién, solo lo urgente, orden por estado, habitación, tipo
  agrupado (0.90), más cortas, más ligeras, más largas, más intensas o momento del día). Las
  secciones se pliegan y se recuerda.

**HU5.2 ★ · Marcar y deshacer en un toque** — M · MVP · ✅
Como miembro, quiero marcar una tarea con un toque y poder deshacerlo.

- Dado una tarea, cuando toco ✓ o deslizo a la derecha, entonces queda hecha y aparece
  «Deshacer» unos segundos.
- Deshacer devuelve el aplazamiento, la fecha fijada y el responsable anteriores.

**HU5.3 ★ · Aplazar sin culpa** — M · MVP (0.51) · ✅
Como miembro, quiero aplazar una tarea cuando no puedo.

- +1 día, +3 días o fecha; no suma carga ni penaliza. Desde «Aplazadas», «Quitar aplazamiento»
  (con deshacer) o «Cambiar el día».

**HU5.4 ★ · Ponerse al día** — S · 0.89 · ✅
Como miembro, quiero volver a empezar cuando se me han juntado muchas vencidas, sin culpa.

- Desde 8 vencidas de otros días (mías o sin asignar), una tarjeta en Hoy; también en Ver y
  ordenar. Lista con todas marcadas: cada una vuelve a su próxima vez desde hoy, sin contar como
  hecha ni como fallo ni cambiar el reparto; «Deshacer». «Ahora no» la quita 7 días.

**HU5.5 ★ · Modo calma** — S · 0.99 · ✅
Como miembro, quiero que lo atrasado no me haga sentir culpable: verlo sin rojo ni contadores.

- Ajustes › Apariencia › «Modo calma» (apagado de entrada; solo en este móvil).
- Lo atrasado sale en ámbar y sin la marca de vencida. La sección «Vencidas» de Hoy se llama
  «De otros días» y ni ella ni «Aplazadas» llevan recuento. La cabecera no cuenta vencidas.
- En las filas, la búsqueda, las habitaciones y el widget: «Toca desde el jueves» (o «desde
  ayer», «desde el 3 dic») en lugar de «Vencida hace 4 días».
- No cambia qué toca ni el reparto: solo cómo se ve.

## E6 · Reparto

**HU6.1 · Reparto automático y justo** — M · MVP · ✅
Como hogar, queremos que las tareas se repartan solas de forma justa.

- Cada vez que toca, la tarea va a quien menos carga lleva en 14 días (con preferencias y
  desempates). Cualquiera puede reasignar o hacer una tarea ajena.

**HU6.2 · Tareas conjuntas** — M · MVP · ✅
Como hogar, queremos marcar las tareas que hacemos en común.

- La carga cuenta entera para cada participante; «La hicimos juntos» al completar.

**HU6.5 · Pedir una tarea** — S · 0.8 · ✅
Como persona, quiero pedir a otra que haga una tarea que me toca.

- Va a la otra persona (o a la de menor carga restante). Puede aceptar o decir «No puedo».
- Sin respuesta en 24 h, queda pendiente del hogar y la hace quien pueda.

**HU6.6 · Reparto de la semana** — S · 0.20 · ✅
Como hogar, queremos ver y ajustar el reparto de la semana.

- Hoy y 6 días más, con minutos previstos por persona y si está equilibrado.
- Puedo fijar a mano una vez concreta; se sincroniza y se aplica cuando llega.

**HU6.7 · Persona sin móvil** — S · 0.21 · ✅
Como admin, quiero incluir a alguien de casa que no usa la app.

- Entra en el reparto y las estadísticas; lo que marca un admin por ella cuenta para ella.
- «Darle la app» crea una invitación ligada a esa persona.

**HU6.8 · Coste de la compra** — C · 0.24 · ✅
Como hogar, queremos apuntar lo que cuesta la compra y saber quién debe a quién.

- Al marcar una compra se pide el coste y quién pagó; cada mes, saldos y pagos para quedar en paz.

**HU6.9 · Gastos del hogar** — C · 0.26 · ✅
Como hogar, queremos llevar todos los gastos compartidos.

- Añadir gastos, reparto en %, apuntar pagos y saldar el mes.

**HU6.22 · Varias personas pagan** — C · 0.102 · ✅
Como hogar, queremos apuntar que una compra la pagaron varias personas, para que el saldo cuente lo de cada persona.

- «¿Quién pagó?» admite una o varias personas: a partes iguales de entrada, con «Ajustar importes» (no deja guardar hasta que la suma cuadra).
- Al marcar la compra, al añadir un gasto y al corregirlo. Gastos dice «pagaron Ana y Sam a partes iguales» o lo de cada persona.
- El saldo del mes suma a cada persona lo que puso; la parte de cada persona no cambia.
- Las versiones anteriores contarían todo a la primera persona: el servidor pide la 0.102.

**HU6.23 · Cuentas conjuntas** — C · 0.102 · ✅
Como pareja o piso que paga con una cuenta común, queremos elegirla de un toque en «¿Quién pagó?».

- Varias por hogar; cada una con sus titulares (de dos personas a todo el hogar) y su reparto, a partes iguales o por porcentaje.
- Es un atajo: no lleva saldo propio, y cambiarla o borrarla no toca lo ya apuntado.
- Se crean en Gastos › Cuentas conjuntas o con «+ Cuenta conjunta» desde «¿Quién pagó?». Las crean o cambian sus titulares o quien administra el hogar.
- Se pueden combinar con personas; la próxima compra propone lo último elegido en ese móvil.
- Si le queda menos de dos titulares en el hogar, pasa a «Archivadas». Solo se ofrece en hogares de dos personas o más.

**HU6.10 · Resumen del mes** — C · 0.27 · ✅
Como hogar, queremos un resumen de cada mes que podamos compartir.

**HU6.11 · Quién la hizo** — S · 0.37 · ✅
Como persona, quiero decir quién hizo una tarea, aunque le tocara a otra.

- «hecha por ti · Cambiar»; varias personas = juntos. La carga va con quien la hizo.

**HU6.12 · Recalcular el reparto** — S · 0.39 · ✅
Como hogar, queremos recalcular el reparto según lo hecho en la semana.

- Reparte lo pendiente de 7 días según lo hecho desde el lunes; no mueve nada por menos del
  15 %; enseña el antes y el después antes de aplicar.

**HU6.12 ★ · Rendimiento con mucho historial** — S · 0.71 · ✅
Como hogar con años de datos, queremos que Estadísticas, el widget, los logros y el reparto sigan
rápidos (leen solo lo necesario; medido con tres años).

**HU6.13 ★ · Restaurar sin código válido** — S · 0.71 · ✅
Como miembro, quiero restaurar mi copia aunque el servidor ya no tenga el hogar: se vuelve a crear;
si sigue, al unirme con una invitación se añade lo que solo tenía la copia.

**HU6.14 ★ · La hago yo** — S · 0.83 · ✅
Como miembro, quiero coger una tarea de otra persona solo esta vez, sin pedir permiso, para
ayudar cuando puedo.

- Desde el menú de la fila en Hoy (primera opción) y desde la ficha; no en las conjuntas.
- Quien la tenía recibe un aviso en Peticiones y avisos; la tarea cuenta para quien la hace.
- «Deshacer» unos segundos y, en la ficha, «Devolver a …» mientras no se haya hecho.
- En los pendientes del hogar, «Me la quedo» pasa a llamarse «La hago yo».

**HU6.15 ★ · Hogares sin uso** — S · 0.83 · ✅
Como responsable del tratamiento, quiero que un hogar al que nadie se conecta en 12 meses se borre
del servidor, para no guardar datos sin plazo (RGPD art. 5.1.e).

- Cada sincronización apunta la última conexión del hogar (como mucho una escritura al día).
- La limpieza diaria borra el hogar entero. Si un móvil vuelve, lo crea de nuevo con lo que guarda
  y Hoy lo cuenta; las demás personas se unen con una invitación nueva.

**HU6.16 ★ · Reparto automático** — M · 0.84 · ✅
Como miembro, quiero que el reparto se ajuste solo y con lógica, sin tener que recalcularlo.

- Cada día reparte lo pendiente de mañana a 6 días; lo de hoy y lo elegido a mano no se mueven.
- La carga cuenta lo hecho en 14 días y lo ya asignado para 7 días.
- Entre quienes van parejos: rotación (máx. 3 seguidas), rutina, encadenadas, habitación, tipo,
  intensas, preferencias y turno.

**HU6.17 ★ · Por qué le toca** — S · 0.84 · ✅
Como miembro, quiero saber por qué una tarea le toca a quien le toca.

- En la ficha, una frase con el motivo; en Reparto, los cambios automáticos de hoy con su motivo
  y «Deshacer» (la tarea vuelve y queda elegida a mano).

**HU6.18 ★ · Reparto que entiende la semana** — M · 0.86 · ✅
Como miembro, quiero que el reparto tenga en cuenta cuándo estoy y qué es mío.

- Decide con quien estará en casa el día que toca y, en las de mañana, tarde o noche, a esa hora.
- Lo de mi rutina es mío; nadie pasa en un día del doble de la media por persona.
- Misma carga en todo: 7 días hechos + 7 por delante.

**HU6.19 ★ · Nueva para ti** — S · 0.86 · ✅
Como miembro, quiero enterarme cuando el ajuste diario me da una tarea.

- Tarjeta «Nueva para ti» en Hoy ese día (sin notificación); el ajuste lo hace un solo móvil.

**HU6.40 · Dar las gracias** — S · 0.92 · ✅
Como miembro, quiero dar las gracias por lo que hizo otra persona hoy, que le llegue un aviso y que
salga en su resumen semanal, sin puntos ni ranking. Los avisos se apagan en Ajustes › Avisos.

**HU6.41 · Apagar los avisos de peticiones** — S · 0.94 · ✅
Como miembro, quiero apagar en Ajustes › Avisos los avisos de peticiones, como los demás.

**HU6.20 ★ · Lo que no se ve** — M · 0.99 · ✅
Como miembro que organiza la casa, quiero que cuente lo que hago aunque no sea una tarea (pedir
una cita, pensar el menú, buscar un fontanero).

- En Hoy, «Añadir › Ya lo hice»: qué fue, cuánto llevó (5 min, 15 min, 30 min, 1 h) y el tipo
  (gestiones y papeles, planificar, cuidados, recados, arreglos y avisos u otro), que se adivina
  por el texto. Con varias personas se elige quién lo hizo. No crea una tarea.
- Cuenta en la carga del reparto como una tarea normal de esos minutos (sin intensidad), así que
  quien organiza recibe menos tareas.
- El resumen semanal lo enseña aparte, como «Lo que no se ve», con los minutos y lo hecho de cada
  persona. «Ver todo» abre los últimos 30 días, donde se puede quitar lo apuntado por error
  (con «Deshacer»). Se sincroniza con el hogar y entra en la exportación de datos.

**HU6.21 ★ · Cómo repartimos** — M · 0.99 · ✅
Como hogar, queremos acordar que una persona haga más o menos que otra (por ejemplo, porque una
trabaja a jornada completa y otra a tiempo parcial).

- Reparto de la semana › «Cómo repartimos»: «A partes iguales» (de entrada) o «Acordado», con un
  porcentaje por persona de 10 en 10 (entre 10 y 90 y sumando 100).
- El reparto automático, el ajuste de cada día, «Recalcular reparto», el reparto de la semana y
  «Por qué le toca» comparan la carga de cada persona dividida por su parte: con 40/60, quien
  tiene el 60 % recibe hasta llevar 1,5 veces lo de quien tiene el 40 %. Las ausencias y los días
  llenos se siguen descontando.
- Reparto de la semana enseña el objetivo de cada persona y lo justo se mide contra él.
- Lo puede cambiar cualquiera del hogar. Al guardar se recalcula la semana; en los demás móviles,
  Hoy avisa «X ha cambiado cómo repartís» hasta tocar «Ver» o «Vale».
- Quien entra después cuenta como la media de los demás hasta que se cambie.

**HU6.22 ★ · Quién puede hacerla** — S · 0.101 · ✅
Como hogar, queremos que una tarea solo rote entre quienes pueden hacerla (por ejemplo, el coche
entre quienes conducen).

- Editar › Reparto › «Rota entre»: «Quién puede hacerla», con todas las personas marcadas de
  entrada (las nuevas entran solas). Siempre queda al menos una; con una sola, la tarea es suya.
- El reparto automático, el ajuste de cada día y el reparto de la semana solo la dan a quien puede.
  Si nadie de quien puede está en casa, queda sin asignar y la ficha dice «Nadie de quien puede
  hacerla está en casa».
- La ficha dice «Rota entre Ana y Sam» o «Solo la puede hacer Sam».

**HU6.42 ★ · Mensajes del hogar** — M · 0.104 · ✅
Como miembro, quiero hablar con el hogar de las tareas y del reparto sin dar mi teléfono a quien
comparte piso conmigo.

- Apagado de entrada: lo enciende quien administra en Ajustes › Mensajes del hogar y elige si se
  borran a los 30, 90 (por defecto) o 365 días (CH0, CH6).
- Un hilo del hogar en su propia pantalla «Chat» (CH1; desde la 0.104.4, antes una pestaña de
  Peticiones y avisos). Solo se entra con el bocadillo de la cabecera de Hoy, que lleva los sin
  leer, o tocando el aviso de un mensaje; la campana, solo peticiones.
- Texto de hasta 500 caracteres y, si se quiere, una tarea («+ Tarea»), que sale como tarjeta y
  abre su ficha. Sin fotos ni mensajes automáticos (CH3, CH4).
- Desde la 0.104.4, la ficha de una tarea ya no enseña sus mensajes (CH2 retirado: al chat solo
  se entra desde Hoy).
- Solo se ve el nombre de Hogarín; quien sale aparece como «Persona que salió» y «Borrar mis
  datos» vacía sus mensajes (CH7).
- Mantener pulsado: borrar el mío u ocultar uno ajeno si administro. Nadie edita (CH8).
- Avisos en uno solo y nunca en mis horas de sueño; por móvil: «Todos», «Solo lo mío» (si me
  nombran o es una tarea mía) o «No», y ocultar la pestaña (CH5).
- El grupo de WhatsApp, Telegram o Signal sigue disponible (CH10).

## E7 · Temporizador

**HU7.1 · Cronometrar una tarea** — S · MVP · ✅
Como persona, quiero cronometrar una tarea para saber cuánto me lleva.

- Opcional en todas las tareas; sigue con la app cerrada; botones en la notificación.
- Al terminar guarda los minutos (corregibles); mediciones > 3× la mediana no cuentan.

**HU7.2 ★ · Tengo X minutos** — S · 0.63 · ✅
Como miembro con un rato libre, quiero que la app me diga qué hacer en ese tiempo.

- Elijo los minutos; la app llena la tanda con lo vencido, lo de hoy y lo de los 3 días
  siguientes que cabe, y la recorro con el cronómetro.
- Acceso desde Hoy, el widget («15′») y el acceso directo de Android.

## E8 · Rutinas

**HU8.1 · Rutinas** — S · MVP (0.61) · ✅
Como persona, quiero agrupar tareas en rutinas para hacerlas seguidas.

- Nombre, hora, días y dueño; un solo aviso; modo recorrido con cronómetro y resumen.
- Rutinas muestra arriba las de hoy con su progreso y «Empezar» o «Seguir».

## E9 · Avisos y widgets

**HU9.1 ★ · Avisos por tarea y persona** — M · MVP · ✅
Como miembro, quiero que me avise a mi hora de lo que me toca.

- Aviso diario a la hora de la tarea para mí (o mi hora por defecto); las vencidas, una vez al día.
- Sin avisos en horas de sueño, fuera de casa ni en vacaciones; botones Hecha, Aplazar y Temporizador.

**HU9.2 ★ · Widget «Hoy»** — S · 0.28.1 / 0.56 · ✅
Como miembro, quiero ver y marcar lo pendiente sin abrir la app.

- Solo lo vencido y lo pendiente, adaptado al tamaño; «Hecha» sin abrir la app; aplazar,
  temporizador y Bring! abren la app en esa acción. Sin pendientes, «Todo al día».

**HU9.3 ★ · Widgets «Racha» y «Tiempo de hoy»** — C · 0.50 / 0.54 · ✅
Como miembro, quiero ver mi racha y lo que me queda de tiempo hoy en la pantalla de inicio.

**HU9.4 ★ · Accesos directos de Android** — C · 0.63 · ✅
Como miembro, quiero ir directo a «Añadir tarea», «Tengo 15 minutos» o «Lo urgente» manteniendo
pulsado el icono.

**HU9.5 ★ · Resumen del domingo** — C · 0.9 · ✅
Como hogar, queremos un aviso el domingo a las 19:00 con el resumen de la semana (desactivable).

**HU9.6 ★ · Cómo te aviso** — S · 0.73 · ✅
Como miembro, quiero elegir entre un resumen por la mañana, cada tarea a su hora o las dos cosas.

- Si varias tareas avisan a la vez, llegan agrupadas en un solo aviso.

**HU9.7 ★ · Ficha en los Ajustes rápidos** — C · 0.73 · ✅
Como miembro, quiero ver cuántas me quedan hoy y apuntar algo hecho desde los Ajustes rápidos de
Android, sin abrir la app.

**HU9.8 ★ · Gestos en Peticiones y avisos** — S · 0.78 · ✅
Como miembro, quiero archivar o aplazar un aviso deslizando y elegir varios a la vez.

- Derecha archiva, izquierda aplaza (1 hora, esta tarde, mañana, el lunes); mantener pulsado
  selecciona varios.
- Lo que me piden no se archiva; eliminarlo pregunta antes si respondo «No puedo».

**HU9.9 ★ · Al día sin abrir la app** — M · 0.82 · ✅
Como miembro, quiero que los avisos y el calendario sigan al día aunque pase días sin abrir la app.

- Cada ≥ 6 h (Android decide), baja cambios, reprograma avisos de 7 días, pone al día el
  calendario y el widget; lo mismo que con la app abierta.

**HU9.10 ★ · Avisos con la pantalla bloqueada** — S · 0.88 · ✅
Como miembro, quiero que mis avisos no enseñen qué tareas tengo a quien vea mi móvil bloqueado.

- Ajustes › Avisos › «En la pantalla bloqueada»: «Mostrar todo» (por defecto), «Sin nombres»
  («Tienes una tarea ahora», sin botones) o «No mostrar» (nada con el móvil bloqueado; completos
  al desbloquear). Vale para todos los avisos; también se llega desde Privacidad y tus datos.

**HU9.11 ★ · Comprobar avisos** — S · 0.89 · ✅
Como miembro, quiero saber por qué no me llegan los avisos y arreglarlo.

- Ajustes › Avisos › «Comprobar avisos»: permiso, hora por defecto, hora exacta, ahorro de
  batería, tipos de aviso apagados en Android y próximo aviso, con un botón a cada ajuste y los
  pasos de la batería de cada marca (Xiaomi, Samsung, Huawei, Oppo/Realme/OnePlus). Si falta el
  permiso o hay ahorro de batería, una tarjeta en Hoy (una vez por problema).

**HU9.12 · Silenciar una tarea** — S · 0.95 · ✅
Como miembro, quiero apagar los avisos de una tarea concreta en mi móvil desde su ficha; sigue en
Hoy, en el reparto y en los avisos de los demás.

## E10 · Ausencias y vacaciones

**HU10.1 ★ · Ausencias y vacaciones** — S · MVP · ✅
Como hogar, queremos que la app tenga en cuenta cuándo no estamos.

- Vacaciones del hogar: se pausan avisos y se congela la urgencia.
- Ausencia de una persona: sale de la rotación y su carga se normaliza por días presentes.

**HU10.2 ★ · Elegir los días en un calendario** — C · 0.36 · ✅
Como miembro, quiero marcar días sueltos o un rango en un calendario.

**HU10.3 ★ · Ausencias por horas** — M · 0.96 · ✅
Como miembro, quiero apuntar que no estoy unas horas («el martes de 9 a 14») o a qué hora me voy
y vuelvo de unas vacaciones, para que no me toquen las tareas de ese rato.

- «Todo el día» viene marcado. Al quitarlo: en «Días sueltos», el mismo tramo cada día; en
  «Del… al…», la hora de salida el primer día y la de vuelta el último.
- Las tareas con hora fijada o con momento del día (mañana, tarde, noche) que caen en el tramo
  (la mitad o más) pasan a quien está; las de cualquier momento siguen siendo suyas.
- Los avisos que caen mientras no está esperan a que vuelva ese día; el tope diario baja en
  proporción a las horas fuera (de 8:00 a 22:00).
- Calendario: «Unas horas fuera: Ana». Exportar: el día con la hora.

## E11 · Estadísticas, resúmenes y logros

**HU11.1 ★ · Estadísticas por persona y «Ambos»** — S · MVP · ✅
Como hogar, queremos ver cuánto hace cada persona y lo que hacemos en común.

**HU11.4 · Resumen semanal** — S · 0.9 · ✅
Como hogar, queremos un resumen de cada semana y lo que viene.

**HU11.5 · Logros del hogar** — C · 0.15 · ✅
Como hogar, queremos logros que nos animen sin competir entre nosotros.

- Siempre del hogar entero: al día, semanas impecables, constancia, tareas y horas, con niveles.
- 0.107: una pantalla con la racha y su semana, la vitrina de trofeos por metal, «Lo siguiente»,
  los retos en anillos y los logros como medallas de platino con sus niveles y fechas; un día de
  respiro por semana; logros de echar una mano, gracias, toda la casa, cuidar la casa y rutinas.

**HU11.6 · Retos** — C · 0.16 · ✅
Como hogar, queremos retos de cada día, semana y mes ajustados a nuestra casa.

**HU11.9 ★ · Reto del hogar** — C · 0.107 · ✅
Como hogar, queremos elegir juntos un reto de vez en cuando, sin presión.

- Catálogo corto (toda la casa en una semana, cambio de temporada, puesta a punto); cuenta lo de
  cualquiera, sin nombres; trofeo de oro; si no se llega, no pasa nada.

**HU11.10 · El armario de Hogarín y vuestra historia** — C · 0.107 · ✅
Como hogar, queremos que lo conseguido se note sin comprar nada.

- Seis accesorios que se desbloquean con logros; cada móvil elige uno (app y widgets).
- «Vuestra historia»: los hitos del hogar con su fecha.

**HU11.7 ★ · Estadísticas en una pantalla** — S · 0.68 · ✅
Como hogar, queremos entender cómo vamos sin tablas.

- Semana, Mes o Año, cada cifra comparada con el mismo tramo anterior.
- Frases de Hogarín (día más fuerte, habitación, tarea estrella), calendario de calor y reparto
  por minutos, esfuerzo u organización.

**HU11.8 ★ · Tu año en casa** — C · 0.68 · ✅
Como hogar, queremos un resumen del año que podamos compartir como imagen.

- Tarjetas (tiempo, tarea estrella, mejor racha, reparto, habitación, logros); aviso en Hoy del
  20/12 al 6/1.

## E12 · Calendario y planificación

**HU12.1 · Quién hizo qué cada día** — S · MVP · ✅
Como miembro, quiero ver quién hizo qué cada día, en semana y mes, filtrando por persona.

**HU12.2 · Planificar una tarea** — S · MVP · ✅
Como miembro, quiero fijar día, hora y responsable de una tarea.

- Una fecha fijada ya cumplida (la tarea se hizo ese día o después) deja de mandar (0.88.2).

**HU12.3 · Planificar rutinas** — C · MVP · ✅
Como miembro, quiero mover una rutina «solo esta vez» o «toda la serie».

**HU12.4 · Días sobrecargados** — C · MVP · ✅
Como hogar, queremos ver si un día está sobrecargado y que se sugiera otro.

**HU12.7 ★ · Visitas en casa** — C · 0.63 · ✅
Como hogar que espera visita, queremos repartir lo que hay que hacer en los días previos.

- Elijo el día (hasta 6 días) y «Zonas comunes» o «Toda la casa»; lo rápido va ese día y lo
  demás se reparte antes; «Fijar» lo planifica y «Deshacer» lo devuelve.

**HU12.9 ★ · Tareas en el calendario del móvil** — S · 0.81 · ✅
Como miembro, quiero ver mis tareas en el calendario que uso a diario.

- Ajustes › Calendario del móvil: mías y conjuntas de 14 días en un calendario «Hogarín» propio (o el
  que elija); con hora de aviso en su hueco, sin hora de todo el día; sin recordatorios.
- Al hacer una tarea su evento se quita; Hogarín no lee otros eventos; «Quitar del calendario» lo
  borra todo.

**HU12.11 · Imprimir la semana** — S · 0.95 · ✅
Como miembro, quiero imprimir o guardar en PDF la semana desde el Calendario: una fila por
persona, una columna por día y casillas para marcar a mano, para la nevera o para quien no tiene
móvil.

**HU12.12 ★ · Días llenos** — S · 0.97 · ✅
Como miembro, quiero que Hogarín tenga en cuenta cuántas citas tengo en el calendario del móvil
para no moverme tareas a un día lleno.

- Ajustes › Calendario del móvil › «Tener en cuenta mis citas» (apagado de entrada; pide el
  permiso de calendario). Solo cuenta citas y horas, de los otros calendarios; no guarda nada.
- Lleno: 4 citas o 3 horas ocupadas. Planificar marca «· lleno» y avisa; «Pasar lo que sobra» y
  la Limpieza a fondo no ponen nada ese día.

## E13 · Gastos

Ver HU6.8 y HU6.9 (los gastos nacieron dentro del reparto y conservan su número).

## E14 · Experiencia y acompañamiento

**Temas y letra grande (HU12.5 y ★HU12.8)** — S · 0.12 / 0.67 · ✅
Como miembro, quiero modo automático, claro, oscuro o negro puro, y que la letra grande no corte
nada. La elección es de cada móvil.

**Versión nueva (HU12.6)** — S · 0.14 · ✅
Como miembro, quiero saber que hay una versión nueva, qué trae y descargarla.

**HU12.10 · Licencias de código abierto** — S · 0.91 · ✅
Como miembro, quiero ver qué bibliotecas usa la app y sus licencias (Ajustes › Versión).

**HU14.1 · Celebrar el día** — C · 0.29 · ✅
Vibración y «¡Todo hecho por hoy!» con la racha.

**HU14.2 · Mascota Hogarín** — C · 0.29 (renovada 0.55) · ✅
Hogarín con 7 expresiones en listas vacías, celebraciones y novedades; se puede ocultar.

**HU14.3 · Listas vacías útiles** — S · 0.29 · ✅
Cada lista vacía dice qué hacer con un botón.

**HU14.4 · Tutorial** — S · 0.30 (por pantallas 0.43; corto 0.69) · ✅
Al crear o unirse, un tutorial que resalta cada elemento; «Ya lo sé» lo cierra; se repite desde Ayuda.

**HU14.5 · Empezar sin formularios** — S · 0.30 · ✅
Crear o unirse lleva a Hoy; horarios y preferencias se ofrecen después; consejos de primera vez.

**HU14.6 · Gestos** — S · 0.31 · ✅
Deslizar a la derecha marca; a la izquierda aplaza; con TalkBack, las mismas acciones.

**HU14.7 · Ficha de la tarea** — S · 0.31 · ✅
Tocar una tarea abre su ficha sin entrar en el formulario.

**HU14.8 · Cada cosa en su sitio** — S · 0.32 · ✅
Hogar para el hogar; Ajustes para el móvil; confirmaciones en hojas propias.

**HU14.9 · Enviar una sugerencia** — C · 0.32 · ✅
Tipo, mensaje, correo opcional y datos técnicos visibles antes de enviar; sin conexión se envía después.

**HU14.10 · Ánimo de Hogarín** — C · 0.33 · ✅
Un mensaje según cómo va el día, sin culpabilizar.

- Desde 0.103, menos a menudo: el saludo, un día de cada tres; lo de las vencidas, uno de cada
  dos; un «¿Sabías que…?», uno de cada diez. Al cerrarlo calla tres días.

**HU14.11 · Pregúntale a Hogarín** — C · 0.33 · ✅
Preguntas frecuentes buscables sin conexión.

**HU14.12 · Hogarín en fiestas** — C · 0.47 · ✅
Disfraces según la fecha, en la app y el widget; desactivable.

**HU14.13 · Hogarín en el widget** — C · 0.38 · ✅
Con la cara que corresponde al estado del día.

**HU14.14 ★ · Atajos de Hogarín** — S · 0.38 (botón «Añadir» 0.59) · ✅
Como miembro, quiero tener a mano nueva tarea, lo urgente, rutina, cronómetro y ayuda.
(En la especificación aparece también como HU14.12.)

**HU14.15 ★ · Premios del hogar** — W · — · ⏸
Como hogar, queremos canjear lo conseguido por premios acordados. Diseñado en el lienzo (8.2) y
aplazado.

**HU14.16 ★ · Nueva identidad** — S · 0.74 · ✅
Como miembro, quiero un logo y una mascota reconocibles y elegir el color de Hogarín.

- Logo de una línea con el ✓ en la í; seis colores en Ajustes › Aspecto, también en el widget.

**HU14.17 ★ · Hogarín con vida** — C · 0.75 / 0.76 · ✅
Como miembro, quiero que marcar y terminar el día se note: confeti propio, el ✓ que se dibuja,
Hogarín que reacciona y listas vacías animadas (sin animación con «reducir movimiento»).

**HU14.18 ★ · Densidad de las listas** — S · 0.77 · ✅
Como miembro, quiero que quepan más tareas: Cómoda, Compacta o Mínima en Hoy › Ver.

- La urgencia es una franja de color; el botón de Hogarín se aparta al bajar.

**HU14.19 ★ · Grupo del hogar** — S · 0.79 · ✅
Como hogar, queremos abrir nuestro grupo de WhatsApp, Telegram o Signal desde Hoy y mandar una tarea
con un texto listo («¿Alguien puede?», «Ya está», «Voy ahora»). Sin chat propio.

**HU14.20 ★ · Fecha de la cabecera en una línea** — C · 0.80 · ✅
Como miembro, quiero leer la fecha de Hoy entera sin que se corte ni se haga más pequeña:
«Sábado, 26 de diciembre», «Sáb, 26 dic» o «Sáb 26» según el sitio.

**HU14.21 ★ · Tablets y plegables** — M · 0.91 · ✅
Como miembro con una tablet, quiero aprovechar la pantalla: lista y ficha a la vez en Hoy, Casa y
Calendario, y el resto en una columna centrada que no se estira.

- Compacta (< 600 dp), como el móvil; media (600–839 dp), columna centrada; expandida (≥ 840 dp),
  dos paneles.

**HU14.22 ★ · Mi orden en Hoy** — M · 0.92 · ✅
Como miembro, quiero poner las tareas de Hoy en mi orden (p. ej. el recorrido por la casa)
arrastrándolas, y que con TalkBack se pueda con «Mover arriba» y «Mover abajo». Es de cada móvil;
lo nuevo sale al final.

**HU14.23 ★ · Tope diario y pasar lo que sobra** — M · 0.94 · ✅
Como miembro, quiero ponerme un tope de minutos al día y que Hoy me avise si me toca más, para
repartir lo que sobra en días más ligeros.

- Hogar › Juntos › Tope diario (de este móvil; hasta la 0.106 estaba en Ajustes › Mi día). Hoy: «Hoy te tocan ~110 min, más que tu tope
  de 60» con «Pasar lo que sobra» y «Así está bien» (no vuelve a avisar ese día).
- «Pasar lo que sobra» propone mover lo que menos urge al día con menos carga mía, sin pasar de
  su siguiente vez (nada vence por esto). No se mueve nada hasta «Mover N tareas». Lo vencido, lo
  diario, lo fijado para hoy, lo de días concretos y lo encadenado se queda.

**HU14.24 · Temporizador desde el icono** — S · 0.94 · ✅
Como miembro, quiero «Temporizador» en los accesos del icono: abre el que está en marcha o, si no
hay, me deja elegir qué cronometrar entre lo mío de hoy.

**HU14.25 ★ · Hogar solo con las personas** — S · 0.96 · ✅
Como miembro, quiero que Hogar muestre solo a las personas y que cada cosa esté donde la uso.

- Hogar: Personas y «Reparto de la semana». Tu fila («Tu rutina, ausencias y sugerencias ›»)
  abre «Lo tuyo».
- Progreso (trofeo en la cabecera de Hoy y «Ver los logros»): resúmenes semanal y del mes,
  estadísticas y logros del hogar.
- Casa: desde 0.103, «Herramientas de la casa» a la vista; desde la 0.106, «Para la casa» (A
  fondo, Mantenimiento e Ideas), con Visitas en Calendario y Gastos y Bajar el ritmo en Hogar; en
  «⋯», solo Importar tareas y Eliminadas hace poco (HU14.30).

**HU14.26 ★ · Reportar un error** — S · 0.100 · ✅
Como miembro, quiero contar un fallo en pocos segundos y que llegue con lo necesario para
arreglarlo.

- Desde el menú de Hogarín (Hoy), Hogar › Ayuda (en Ajustes hasta la 0.102) y la pregunta «¿Algo no funciona?».
- Solo «¿Qué falla?» es obligatorio. Dónde (marcado con la pantalla de la que vengo), qué hacía,
  qué esperaba, qué ha hecho la app (No hizo nada, Se cerró, Un mensaje de error, Se ve mal,
  Datos raros, Va muy lento, Otra cosa) y dispositivo (Android con versión y modelo, iOS u Otro).
- Se adjuntan siempre versión, sistema, modelo y pantalla; los últimos errores y pantallas, solo
  si lo marco. Sin captura de pantalla.
- Llega a quien hace Hogarín ordenado por apartados, y en el servidor cada apartado va aparte.

**HU14.27 ★ · Disfraces en los festivos y en las fiestas que celebramos** — M · 0.101–0.105.4 · ✅
Como miembro, quiero que Hogarín se vista en mis fiestas, no en las que la app supone.

- Ajustes › «Disfraces en fiestas ›»: los festivos salen del calendario de festivos del móvil (con
  permiso) o, sin él, de los festivos nacionales del país del móvil; también «Ninguno».
- Otras fiestas, ninguna marcada de entrada: Año Nuevo, San Valentín, Carnaval, Halloween, Día de
  Muertos, aniversario del hogar, 8M, Día de la Tierra, Orgullo (todo junio), Navidad, Reyes,
  Navidad ortodoxa, Pascua, Ramadán, Eid al-Fitr, Eid al-Adha, Diwali, Holi, Año Nuevo lunar y
  Nowruz.
- Los disfraces son objetos de fiesta (farolillos, flores, luces, un banderín), nunca prendas ni
  símbolos religiosos. Un festivo sin disfraz propio lleva el gorro de fiesta.
- Lo lleva Hogarín en la app y en los tres widgets.
- Desde la 0.105 (lienzo de UX 44): el objeto es grande y siempre arriba (tejado o chimenea),
  sin que lo tape el brazo, con un toque de ambiente alrededor (DF1 A, DF2 A, DF3 B, DF5 A). En
  el botón redondo de Hoy va sin el ambiente.
- Segunda vuelta de la 0.105 (lienzo de UX 44.6): cada objeto encaja en su sitio (EN1 B: el
  gorro se apoya en el pico, lo de la chimenea sale de dentro, las luces siguen el tejado), lleva
  el contorno oscuro de Hogarín (EN2 B) y se mueve con su cara (EN3 B: salta, se ladea, se cae
  dormida; dormida, sin ambiente). El lazo del 8M es el lazo violeta de solidaridad.
- Días internacionales (0.105, lienzo de UX 44.7: ID1 A + C, ID2 B, ID3 A, ID4 A): una lista
  cerrada de 13 días de la ONU y sus agencias ligados al hogar, los cuidados y las personas
  (Agua, Cero Desechos, Salud, Familias, Medio Ambiente, Trabajo Doméstico, Paz, Alimentación,
  Cuidados y Apoyo, Eliminación de la Violencia contra la Mujer, Personas con Discapacidad,
  Voluntariado y Derechos Humanos). Vienen apagados; un interruptor los enciende y cada día se
  puede quitar suelto. Se tratan como el 8M: símbolo pequeño sobre la chimenea sin ambiente,
  icono con el color del día sin adornos, nombre en el widget sin felicitar y línea de color. Si
  coinciden con una fiesta, manda la fiesta (pero van antes que el mes del Orgullo).
- El widget de Hoy lleva arriba una franja con el saludo de la fiesta y una guirnalda de sus
  adornos (WG1 B + D). Se felicitan las celebraciones; el 8M, el Día de la Tierra, el Orgullo y el
  Día de Muertos solo se nombran, y un festivo del calendario se nombra tal cual. En 4×1 no sale.
- «Racha» y «Tiempo de hoy» también llevan la guirnalda (0.105.1, WG1 B), de borde a borde en
  los tres widgets (0.105.3, lienzo de UX 50.1–50.3). Los widgets se pueden reducir hasta una fila
  de alto sin que se corte nada (0.105.4). Con esto queda cerrada la segunda vuelta de disfraces
  (EN1–EN3, IC5, WG1); falta solo verlo en un móvil real (pruebas 5.136–5.140).

**HU12.13 · Resumen y totales en la vista Semana** — S · 0.101 · ✅
Como miembro, quiero ver en Calendario › Semana el resumen del día elegido, sus totales de la semana
y apuntar una ausencia, sin tener que pasar a Mes.

- Tarjeta del día arriba (las mismas líneas que en Mes) con «Apuntar ausencia o vacaciones» en hoy
  y días futuros.
- «Totales de la semana» al final: Hecho, Previsto (desde hoy), cada persona con conjuntas y %, y En
  común. Todo sigue el filtro de persona.

**HU14.29 · Priorizar en Hoy** — S · 0.101 · ✅
Como miembro, quiero marcar algunas tareas de Hoy como prioritarias para que se vean, poder ver
solo esas y ordenarlas arriba.

- «Priorizar» / «Quitar prioridad», lo primero del menú ⋯ (y de las acciones de TalkBack).
- Marca visible: ★ ámbar delante del nombre y fondo suave; TalkBack dice «priorizada».
- La ve todo el hogar y se quita sola cuando alguien la hace.
- Ver y ordenar: «Solo las priorizadas» (se combina con De quién y Tipo) y el orden «Prioridad»:
  «Priorizadas» y «El resto», cada grupo por urgencia.

**HU14.30 ★ · Herramientas de Casa a la vista** — S · 0.103 · ✅
Como miembro, quiero ver con su nombre lo que puedo hacer con la casa (visitas, limpieza a fondo,
mantenimiento, gastos, bajar el ritmo) sin buscarlo en un menú.

- Casa, bajo «Toda la casa»: fila «Herramientas de la casa» con icono y nombre, en una línea que
  se desliza. Sin el ✨ de Visitas en la cabecera.
- Avisos solo cuando hay algo que hacer: «N sin coste» en Gastos, «N garantía(s)» en
  Mantenimiento, la temporada o cómo va el plan en A fondo. Lo que tiene aviso pasa delante; si
  no, orden fijo.
- «⋯» se queda con Importar tareas y Eliminadas hace poco, cada una con una línea que la explica.
- Desde la 0.106 (lienzo de UX 51.2, MV1–MV6), cada herramienta está donde se busca: en Casa,
  «Para la casa» con A fondo, Mantenimiento e Ideas para tu casa en filas de lista (MV5 B), con
  su aviso o para qué sirven; Visitas en Calendario como «¿Viene alguien?», junto a «Apuntar
  ausencia o vacaciones», y se abre en el día elegido (MV1); Gastos en Hogar › «Dinero», con el
  saldo a la vista («Sam te debe 12,00 €») y el aviso de compras sin coste (MV2); Bajar el ritmo
  en Hogar › «Juntos», con «Reparto de la semana» (MV3); las guías, en cada tarea, Ayuda y el
  buscador (MV4). Quien actualiza ve una vez en Casa «Hemos ordenado las herramientas» con dónde
  está cada una (MV6); en una instalación nueva no sale.

**HU14.31 ★ · Nada escondido en el resto de la app** — S · 0.103 · ✅
Como miembro, quiero encontrar las opciones y la ayuda sin adivinar gestos ni iconos.

- Hoy: sin el carrito en la cabecera (ya está en cada tarea de compra); se quedan el trofeo, la
  lupa y la campana (lienzo 42, UA1 C).
- «⋯» en cada tarea en todas las vistas, también compacta y mínima (UA2 A).
- Hogar › «Ayuda»: preguntas, tutorial, «Primeros pasos», consejos, reportar y sugerencias, en
  la pantalla Ayuda; Ajustes enlaza a ella (UA3 A).
- Mantener pulsado un botón de solo icono enseña su nombre (UA4 A).

**HU14.28 · Icono de la app en fiestas** — S · 0.101 · ✅
Como miembro, quiero que el icono de la app también se disfrace, si lo pido.

- Apagado de entrada; se ofrece al encender los disfraces (Ajustes › Disfraces en fiestas).
- Lleva el mismo objeto que Hogarín ese día (sin el ambiente), sobre un fondo con el color de la
  fiesta (0.105, DF4 B) lleno de adornos repartidos que nunca tapan ni oscurecen el logo (IC5), y cambia al salir de la app. El icono monocromo no cambia. Algunos lanzadores
  tardan o quitan el icono de la pantalla de inicio; la app lo avisa.

## E15 · Privacidad y datos

**HU15.1 ★ · Saber qué se guarda** — M · 0.66 · ✅
Como persona, quiero saber qué datos guarda la app, dónde y para qué.

- Ajustes › Privacidad y tus datos lista cada dato con su detalle; los mismos textos en la
  página de descarga.

**HU15.2 ★ · Exportar mis datos** — M · 0.66 · ✅
Como persona, quiero llevarme mis datos en un formato legible.

- CSV (con «;» y BOM) o JSON, sin fórmulas ni lo borrado, por el menú de compartir.

**HU15.3 ★ · Borrar mis datos** — M · 0.65 / 0.66 · ✅
Como persona, quiero borrar mis datos y salir.

- Cuando escribo BORRAR, entonces salgo del hogar con mis datos anonimizados (o se borra el hogar
  si no queda nadie con móvil), se borran mis tokens, sugerencias y usuario, y el móvil queda
  como recién instalado.

**HU15.4 ★ · Borrar el hogar** — S · 0.65 / 0.66 · ✅
Como quien creó el hogar, quiero borrarlo entero de forma definitiva escribiendo su nombre.

**HU15.5 ★ · Aviso de incidente** — S · 0.66 · ✅
Como hogar, queremos enterarnos si hay un problema de seguridad: tarjeta en Hoy hasta «Entendido».

**HU15.6 ★ · Quién lleva días sin conectar** — S · 0.89 · ✅
Como miembro, quiero saber si alguien de casa no está viendo lo último.

- El servidor apunta el día (no la hora) de la última sincronización de cada persona. Desde 3
  días, Hogar lo dice («Sin conectar desde el martes») con «Avisarle» (compartir un mensaje), y Hoy
  avisa si esa persona tiene una petición tuya sin ver. Cada persona puede ocultarlo en Privacidad
  › Tu conexión; entonces tampoco ve el de los demás.

## E16 · Administración y diagnóstico

**HU13.1 · Modo de prueba** — C · 0.16 · ✅
Como admin, quiero probar trofeos, avisos, versiones y errores sin tocar datos reales.

**HU13.2 · Registro** — S · 0.16 · ✅
Como admin, quiero un registro de errores y eventos para depurar, que pueda compartir.

**HU16.1 ★ · Admins del hogar** — S · 0.17 · ✅
Como quien creó el hogar, quiero elegir otros admins; el servidor solo acepta mis cambios a la lista.

**HU16.2 ★ · Id de cuenta en Ajustes** — C · 0.70.1 · ✅
Como operador, quiero ver y compartir el id de cuenta de mi móvil para darme de alta.

- Ajustes › Sincronización muestra «Id de cuenta: …» (seleccionable) y «Compartir el id».
- En la 0.70.0 solo salía en el registro (modo de prueba), poco accesible.

## E17 · Análisis de uso

**HU17.1 ★ · Dar o negar permiso** — M · 0.70 · ✅
Como persona, quiero decidir si envío datos de uso anónimos.

- Dado que acabo de crear el hogar, cuando veo «Primeros pasos», entonces se me pregunta una vez
  «¿Ayudas a mejorar Hogarín?» con «Sí, vale» y «No, gracias».
- Mientras no respondo no se envía nada; los pasos de la bienvenida esperan en el móvil y se
  borran si digo que no.

**HU17.2 ★ · Retirar el permiso** — M · 0.70 · ✅
Como persona, quiero quitar el permiso tan fácil como lo di.

- En Privacidad y tus datos, un interruptor; al apagarlo se borra lo pendiente de enviar y el id
  de instalación.

**HU17.3 ★ · Panel de uso** — S · 0.70 · ✅
Como operador, quiero ver cómo se usa la app.

- Ajustes muestra «Análisis de uso (operador)» solo si el servidor dice que soy operador.
- Resumen (activos, sesiones, tareas marcadas, retención D1/D7/D30, versiones, ajustes), Journeys
  (recorridos de 3 pantallas y pantallas más vistas) y Funnels (Bienvenida, Invitar, Avisos,
  Activación), para 7, 30 o 90 días.
- Dado un móvil no operador, cuando abre `/analisis`, entonces ve «Solo para operadores» y el
  servidor rechaza las consultas.

**HU17.4 ★ · Errores agrupados** — S · 0.70 · ✅
Como operador, quiero ver los errores de todos los móviles agrupados.

- Agrupados por primera línea, versión y pantalla, con veces, instalaciones y una traza de
  ejemplo, sin texto entre comillas ni datos del hogar.

**HU17.5 ★ · Alta de operador** — S · 0.70 · ✅
Como operador, quiero darme de alta sin poner secretos en ningún sitio.

- Lanzo el workflow con mi id de cuenta; se valida como UUID y se inserta en `app_operators`.

---

## Trazabilidad

| Historia     | Pantallas / componentes                                                                                                                                                                                                       | Pruebas                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| HU1.2        | `app/invitar.tsx`, `app/unirse.tsx`, `sync/invite.ts`                                                                                                                                                                         | `sync/__tests__`, `tests.sql` (invitaciones)                                                          |
| HU2.4, HU2.5 | `app/bienvenida.tsx`, `ui/FirstStepsCard.tsx`                                                                                                                                                                                 | `domain/__tests__/onboarding.test.ts`                                                                 |
| HU2.6        | `domain/onboarding.ts`, `app/bienvenida.tsx`                                                                                                                                                                                  | `onboarding.test.ts`                                                                                  |
| HU4.19–20    | `domain/chainWarning.ts`, `ui/ChainSheet.tsx`                                                                                                                                                                                 | `chainWarning.test.ts`, `chain080.test.tsx`                                                           |
| HU4.30       | `db/trash.ts`, `app/eliminadas.tsx`, `ui/undoToast.tsx`                                                                                                                                                                       | `trash092.test.ts`                                                                                    |
| HU4.31       | `db/bulk.ts`, `ui/BulkBar.tsx`, `ui/RoomTaskList.tsx`, `app/varias.tsx`                                                                                                                                                       | `bulk092.test.ts`, `qb092.test.tsx`                                                                   |
| HU4.32       | `db/repo.ts` (`setTaskMinutes`, `refreshEstimate`), `ui/TaskDetail.tsx`, `ui/TaskForm.tsx`                                                                                                                                    | `duracion093.test.ts`, `duracion093.test.tsx`                                                         |
| HU4.33       | `domain/season.ts`, `db/views.ts`, `domain/forecast.ts`, `db/repo.ts` (`setTaskSeason`, `setTaskPaused`)                                                                                                                      | `season.test.ts`, `temporada094.test.ts`, `qc094.test.tsx`                                            |
| HU4.34       | `domain/importTasks.ts`, `db/importTasks.ts`, `app/importar.tsx`                                                                                                                                                              | `importTasks.test.ts`, `qd095.test.ts`, `importar095.test.tsx`                                        |
| HU4.35       | `domain/rhythm.ts`, `db/rhythm.ts`, `app/ritmo.tsx`                                                                                                                                                                           | `rhythm.test.ts`, `qd095.test.ts`                                                                     |
| HU4.36       | `domain/deepClean.ts`, `db/deepClean.ts`, `app/a-fondo.tsx`, `ui/DeepCleanCard.tsx`, `domain/achievements.ts`                                                                                                                 | `deepClean097.test.ts` (dominio y base de datos), `deepClean097.test.tsx`, `tests.sql`                |
| HU4.37       | `domain/realFrequency.ts`, `db/realFrequency.ts`, `app/frecuencia.tsx`, `ui/RealFrequencyCard.tsx`, `ui/TaskDetail.tsx`                                                                                                       | `realFrequency098.test.ts` (dominio y base de datos), `realFrequency098.test.tsx`                     |
| HU4.38       | `domain/appliances.ts`, `db/appliances.ts`, `app/mantenimiento.tsx`, `app/aparato.tsx`, `ui/ApplianceForm.tsx`, `ui/WarrantyCard.tsx`, `20270224000000_mantenimiento.sql`                                                     | `appliances098.test.ts` (dominio y base de datos), `warranty098.test.tsx`, `tests.sql`                |
| HU5.5        | `domain/calm.ts`, `ui/calm.ts`, `ui/TaskRow.tsx`, `app/(tabs)/index.tsx`, `widget/TodayWidget.tsx`                                                                                                                            | `qe099.test.ts`, `calm099.test.tsx`                                                                   |
| HU6.1        | `domain/rotation.ts`                                                                                                                                                                                                          | `domain/__tests__/rotation.test.ts`                                                                   |
| HU6.14       | `db/requests.ts` (`takeTask`), `ui/RequestCard.tsx`                                                                                                                                                                           | `laHagoYo083.test.ts`                                                                                 |
| HU6.15       | `purge_expired()`, `sync/manager.ts`                                                                                                                                                                                          | `tests.sql` (hogares sin uso)                                                                         |
| HU6.16–17    | `domain/rotation.ts`, `db/assignWorld.ts`, `db/rebalance.ts`, `db/assignWhy.ts`                                                                                                                                               | `tiebreak084.test.ts`, `repartoAuto084.test.ts`                                                       |
| HU6.20       | `domain/extraWork.ts`, `db/extraWork.ts`, `app/ya-lo-hice.tsx`, `app/no-se-ve.tsx`, `app/resumen.tsx`                                                                                                                         | `qe099.test.ts` (dominio y base de datos), `tests.sql` (lo que no se ve)                              |
| HU6.21       | `domain/loadShares.ts`, `db/loadShares.ts`, `app/como-repartimos.tsx`, `ui/LoadSharesCard.tsx`, `db/rebalance.ts`                                                                                                             | `qe099.test.ts` (dominio y base de datos), `tests.sql` (reparto acordado)                             |
| HU6.22       | `domain/eligible.ts`, `db/sharing.ts` (`setTaskEligible`), `domain/weekPlan.ts`, `ui/ShareEditor.tsx`, `20270317000000_quien_puede.sql`                                                                                       | `eligible0101.test.ts` (dominio y base de datos), `tests.sql` (quién puede hacerla)                   |
| HU6.40       | `domain/thanks.ts`, `db/thanks.ts`, `notifications/thanksNotices.ts`                                                                                                                                                          | `thanks.test.ts`, `thanks092.test.ts`                                                                 |
| HU6.41       | `notifications/requestNotices.ts`, `app/ajustes.tsx`                                                                                                                                                                          | `requestNotices094.test.ts`                                                                           |
| HU9.12       | `domain/mutedTasks.ts`, `notifications/reminderPlan.ts`, `ui/TaskDetail.tsx`                                                                                                                                                  | `qd095.test.ts`                                                                                       |
| HU10.3       | `domain/absences.ts`, `domain/absenceLabel.ts`, `db/personalRepo.ts`, `db/sharing.ts`, `app/ausencias.tsx`                                                                                                                    | `absenceHours.test.ts`, `absenceHours096.test.ts`, `tests.sql`                                        |
| HU11.7       | `app/estadisticas.tsx`, `domain/statsPanel.ts`                                                                                                                                                                                | `domain/__tests__/statsPanel.test.ts`                                                                 |
| HU11.9       | `domain/houseChallenge.ts`, `db/houseChallenge.ts`, `app/logros.tsx`                                                                                                                                                          | `juego0107.test.ts` (dominio y base de datos)                                                         |
| HU11.10      | `domain/accessories.ts`, `app/armario.tsx`, `domain/history.ts`, `app/historia.tsx`                                                                                                                                           | `juego0107.test.ts`, `ui/__tests__/logros0107.test.tsx`                                               |
| HU12.9       | `domain/calendarSync.ts`, `calendar/`                                                                                                                                                                                         | `calendarSync.test.ts`, `calendar081.test.tsx`                                                        |
| HU12.10      | `app/licencias.tsx`, `domain/licenses.ts`, `scripts/licencias.mjs`                                                                                                                                                            | `licenses.test.ts`                                                                                    |
| HU12.11      | `domain/printWeek.ts`, `lib/printWeek.ts`, `app/(tabs)/calendario.tsx`                                                                                                                                                        | `printWeek.test.ts`                                                                                   |
| HU12.12      | `domain/busyDays.ts`, `calendar/busyDays.ts`, `ui/CalendarSettings.tsx`, `app/planificar.tsx`, `domain/dayCap.ts`                                                                                                             | `deepClean097.test.ts`                                                                                |
| HU14.21      | `ui/layout.ts`, `ui/TwoPane.tsx`, `ui/PaneDetail.tsx`, `ui/TaskDetail.tsx`                                                                                                                                                    | `layout091.test.tsx`                                                                                  |
| HU14.22      | `app/ordenar.tsx`, `domain/manualOrder.ts`, `db/todaySort.ts`                                                                                                                                                                 | `manualOrder.test.ts`, `qb092.test.tsx`                                                               |
| HU14.23      | `domain/dayCap.ts`, `db/dayCapData.ts`, `app/aligerar.tsx`                                                                                                                                                                    | `dayCap.test.ts`                                                                                      |
| HU14.24      | `plugins/withShortcuts.js`, `app/temporizador.tsx`                                                                                                                                                                            | `shortcuts.test.ts`                                                                                   |
| HU14.25      | `app/(tabs)/hogar.tsx`, `app/tu.tsx`, `app/progreso.tsx`, `app/(tabs)/habitaciones.tsx`                                                                                                                                       | `hogar096.test.tsx`                                                                                   |
| HU14.26      | `domain/bugReport.ts`, `app/reportar.tsx`, `lib/screenTrail.ts`, `lib/feedback.ts`, `20270310000000_reportar_error.sql`                                                                                                       | `bugReport0100.test.ts`, `reportar0100.test.tsx`, `tests.sql` (reportar un error)                     |
| HU14.27      | `domain/festive.ts`, `domain/holidayCalendar.ts`, `calendar/holidays.ts`, `db/festiveSettings.ts`, `app/fiestas.tsx`, `domain/mascot.ts`                                                                                      | `festive.test.ts`, `widgetData.test.ts`                                                               |
| HU14.28      | `plugins/withFestiveIcons.js`, `scripts/iconos-fiesta.mjs`, `lib/festiveIcon.ts`, `modules/hogarin-android` (`LauncherIcon.kt`)                                                                                               | `festiveIcons.test.ts`                                                                                |
| HU14.29      | `db/repo.ts` (`setTaskPriority`), `db/views.ts`, `db/todaySort.ts`, `ui/TaskRow.tsx`, `ui/ListControls.tsx`, `20270318000000_priorizar.sql`                                                                                   | `priority0101.test.ts`, `TaskRow.test.tsx`, `tests.sql` (priorizar)                                   |
| HU14.30      | `domain/casaTools.ts`, `ui/CasaTools.tsx`, `app/(tabs)/habitaciones.tsx`, `domain/coach.ts`                                                                                                                                   | `casaTools.test.ts`, `coach.test.ts`                                                                  |
| HU14.31      | `app/(tabs)/index.tsx`, `ui/TaskRow.tsx`, `app/ayuda.tsx`, `app/(tabs)/hogar.tsx`, `ui/iconLabel.ts`                                                                                                                          | `iconLabel0103.test.tsx`, `density077.test.tsx`                                                       |
| HU6.22–23    | `domain/expenses.ts` (`payersOf`, `payersText`, `splitCents`), `domain/jointAccounts.ts`, `db/jointAccounts.ts`, `ui/PayerPicker.tsx`, `ui/usePayers.ts`, `app/cuentas-conjuntas.tsx`, `20270325000000_pagos_compartidos.sql` | `payers0102.test.ts`, `PayerPicker.test.tsx`, `tests.sql` (varias personas pagan y cuentas conjuntas) |
| HU6.42       | `domain/chat.ts`, `db/messages.ts`, `app/chat.tsx`, `ui/MessagesThread.tsx`, `ui/ChatSettings.tsx`, `notifications/messageNotices.ts`, `20270401000000_mensajes.sql`                                                          | `chat.test.ts`, `messages0104.test.ts`, `tests.sql` (mensajes del hogar)                              |
| HU12.13      | `app/(tabs)/calendario.tsx`, `ui/calendar/DayDetail.tsx` (`DaySummary`)                                                                                                                                                       | `semana0101.test.tsx`                                                                                 |
| HU15.3       | `app/privacidad.tsx`, `forget_me()`                                                                                                                                                                                           | `tests.sql` (borrado)                                                                                 |
| HU17.x       | `lib/usage.ts`, `app/analisis.tsx`, `record_usage`                                                                                                                                                                            | `lib/__tests__/usage.test.ts`, `tests.sql`                                                            |

Pruebas manuales por versión: [`docs/pruebas-moviles.md`](../pruebas-moviles.md).
