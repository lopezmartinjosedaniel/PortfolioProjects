# Especificación funcional — Hogarín (MVP)

_Versión 0.1 · diciembre 2026 · basada en [benchmarking.md](benchmarking.md)._

## 1. Decisiones de producto

| # | Tema | Decisión |
|---|---|---|
| 1 | Modelo de planificación | Híbrido: frecuencia + barra de urgencia. |
| 2 | Próxima ocurrencia | Se calcula desde la fecha en que se completó. |
| 3 | Reparto | Rotación automática por carga real (tiempo × intensidad) + **tareas conjuntas** que hacen los dos. Cambio manual siempre posible. |
| 4 | Esfuerzo | Intensidad 1–3 declarada; la carga se calcula con el tiempo medido (ver §4). |
| 5 | Habitaciones | Obligatorias, con plantillas de tareas. |
| 6 | Fuera del MVP | Compras, gastos, dinero, chat. |
| 7 | Público | **Parejas** que conviven: hogar de 2 miembros. |
| 8 | Vencidas | Se marcan con días de retraso y se pueden aplazar; sin penalización. |
| 9 | Avisos | Aviso diario por tarea, **hora configurable por tarea y por persona**, y **rutinas**. |
| 10 | Ausencias | Vacaciones del hogar y ausencia individual. |
| 11 | Cuentas | **Sin cuenta**; el hogar se comparte por invitación. |
| 12 | Negocio | Gratis. |
| + | Temporizador | Cronómetro por tarea para estadísticas y para ajustar la rotación. |
| + | Sugerencias | Formulario inicial de preferencias y rutina diaria de cada persona, editable después. |

## 2. Conceptos

- **Hogar**: nombre, máximo 2 miembros, estado (activo / vacaciones).
- **Miembro**: nombre, color, dispositivo, preferencias, rutina diaria, ausencias.
- **Habitación**: nombre, tipo (cocina, baño…) para plantillas.
- **Tarea**: título, habitación, frecuencia (días), intensidad 1–3, modo (individual rotativa · individual fija · conjunta), hora de aviso por persona, duración estimada.
- **Ocurrencia**: instancia de una tarea con fecha prevista, responsable(s) y estado (pendiente · hecha · aplazada).
- **Registro**: ocurrencia completada: quién, cuándo, minutos (cronometrados o estimados).
- **Rutina**: lista ordenada de tareas con franja horaria, días de la semana y dueño (persona u hogar).

## 3. Historias de usuario y criterios de aceptación

### M1 · Alta sin cuenta e invitación
**HU1.1** Como primera persona, quiero crear el hogar sin registrarme para empezar en menos de 2 minutos.
- El hogar se crea solo con nombre del hogar y nombre/color propio; no se pide email ni contraseña.
- Se genera un **código de recuperación** que se muestra una vez y se puede consultar en Ajustes.

**HU1.2** Como miembro, quiero invitar a mi pareja con un enlace o QR.
- La invitación es de un solo uso y caduca a las 48 h.
- Con 2 miembros la opción de invitar se oculta.
- Al aceptar, el segundo dispositivo sincroniza tareas, habitaciones y rutinas.

**HU1.3** Como miembro que cambia de móvil, quiero recuperar el hogar.
- Con el código de recuperación, o con una invitación de reingreso generada desde el móvil de la pareja.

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

### M4 · Tareas
**HU4.1** Crear/editar tarea: título, habitación, frecuencia (diaria · semanal · cada X días · mensual), intensidad, modo y avisos.
- Modo **individual rotativa** (por defecto), **individual fija** (siempre la misma persona) o **conjunta** (los dos a la vez).
- Duración estimada inicial según intensidad (10 / 25 / 45 min) hasta tener mediciones.

### M5 · Planificación y vencidas
- «Hoy» muestra vencidas primero y después las de hoy, con barra de urgencia y responsable.
- Marcar como hecha en un toque (con o sin temporizador); deshacer durante 5 s.
- **Aplazar**: +1 día, +3 días o fecha concreta; no suma carga ni penaliza. Las vencidas muestran «hace N días».

