# Prueba de Hogarín con 3–5 personas

Propuesta 15 del [benchmark de UX](benchmark-ux.md). Es una prueba moderada, en persona y con
el móvil de cada participante, en la que se piensa en voz alta. Dura unos 40 minutos por persona.
Se hace dos veces con el mismo guion: con la versión que se dé a probar (al día con la 0.105) y otra vez después de corregir lo que salga. Para una prueba más larga, sin moderar, con personas conocidas, ver [prueba-con-conocidos.md](prueba-con-conocidos.md).

## 1. Qué queremos saber

1. ¿Se puede empezar sin ayuda (crear el hogar, añadir una tarea, marcarla)?
2. ¿Se entiende qué toca hoy y qué está vencido, en la app y en el widget?
3. ¿Se encuentran las acciones menos visibles: aplazar, cambiar quién la hizo, buscar, recalcular el reparto y saldar los gastos?
4. ¿Qué sobra, qué confunde y qué falta?

## 2. Participantes

- Entre 3 y 5 personas. Con 5 aparecen la mayoría de los problemas grandes.
- Mezcla: al menos una que comparta casa y reparta tareas, una que viva sola, una de más de 55 años
  y, si se puede, una que use TalkBack o la letra grande.
- Que no hayan visto la app. Nadie del equipo ni personas que la hayan probado antes.
- Agradecimiento: un café o algo parecido. Se anota, pero no influye en las respuestas.

## 3. Preparación

- **Móvil**: el de la persona, Android 10 o superior. Se instala la APK de la página de descarga
  antes de empezar; no cuenta como tarea.
- **Hogar de prueba**: las tareas 1 a 3 se hacen en el móvil de la persona, con la app recién
  instalada. Las tareas 4 a 9 necesitan un hogar con historia, así que se hacen en un **móvil de
  prueba** que quien modera prepara antes de cada sesión:
  1. Instala la APK y crea el hogar «Casa de prueba» con tu nombre.
  2. En Hogar, añade a «Sam» como persona sin móvil.
  3. Deja pendientes para hoy «Poner la colada», «Limpiar la cocina» y «Fregar el suelo», con «Limpiar el baño» con el
     paso «Espejo» y que toque otro día. Marca hechas como tuyas 4 o 5 tareas de esta semana y
     ninguna de Sam, para que el reparto quede desequilibrado.
  4. Marca «Limpiar la cocina» como hecha por ti y no añadas el widget.
- **Grabación**: solo si la persona da su permiso por escrito. Se graba la pantalla con la
  grabación del propio móvil y el audio; nunca la cara.
- **Material**: este guion impreso, la hoja de resultados (sección 8), un cronómetro y el
  cuestionario SUS (sección 7).
- **Roles**: una persona modera y otra toma notas. Si solo hay una, que se grabe la sesión.

## 4. Inicio (5 min)

Leer tal cual:

> Gracias por venir. Vamos a probar una app para repartir las tareas de casa. Lo que probamos es
> la app, no a ti: si algo cuesta, es culpa de la app y eso es justo lo que queremos encontrar.
> Te pediré que hagas algunas cosas y que digas en voz alta lo que piensas mientras tanto: qué
> buscas, qué esperas que pase, qué te sorprende. Yo no te podré ayudar mientras lo haces; al
> final te contesto lo que quieras. Puedes parar cuando quieras. ¿Te parece bien que grabe la
> pantalla y la voz? Solo lo veremos nosotros y lo borraremos al terminar el análisis.

Preguntas previas (se apuntan):

1. ¿Con quién vives? ¿Cómo os repartís ahora las tareas de casa?
2. ¿Usas alguna app o lista para eso? ¿Cuál?
3. ¿Usas widgets en la pantalla de inicio del móvil?

## 5. Tareas (25 min)

Cada tarea se lee en voz alta y se da también por escrito. **No se nombran botones ni pantallas.**
Se cronometra desde que la persona termina de leer hasta que dice «ya» o se cumple el tiempo
máximo. Si se atasca, no se ayuda; al llegar al máximo, se pasa a la siguiente.

