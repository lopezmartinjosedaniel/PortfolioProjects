# Auditoría de accesibilidad (0.42.0)

Propuesta 16 del [benchmark de UX](benchmark-ux.md): TalkBack y contraste, en tema claro y oscuro.
Esta auditoría se hizo sobre el código (revisión estática y pruebas automáticas). Lo que solo se
comprueba con el móvil está en [pruebas-moviles.md](pruebas-moviles.md) (5.53 y 5.54).

## Método

- **Contraste**: WCAG 2.1 AA. Texto ≥ 4,5:1 sobre su fondo; casillas, puntos de estado, barras de
  urgencia y otras marcas que dan información ≥ 3:1 sobre la tarjeta. Se comprueba cada par de
  la paleta en los dos temas con `src/ui/__tests__/contrast.test.ts`, así que un color nuevo que
  no llegue rompe las pruebas.
- **TalkBack**: búsqueda en todas las pantallas de elementos tocables sin rol o sin etiqueta,
  interruptores y campos sin etiqueta, textos de menos de 12 px, emojis leídos tal cual,
  objetivos táctiles de menos de 48 dp (contando `hitSlop`) y escalado de texto desactivado.
  Después, lectura a mano de lo que anuncian las filas de Hoy, Habitaciones y Buscar.

## Hallazgos y cambios

| #   | Dónde                                    | Problema                                                                     | Cambio                                                                                       |
| --- | ---------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1   | «Ambos» (insignia, gráficos)             | Blanco sobre ámbar `#E3A33B`: 2,2:1                                          | Ámbar oscuro `#A15C00` (5,2:1), en los dos temas                                             |
| 2   | Personas: rosa `#D946A8`                 | Inicial en blanco: 3,9:1                                                     | `#B8318A` (5,5:1); los hogares con el rosa antiguo lo ven ya con el nuevo                    |
| 3   | Casillas sin marcar (tema claro)         | Borde `#9AA49F` sobre blanco: 2,6:1                                          | `#7D8883` (3,7:1)                                                                            |
| 4   | Punto «pendiente» del widget (claro)     | `#E8A317`: 2,2:1                                                             | `#B87A00` (3,6:1)                                                                            |
| 5   | Urgencia media (claro)                   | `#E3A33B`: 2,2:1                                                             | `#B7791F` (3,6:1)                                                                            |
| 6   | Vacaciones en el calendario (claro)      | `#8E9BAA`: 2,8:1                                                             | `#7A8796` (3,7:1)                                                                            |
| 7   | Filas de tareas                          | TalkBack solo decía «Ver …»: ni si está vencida, ni habitación, pasos o nota | Lee «Nombre. Vencida hace 2 días, Baño. 1 de 3 pasos. Nota», con «unos 45 min» en vez de «~» |
| 8   | Barras de progreso                       | Sin rol ni valor                                                             | `progressbar` con el porcentaje                                                              |
| 9   | Fondo de las hojas y del menú de Hogarín | «Cerrar» sin rol                                                             | Rol de botón                                                                                 |
| 10  | Cabeceras plegables de Hoy               | 32 dp de alto                                                                | 48 dp contando el margen táctil                                                              |
| 11  | Filtros de Hoy                           | 44 dp                                                                        | 48 dp                                                                                        |
| 12  | Preguntas de Ayuda                       | 32 dp                                                                        | 48 dp                                                                                        |
| 13  | Racha («🔥») y aviso de reparto («⚠»)    | TalkBack leía el nombre del emoji                                            | Etiqueta en palabras; el aviso es una cabecera                                               |
| 14  | Niveles de logros (★☆)                   | «3 niveles» sin saber de cuántos                                             | «3 de 5 niveles»                                                                             |

## Lo que ya estaba bien

- Ningún texto por debajo de 12 px ni con el escalado de letra desactivado.
- Todos los interruptores, campos de texto y botones de icono tienen etiqueta.
- El tema oscuro pasa todos los pares de texto, incluidos los avisos con deshacer y el temporizador.
- Las filas tienen acciones de TalkBack (marcar, aplazar, cronometrar), y los avisos con deshacer
  y el número de resultados de Buscar se anuncian solos.
- El confeti y las animaciones del menú de Hogarín respetan «Quitar animaciones», y TalkBack no
  lee el confeti.

## Pendiente (solo en el móvil)

- Recorrer con TalkBack las 10 pantallas más usadas (Hoy, Habitaciones, una habitación, la ficha,
  Nueva tarea, Calendario, Rutinas, Hogar, Buscar, Ajustes) en los dos temas, con la letra al
  máximo, siguiendo 5.53 y 5.54.
- Si sale algo, se apunta aquí con el mismo formato.
