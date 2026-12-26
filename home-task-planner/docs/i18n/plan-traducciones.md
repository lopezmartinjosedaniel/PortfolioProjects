# Traducciones — preparación (fase posterior)

Estado a diciembre de 2026: la app está solo en español y los textos están escritos dentro del
código. Este documento mide el trabajo, señala lo difícil y deja las decisiones listas (T1–T8).
**No se ha cambiado nada de la app**: se hará en la fase de traducción, cuando decidas.

## 1. Inventario

`node scripts/inventario-textos.mjs [salida.json]` recorre `app/src` (sin pruebas) con el
compilador de TypeScript y recoge el texto de JSX y las cadenas que parecen frases, más
`novedades.json`, `privacidad.json` y `app.json`. Es una aproximación (se cuela algún texto
interno y se escapa alguno generado), pero da el tamaño real:

| Medida                    | Valor aproximado |
| ------------------------- | ---------------- |
| Textos únicos             | ~2 050           |
| Palabras                  | ~15 800          |
| Apariciones en el código  | ~2 540           |
| Textos con huecos (`{1}`) | ~350             |
| De ellos, con plurales    | ~70              |

Por zona: pantallas (`src/app`) ~1 120 · lógica con textos (`src/domain`) ~560 · componentes
(`src/ui`) ~490 · novedades ~190 · widgets ~50 · sincronización, avisos y resto ~150.

Unas 190 son notas de versión antiguas: basta con traducir las que se enseñan a partir de la
primera versión traducida.

## 2. Lo que no es solo traducir

1. **«Añadir tarea…» entiende español** (`domain/quickAdd.ts`: «cada 3 días en la terraza»,
   «los martes y viernes»). Cada idioma necesita sus patrones y sus pruebas, o se limita a crear
   la tarea con el nombre y se ajusta en «Más opciones».
2. **Fechas, días y meses escritos a mano** (`dates.ts`, `time.ts`, `recurrence.ts`,
   `daySelection.ts`…): pasar a `Intl.DateTimeFormat` y al primer día de la semana de cada país.
3. **Plurales y frases montadas a trozos** (`{1} de {2} {3}`, «quedan 3 tareas»): hay que
   pasarlas a mensajes completos con plurales (formato ICU), porque el orden cambia entre idiomas.
4. **Búsqueda de la ayuda** (`domain/faq.ts`): además de preguntas y respuestas, las palabras
   clave de cada idioma.
5. **Catálogos de tareas y rutinas sugeridas** (bienvenida, sugerencias): nombres de tareas
   propios de cada país, no solo traducidos.
6. **Disfraces y festivos de España** (Reyes, Carnaval): decidir si se mantienen igual en todos
   los idiomas o según el país.
7. **Avisos ya programados y widgets**: se generan con el texto del momento; al cambiar de
   idioma hay que reprogramarlos y repintar los widgets.
8. **Errores del servidor**: el servidor responde en español y `sync/errors.ts` los reconoce por
   el texto; conviene pasar a códigos para no depender del idioma.
9. **La mascota en femenino** («contenta», «preocupada»): decidir cómo se nombra (MA7 del lienzo
   de marketing) antes de traducir.
10. **Textos legales** (política de privacidad, ficha de Play, formulario de datos): necesitan
    revisión humana en cada idioma; son los únicos con valor legal.
11. **Nombre de la app y permisos de Android**: por idioma con `locales` de Expo.

## 3. Cómo se haría (técnica)

- **Idioma**: el del móvil por defecto (`expo-localization`) y, en Android 13+, el selector de
  idioma por app del sistema; además, «Idioma» en Ajustes.
- **Catálogos** por idioma en archivos aparte (`es`, `en`…), con claves estables y mensajes ICU.
- **Una regla de lint** que avise de textos nuevos escritos a mano en pantallas, para que no
  vuelva a crecer la deuda.
- **Pruebas**: que cada clave exista en todos los idiomas, que los huecos coincidan y que las
  pantallas no se corten con textos largos (el alemán y el finés ocupan un 30 % más).

## 4. Decisiones (tomadas en el lienzo 18, 0.80: todas las recomendadas)

| #   | Decisión                         | Opciones                                                                                     | Recomendación                                                                                 |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| T1  | Idiomas                          | Inglés · catalán · gallego · euskera · portugués · francés · italiano · alemán               | **Primero inglés y catalán**; después gallego y euskera (coherente con «español de aquí»)     |
| T2  | Librería                         | Lingui (extrae los textos del código) · i18next (la más conocida) · propia mínima con `Intl` | **Lingui**: saca solo los textos a catálogos y usa ICU; i18next si prefieres lo más extendido |
| T3  | Quién traduce                    | Yo, con revisión de una persona nativa · traductores profesionales · comunidad (Weblate)     | **Yo + revisión nativa** para la app; profesional solo para textos legales                    |
| T4  | Alcance                          | App · avisos y widgets · ficha de Play · página de descarga · privacidad                     | Todo menos privacidad en la primera tanda; privacidad con revisión legal                      |
| T5  | Elegir idioma                    | Solo el del móvil · también en Ajustes                                                       | Los dos                                                                                       |
| T6  | «Añadir tarea…» en otros idiomas | Patrones por idioma · solo nombre y «Más opciones»                                           | Patrones en inglés y catalán (son parecidos); los demás, solo nombre al principio             |
| T7  | Festivos y disfraces             | Iguales en todos los idiomas · según el país del móvil                                       | Según el país, con los de España por defecto                                                  |
| T8  | Cuándo                           | Antes de publicar en Play · después                                                          | **Después**: publicar en español, medir y traducir si hay demanda fuera                       |

## 5. Fases propuestas

1. **Hecho ahora:** inventario automático y este plan.
2. **Base técnica** (sin cambiar lo que se ve): librería, extracción del español a catálogo,
   fechas con `Intl`, plurales ICU, errores del servidor por código y la regla de lint.
3. **Primeros idiomas** (T1), con pruebas de catálogos y capturas con textos largos.
4. **Ficha de Play y página de descarga** en esos idiomas.

## 6. Hecho

- **0.80:** nombres de días y meses en un solo sitio (`domain/dateNames.ts`): español con sus tablas, otros idiomas con Intl. La fecha de la cabecera elige su longitud según el sitio. Siguiente paso, cuando toque (T8: después de publicar): Lingui y catálogos (T2), inglés y catalán (T1).