### M6 · Reparto y tareas conjuntas
**HU6.1** Como pareja, queremos que las tareas se repartan solas de forma justa.
- Al crear la siguiente ocurrencia se asigna según la regla de rotación (§4).
- Cualquiera puede **reasignar** una ocurrencia o **hacer una tarea ajena**; la carga cuenta para quien la hizo.

**HU6.2** Como pareja, queremos marcar tareas que hacemos juntos.
- Una tarea conjunta aparece en el «Hoy» de los dos con ambos avatares.
- Cualquiera puede iniciar el temporizador o completarla; se registra para los dos.
- Una ocurrencia individual puede convertirse en conjunta al completarla («La hicimos juntos»).

### M7 · Temporizador
**HU7.1** Como persona, quiero cronometrar una tarea para saber cuánto me lleva.
- Iniciar desde la fila de la tarea o su detalle; pausar, reanudar, terminar.
- Sigue contando con la app cerrada (notificación persistente con el tiempo).
- Al terminar: marca la tarea como hecha y guarda los minutos; se pueden corregir antes de guardar.
- Si se olvida, se puede introducir el tiempo a mano al completar.
- Una medición > 3× la mediana de esa tarea se guarda pero no cuenta para la estimación.
- Si se completa sin temporizador se usa la duración estimada.

### M8 · Rutinas
**HU8.1** Como persona, quiero agrupar tareas en rutinas para hacerlas seguidas.
- Rutina = nombre, franja horaria, días de la semana, dueño (yo / pareja / hogar), lista ordenada de tareas.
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
- **Ausencia individual** (fechas): la persona sale de la rotación; sus tareas del hogar se reasignan a la pareja y sus rutinas personales se pausan. La carga se normaliza por días presentes.

### M11 · Estadísticas
- Minutos por persona (semana / mes) y % del reparto.
- Tiempo medio por tarea y por habitación; evolución.
- % de tareas a tiempo, racha del hogar.
- Aviso «reparto desequilibrado» si la diferencia de carga supera el 15 % en 14 días.

## 4. Reglas de cálculo

| Regla | Definición |
|---|---|
| Urgencia | `días desde la última vez / frecuencia_días` (0–100 %; > 100 % = vencida). Congelada en vacaciones. |
| Próxima fecha | `fecha completada + frecuencia_días`. |
| Estado de habitación | `100 % − media(min(urgencia, 100 %))` de sus tareas. |
| Duración estimada | Mediana de las últimas 5 mediciones válidas; sin datos: 10 / 25 / 45 min según intensidad. |
| Carga de un registro | `minutos × factor de intensidad` (1 → 1,0 · 2 → 1,25 · 3 → 1,5). Conjunta: cuenta completa para cada uno. |
| Carga de una persona | Suma de cargas de los últimos 14 días ÷ días presentes × 14. |
| Rotación | Se asigna a quien tenga menos carga y esté disponible. Si la diferencia es < 15 %, se prefiere a quien marcó «me gusta» (o a quien no marcó «prefiero evitar»); empate: quien la hizo hace más tiempo. |
| Puntos mostrados | `round(carga / 10)`. |

## 5. Fuera de alcance (MVP)

Lista de la compra, gastos, recompensas con dinero, chat, hogares de más de 2 miembros, cuentas infantiles, varios hogares por persona.

## 6. Preguntas abiertas

1. En una tarea conjunta, ¿la carga cuenta completa para cada uno (propuesta actual) o se reparte?
2. ¿El temporizador debe proponerse por defecto en tareas largas (intensidad 3) o ser siempre opcional?
3. Sincronización sin cuenta: ¿basta con el código de recuperación o se ofrece copia de seguridad opcional?
4. ¿Límite estricto de 2 miembros o dejar el modelo preparado para más (compañeros de piso) aunque la UI sea para parejas?
