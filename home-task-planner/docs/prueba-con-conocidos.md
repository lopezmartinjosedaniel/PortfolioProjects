# Prueba de Hogarín con personas conocidas

Una prueba sin moderar de unas dos semanas, con la app instalada en el móvil de cada persona y su
uso real. Complementa la [prueba moderada](prueba-con-usuarios.md) (40 minutos, en persona). Si
más adelante se publica en Google Play, estas mismas personas pueden servir para la prueba cerrada
que pide Play (12 personas durante 14 días; ver [publicación](publicacion/README.md)).

La página para quien prueba está en la web de descarga: **…/hogarin/probar/** (se genera desde
`descarga/legal.json`). Explica cómo instalar, qué probar, cómo contar los fallos y qué pasa con sus
datos. La página de descarga enlaza a ella.

## 1. Antes de compartir el enlace

Lo que hay que tener listo. Las casillas con **Tú** necesitan tus cuentas.

| #   | Qué                                                               | Por qué                                                                                                                                                                                       | Quién                                                                                                          |
| --- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | **Clave de firma propia**                                         | Si alguien instala un APK firmado con la clave de prueba y luego cambia la clave, Android no deja actualizar: hay que desinstalar y se pierde lo que haya en el móvil. Hay que hacerlo antes. | **Tú**: crear la clave y los cuatro secretos de GitHub ([seguridad](seguridad.md) § 3)                         |
| 2   | **Versión que se prueba en la página de descarga**                | La página publica lo que hay en `main`. Lo último tiene que estar fusionado (develop → main) para que lo reciban.                                                                             | **Tú** pides la fusión; la CI genera el APK y la página                                                        |
| 3   | **Contacto de privacidad**                                        | La política de privacidad y la página de borrado dicen a quién escribir. Sin él, mandan a «Enviar una sugerencia».                                                                            | **Tú**: variable de GitHub `HOGARIN_CONTACTO` (Settings › Secrets and variables › Actions)                     |
| 4   | **Acuerdos de tratamiento de datos** (Supabase, Firebase, Resend) | Habrá datos reales de otras personas.                                                                                                                                                         | **Tú**: aceptarlos en el panel de cada servicio                                                                |
| 5   | **Funciones del servidor al día**                                 | Las funciones de Supabase se despliegan a mano; si van por detrás, fallan las sugerencias, los avisos o el borrado.                                                                           | **Tú**: desplegar las de `supabase/functions`                                                                  |
| 6   | **Comprobar que te llegan los fallos**                            | Si no llegan, la prueba no sirve.                                                                                                                                                             | **Tú**: enviar un «Reportar un error» y una sugerencia de prueba y verlos llegar                               |
| 7   | **Recorrerla tú en un móvil real**                                | Hay partes comprobadas solo con tests: el widget, los avisos con la app cerrada y el ahorro de batería de Xiaomi ([pendientes](pendientes.md) D1).                                            | **Tú**, con [pruebas en móvil](pruebas-moviles.md) (al menos las secciones 0 a 5 ter y lo nuevo de la versión) |

Hecho en el repositorio: la página «Probar Hogarín», el aviso de versión nueva en la app, la copia
de seguridad cifrada, Reportar un error, Enviar una sugerencia, la política de privacidad y la
página para borrar los datos.

## 2. A quién invitar

- Entre 5 y 12 personas. Mejor variado: alguien que comparta casa, alguien que viva sola, alguien
  que acabe de independizarse, alguien de más de 55 años y, si se puede, alguien que use TalkBack o
  la letra grande.
- Mejor hogares enteros que personas sueltas: el reparto solo se prueba de verdad entre varias.
- Android 10 o superior con el APK. En iPhone, iPad u ordenador, con la versión web desde la página de descarga (en el iPhone, añadida a la pantalla de inicio).

## 3. Mensaje para enviar

> ¡Hola! Estoy haciendo una app para repartir las tareas de casa, Hogarín, y me ayudaría mucho
> que la probaras un par de semanas. Es gratis, sin anuncios y no pide email ni teléfono. Aquí
> tienes cómo instalarla y qué probar: [enlace a …/hogarin/probar/]. Si algo falla o te confunde,
> cuéntamelo desde la app (Ajustes › Ayuda, tutorial y sugerencias). ¡Gracias!

## 4. Durante la prueba

- **Día 1:** confirma que han podido instalarla y crear el hogar. Es donde más se atasca la gente.
- **Día 3–4:** un mensaje corto: «¿Qué tal? ¿Algo raro?». Pregunta por el widget y los avisos.
- **Día 7:** si sale una versión con arreglos, avisa: la app también lo dice al abrirla.
- **Día 14:** pide las respuestas finales (sección 5).
- Apunta cada problema en una hoja con: persona (P1, P2…), qué pasó, en qué versión y gravedad
  (crítica, grave o leve, como en la [prueba moderada](prueba-con-usuarios.md) § 9).

## 5. Preguntas finales

1. ¿La has usado casi todos los días, a veces o casi nunca? ¿Por qué?
2. ¿Qué es lo que más te ha gustado? ¿Y lo que menos?
3. ¿Hubo algo que no encontraste o que no entendiste?
4. ¿Te llegaban los avisos? ¿Usaste el widget?
5. ¿La seguirías usando? ¿Qué haría falta para que la usaran también los demás de tu casa?
6. Cuestionario SUS (las 10 preguntas de la [prueba moderada](prueba-con-usuarios.md) § 7).

## 6. Después

- Los problemas críticos y graves pasan a [pendientes](pendientes.md) con una propuesta de cambio,
  y los leves que se repitan en dos o más personas, también.
- Privacidad: en las notas, P1, P2…; nunca nombres, teléfonos ni datos de su casa.