| #   | Lo que se lee                                                                                     | Se cumple si…                                                          | Máx.  | Objetivo  |
| --- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----- | --------- |
| 1   | «Acabas de instalar la app. Prepárala para tu casa.»                                              | Ha creado el hogar y está en Hoy (el recorrido se puede saltar o ver)  | 4 min | < 2 min   |
| 2   | «Cada semana hay que regar las plantas del salón. Añádelo.»                                       | Hay una tarea en Salón (o en la habitación que elija) cada 7 días      | 3 min | < 1 min   |
| 3   | «Ya has limpiado el baño hoy. Apúntalo.»                                                          | La tarea del baño queda hecha hoy (con el ✓, deslizando o en la ficha) | 2 min | < 30 s    |
| 4   | «Pon en la pantalla de inicio lo que toca hoy y marca una tarea desde ahí, sin abrir la app.»     | Widget añadido y una tarea marcada desde él                            | 5 min | < 3 min   |
| 5   | «Hoy no te da tiempo a hacer la colada. Déjala para el sábado.»                                   | La colada aparece en «Aplazadas» hasta el sábado                       | 2 min | < 45 s    |
| 6   | «En realidad, la cocina de hoy la limpió Sam, no tú. Corrígelo.»                                  | La tarea hecha queda a nombre de Sam (icono de Sam en la fila)         | 3 min | < 1 min   |
| 7   | «¿Cuándo toca limpiar el espejo?»                                                                 | Dice cuándo toca (buscándolo, por la habitación o por el calendario)   | 2 min | < 45 s    |
| 8   | «Esta semana tú has hecho mucho más que Sam. Haz que lo que queda se reparta mejor.»              | Ha aplicado «Recalcular reparto»                                       | 3 min | < 1,5 min |
| 9   | «Has pagado 40 € de la compra y Sam te ha hecho un Bizum de 20 €. Apúntalo y deja el mes en paz.» | Gasto y pago apuntados y mes saldado                                   | 5 min | < 3 min   |
| 10  | «Nunca has fregado el suelo con fregona. Averigua cómo se hace sin salir de la app.»              | Ha abierto la guía «¿Cómo se hace?» de una tarea de fregar el suelo    | 2 min | < 45 s    |

Después de cada tarea, una sola pregunta (SEQ): **«Del 1 al 7, ¿cómo de fácil ha sido?»** (1 muy
difícil, 7 muy fácil). Si dice 4 o menos: «¿Qué lo ha hecho difícil?».

Qué apuntar mientras tanto:

- Por dónde fue primero (primer toque) y si era el camino correcto.
- Dudas en voz alta, vueltas atrás, toques en sitios que no responden.
- Lo que dice de Hogarín (la mascota), del confeti y de los avisos.
- Frases literales que sirvan de ejemplo («no sé si se ha guardado»).

## 6. Preguntas finales (5 min)

1. ¿Qué es lo que más te ha gustado? ¿Y lo que menos?
2. Si pudieras cambiar una sola cosa, ¿cuál sería?
3. ¿La usarías en tu casa? ¿Qué haría falta para que la usaran también los demás?
4. ¿Hogarín (la mascota) te ayuda, te da igual o te molesta?
5. ¿Hay algo que esperabas encontrar y no está?

## 7. Cuestionario SUS (3 min)

Del 1 (totalmente en desacuerdo) al 5 (totalmente de acuerdo):

1. Creo que me gustaría usar esta app a menudo.
2. La app me ha parecido más complicada de lo necesario.
3. La app me ha parecido fácil de usar.
4. Creo que necesitaría ayuda de alguien que la conozca para poder usarla.
5. Las distintas partes de la app encajan bien entre sí.
6. Hay demasiadas cosas incoherentes en la app.
7. Creo que la mayoría de la gente aprendería a usarla muy rápido.
8. La app me ha parecido muy pesada de usar.
9. Me he sentido con confianza usando la app.
10. He tenido que aprender muchas cosas antes de poder manejarla.

Puntuación: en las impares, la respuesta menos 1; en las pares, 5 menos la respuesta. Se suman y
se multiplica por 2,5 (de 0 a 100). Más de 68 está por encima de la media; el objetivo es 75.

## 8. Hoja de resultados

Una fila por persona y tarea:

| Persona | Perfil | Tarea | ¿Cumplida? (sí / con dudas / no) | Tiempo | SEQ | Primer toque | Notas |
| ------- | ------ | ----- | -------------------------------- | ------ | --- | ------------ | ----- |
| P1      |        | 1     |                                  |        |     |              |       |

Resumen por persona: SUS, la frase más reveladora y la cosa que cambiaría.

## 9. Análisis (el mismo día)

1. Por tarea: tasa de éxito, tiempo mediano y SEQ medio. Una tarea **falla** si menos del 80 %
   la cumple, si el tiempo mediano pasa del objetivo o si el SEQ medio es menor que 5,5.
2. Problemas: uno por línea, con cuántas personas lo tuvieron y su gravedad:
   - **Crítica**: impide acabar la tarea.
   - **Grave**: la retrasa mucho o hace que se equivoque.
   - **Leve**: duda o comentario.
3. Cada problema crítico o grave pasa a [pendientes.md](pendientes.md) con una propuesta de cambio.
   Los leves que se repitan en 2 o más personas, también.
4. Tras corregirlos, se repite la prueba con otras 3–5 personas y se comparan éxito, tiempos, SEQ
   y SUS en una tabla.

## 10. Privacidad

- Las notas usan P1, P2… y nunca nombres, teléfonos ni datos de la casa.
- Las grabaciones se guardan solo en el equipo de quien modera y se borran al cerrar el análisis.
- El hogar que la persona crea en la tarea 1 es suyo: puede seguir usándolo o desinstalar la app al
  terminar. El móvil de prueba se vuelve a preparar desde cero para la siguiente sesión.
