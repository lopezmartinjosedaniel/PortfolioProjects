# Diseño UX — Hogarín

_Versión del producto: 0.105.2 · diciembre de 2026._

La definición UX vive en el **lienzo de diseño** (interactivo, con demos jugables):
**[Hogarín · Definición UX](https://claude.ai/artifact/9vFTPMRhUR5PdZ8ccNtVHi)**. Esta carpeta
guarda una **copia estática** de todos sus tableros (`tableros/`) y el resumen de lo que
contienen, para leerla sin abrir el lienzo.

> Proceso: cada cambio de diseño pasa por benchmark → propuesta o demo en el lienzo →
> aprobación → implementación. El estado de cada tablero va en su título (implementado,
> aprobado, propuesta, investigación, aplazado).

## 1. Personas

| Persona                            | Quiere                                                               | Le frustra                                                                      | Hogarín le da                                                            |
| ---------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Dani y María · pareja que trabaja  | Reparto justo sin discutirlo; saber qué toca al llegar.              | Que una sola persona lleve la cuenta de todo; listas que nadie mira.            | Reparto por turnos y esfuerzo, peticiones, widget, aviso de la mañana.   |
| Lucía y Marcos · familia con niños | Coordinar a 4 entre las dos personas adultas; que los peques ayuden. | Que la organización recaiga en una sola persona; las tareas grandes se olvidan. | Persona sin móvil, «Tengo X minutos», tareas pesadas espaciadas, logros. |
| Álex · piso compartido             | Turnos claros de baño, cocina y basura; gastos.                      | Roces por quién hizo qué.                                                       | Quién lo hizo visible, «Lo urgente», gastos, avisos sin culpa.           |

## 2. Principios

1. **Hoy primero**: abrir la app y saber qué toca en 2 segundos.
2. **Un toque**: marcar con un toque o un gesto; deshacer siempre.
3. **Justo y visible**: el reparto se ve y se corrige solo.
4. **Sin culpa**: lo vencido se aplaza o se pide; nada de rojos agresivos.
5. **Privado por defecto**: datos en el móvil; servidor solo para compartir.
6. **Para todos**: 48 dp, contraste 4,5:1, TalkBack, letra grande, sin animaciones si se pide.
7. **Compacto**: títulos en una línea, poco relleno, el detalle plegado.

## 3. Arquitectura de información

Cinco pestañas fijas — **Hoy · Calendario · Rutinas · Casa · Hogar** — con pantallas
secundarias en pila y acciones rápidas en hojas inferiores. Entradas globales: lupa (buscar),
campana (peticiones) y «Añadir» flotante en Hoy. Entradas externas: widgets, avisos, enlace de
invitación y accesos directos. Mapa completo en el tablero 2.1.

## 4. User journeys

| #   | Journey              | Persona | Disparador                 | Pasos                                                                      | Métrica                         |
| --- | -------------------- | ------- | -------------------------- | -------------------------------------------------------------------------- | ------------------------------- |
| 1   | Primera vez          | Todas   | Instala la app             | Bienvenida 5 pasos → tutorial corto → Primeros pasos → primera tarea hecha | Marca 1 tarea el día 0          |
| 2   | Día a día            | Dani    | Aviso o widget             | Hoy → marcar hecha → celebración → widget al día                           | Tareas hechas al día            |
| 3   | Algo se queda atrás  | Lucía   | Tarea vencida              | Vencidas → aplazar · quitar de hoy · pedir → Lo urgente → al día           | % a tiempo                      |
| 4   | Compartir la casa    | Álex    | Quiere repartir            | Invitar → se une → turnos automáticos → peticiones → reparto de la semana  | Hogares con 2+ activos          |
| 5   | Planificar la semana | María   | Visitas / domingo          | Calendario → planificar → Visitas en casa → Tengo X minutos                | Visitas preparadas a tiempo     |
| 6   | Revisar y celebrar   | Pareja  | Resumen del domingo        | Resumen → Estadísticas → reparto por esfuerzo → Tu año en casa → compartir | Abre el resumen                 |
| 7   | Mis datos            | Todas   | Quiere saber qué se guarda | Ajustes → Privacidad → exportar → borrar                                   | Solicitudes resueltas en la app |

Desde la 0.70, los funnels del panel de análisis de uso miden los journeys 1, 4 y los avisos.

## 5. Sistema de diseño

| Token         | Claro     | Oscuro    |
| ------------- | --------- | --------- |
| primary       | `#2E7D5B` | `#6FCB9F` |
| background    | `#FBF8F2` | `#101412` |
| surface       | `#FFFFFF` | `#1A1F1D` |
| raised        | `#FFFFFF` | `#232A27` |
| ink           | `#1C2321` | `#E8ECEA` |
| textSecondary | `#5B6661` | `#AEB8B3` |
| heroBg        | `#1F5A41` | `#1E3A2E` |
| warningText   | `#8A4B08` | `#F3C66B` |

- **Tipografía**: Nunito 800/900 en títulos; letra del sistema en el texto (15, secundario 13,
  etiquetas 12). Títulos hasta ×1,5 con la letra del móvil y siempre en una línea.
- **Espacio**: 4 · 8 · 12 · 16 · 20 · 28; pantallas con margen 16 y separación 12; tarjetas con
  relleno 12. **Radios**: 10 · 14 · 16 · 20 · píldora.
- **Componentes**: Button, Chip, Segmented, Card, ListGroup/ListRow, TaskRow, BottomSheet,
  TipCard, Disclosure, ProgressRing, StackedBar, InsightsCard, Snackbar con deshacer.
- **Marca**: logo L2, paleta cálida, mascota Hogarín («A · Suave 3D») con 7 expresiones y
  disfraces. Fuente de verdad en código: `app/src/ui/theme.ts`.

## 6. Accesibilidad

WCAG 2.1 AA: contraste comprobado en tests en los tres temas, objetivos de 48 dp, etiquetas para
TalkBack, forma además de color («!» en vencidas), letra grande sin cortes, «Quitar animaciones»
respetado. Auditoría: [`docs/auditoria-accesibilidad.md`](../../auditoria-accesibilidad.md).

## 7. Investigación

Benchmarks del lienzo (sección 7) y en el repositorio:
[`docs/benchmarking.md`](../../benchmarking.md), [`docs/benchmark-ux.md`](../../benchmark-ux.md),
[`docs/prueba-con-usuarios.md`](../../prueba-con-usuarios.md).

## 8. Tableros

Copia estática del lienzo **hasta la sección 9 (versión 0.70)**. Las demos interactivas se ven
aquí en su estado inicial; en el lienzo se pueden jugar.

Las secciones 10 a 45 están solo en el lienzo, con su estado en el título: 10 · Ronda 5: funciones nuevas; 11 · Avisos e integración con Android; 12 · Logo L3 y mascota M3; 13–14 · Animaciones; 15 · Tareas más compactas; 16 · Gestos en los avisos; 17 · Chat del hogar; 18 · Fecha de la cabecera e idiomas; 19 · Tareas encadenadas; 20 · Calendario del móvil; 21 · «La hago yo»; 22 · Hogares sin uso; 23 · Reparto automático; 24 · Todo lo que afecta al reparto; 25 · Avisos con la pantalla bloqueada; 26, 28, 30, 31 y 34 · Quejas de apps parecidas; 27 · Licencias y pantallas anchas; 29 · Duración estimada; 32 · Limpieza a fondo, mantenimiento y días llenos; 33 · Frecuencia real, ausencias por horas y Hogar; 35 · Reportar un error y varios dispositivos; 36 · Revisión de sesgos; 37 · Editar sin «Más opciones»; 38 · Priorizar en Hoy; 39 · Totales en Semana; 40 · Varias personas pagan; 41 · Herramientas de Casa; 42 · Lo escondido en el resto de la app; 43 · Mensajes del hogar; 44 · Disfraces, iconos y días internacionales; 45 · Guías de tareas.

### 0 · Índice

**0.1 · Índice y estados**

![0.1 · Índice y estados](tableros/0.1-indice.jpg)

### 1 · Contexto

**1.1 · Personas, principios y métricas**

![1.1 · Personas, principios y métricas](tableros/1.1-contexto.jpg)

### 2 · Arquitectura de información

**2.1 · Mapa de navegación**

![2.1 · Mapa de navegación](tableros/2.1-arquitectura.jpg)

### 3 · User journeys

**3.1 · Journeys principales**

![3.1 · Journeys principales](tableros/3.1-journeys.jpg)

### 4 · Pantallas y flujos

**4.1 · Hoy y Habitaciones (implementado)**

![4.1 · Hoy y Habitaciones (implementado)](tableros/4.1-pantallas.jpg)

**4.2 · Hoy y Habitaciones compactas (implementado)**

![4.2 · Hoy y Habitaciones compactas (implementado)](tableros/4.2-hoycompacto.jpg)

**4.3 · Calendario, Rutinas, Hogar y Tarea (implementado)**

![4.3 · Calendario, Rutinas, Hogar y Tarea (implementado)](tableros/4.3-restoapp.jpg)

**4.4 · Bienvenida en 4 pasos (implementado · 0.69)**

![4.4 · Bienvenida en 4 pasos (implementado · 0.69)](tableros/4.4-demobienvenida.jpg)

**4.5 · Primeros pasos en Hoy (implementado · 0.69)**

![4.5 · Primeros pasos en Hoy (implementado · 0.69)](tableros/4.5-demoprimerospasos.jpg)

**4.6 · Estadísticas (implementado · 0.68)**

![4.6 · Estadísticas (implementado · 0.68)](tableros/4.6-demostats.jpg)

**4.7 · Tu año en casa (implementado · 0.68)**

![4.7 · Tu año en casa (implementado · 0.68)](tableros/4.7-demoanual.jpg)

**4.8 · Privacidad y tus datos (implementado · 0.66)**

![4.8 · Privacidad y tus datos (implementado · 0.66)](tableros/4.8-privacidad.jpg)

**4.9 · Tengo X minutos (implementado)**

![4.9 · Tengo X minutos (implementado)](tableros/4.9-demominutos.jpg)

**4.10 · Visitas en casa (implementado)**

![4.10 · Visitas en casa (implementado)](tableros/4.10-demovisitas.jpg)

**4.11 · Nota en la tarea y accesos directos (implementado)**

![4.11 · Nota en la tarea y accesos directos (implementado)](tableros/4.11-detalles3.jpg)

### 5 · Sistema de diseño

**5.1 · Tokens y componentes**

![5.1 · Tokens y componentes](tableros/5.1-sistema.jpg)

**5.2 · Marca y logo**

![5.2 · Marca y logo](tableros/5.2-marca.jpg)

**5.3 · Mascota Hogarín**

![5.3 · Mascota Hogarín](tableros/5.3-mascota.jpg)

**5.4 · Widgets**

![5.4 · Widgets](tableros/5.4-widgets.jpg)

**5.5 · Temas: oscuro, negro puro y letra grande (0.67)**

![5.5 · Temas: oscuro, negro puro y letra grande (0.67)](tableros/5.5-demooscuro.jpg)

### 6 · Accesibilidad

**6.1 · Diagnóstico de accesibilidad y modo oscuro**

![6.1 · Diagnóstico de accesibilidad y modo oscuro](tableros/6.1-benchmark4.jpg)

### 7 · Investigación (benchmarks)

**7.1 · Benchmark UX/UI inicial**

![7.1 · Benchmark UX/UI inicial](tableros/7.1-main.jpg)

**7.2 · Benchmark de toda la app**

![7.2 · Benchmark de toda la app](tableros/7.2-benchmark2.jpg)

**7.3 · Benchmark de funciones**

![7.3 · Benchmark de funciones](tableros/7.3-benchmark3.jpg)

**7.4 · Benchmark de estadísticas**

![7.4 · Benchmark de estadísticas](tableros/7.4-benchmark5.jpg)

**7.5 · Benchmark de primera vez**

![7.5 · Benchmark de primera vez](tableros/7.5-benchmark6.jpg)

### 8 · Decisiones y backlog

**8.1 · Registro de decisiones y backlog**

![8.1 · Registro de decisiones y backlog](tableros/8.1-decisiones.jpg)

**8.2 · Premios del hogar (aplazado)**

![8.2 · Premios del hogar (aplazado)](tableros/8.2-demopremios.jpg)

### 9 · Análisis de uso

**9.1 · Benchmark, datos y privacidad (implementado · 0.70)**

![9.1 · Benchmark, datos y privacidad (implementado · 0.70)](tableros/9.1-analisisbench.jpg)

**9.2 · Demo: panel de análisis de uso (implementado · 0.70)**

![9.2 · Demo: panel de análisis de uso (implementado · 0.70)](tableros/9.2-demoanalisis.jpg)

### 10 · Rondas 0.78–0.81 (secciones 16–20 del lienzo)

**16 · Avisos con gestos (0.78)**

![16.1 · Benchmark](tableros/16.1-benchmarkavisos.jpg)

![16.2 · Demo](tableros/16.2-demoavisos.jpg)

![16.3 · Decisiones (aprobadas)](tableros/16.3-decisionesavisos.jpg)

**17 · Grupo del hogar (0.79)**

![17.1 · Benchmark](tableros/17.1-benchmarkchat.jpg)

![17.2 · Demo](tableros/17.2-demochat.jpg)

![17.3 · Decisiones (aprobadas)](tableros/17.3-decisioneschat.jpg)

**18 · Fecha de la cabecera (0.80)**

![18.1 · Benchmark](tableros/18.1-benchmarkcabecera.jpg)

![18.2 · Demo](tableros/18.2-democabecera.jpg)

![18.3 · Decisiones (aprobadas)](tableros/18.3-decisionescabecera.jpg)

**19 · Tareas encadenadas (0.80)**

![19.1 · Benchmark](tableros/19.1-benchmarkencadenadas.jpg)

![19.2 · Demo](tableros/19.2-demoencadenadas.jpg)

![19.3 · Decisiones (aprobadas)](tableros/19.3-decisionesencadenadas.jpg)

**20 · Calendario del móvil (0.81)**

![20.1 · Benchmark](tableros/20.1-benchmarkcalendario.jpg)

![20.2 · Demo](tableros/20.2-democalendario.jpg)

![20.3 · Decisiones (aprobadas)](tableros/20.3-decisionescalendario.jpg)
