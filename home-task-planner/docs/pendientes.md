# Pendientes — Hogarín

Lista de mejoras acordadas y aún sin hacer, por orden aproximado de prioridad. Al empezar una, se pasa a la [especificación](especificacion-funcional.md) y se quita de aquí.

## 1. Pedir a otra persona que haga una de tus tareas

**Historia (HU6.5).** Como persona del hogar, quiero pedir a otra que haga una tarea que me toca, para repartir mejor cuando no puedo, sin cambiar el reparto sin que la otra persona lo sepa.

**Reglas**

- Se pide desde una tarea propia (no conjunta): «Pedir a otra persona».
- A quién se le pide:
  - si en el hogar hay **2 personas**, a la otra;
  - si hay **más de 2**, a la que tenga **menor carga restante** (los minutos de lo que ya tiene asignado y pendiente). En empate, a la que lleve menos carga en los últimos 14 días.
- Quien la recibe ve la petición (en Hoy y con un aviso) y puede **aceptar** o **rechazar**.
  - **Acepta**: la tarea pasa a ser suya, como una reasignación a mano: le toca hasta que se complete y después vuelve a la rotación normal.
  - **Rechaza**: la tarea queda **pendiente del hogar** (sin responsable): la ve todo el mundo en Hoy, y la hace quien pueda.
- Mientras la petición espera, la tarea sigue siendo de quien la pidió. Así no se queda sin hacer si nadie responde.
- Quien pidió puede **cancelar** la petición mientras espera.
- Una tarea solo tiene una petición abierta a la vez.

**Criterios de aceptación**

- Con 2 personas, la petición va siempre a la otra; con 3 o más, a la de menor carga restante, y la pantalla dice a quién se va a pedir antes de enviarla.
- La petición llega al otro móvil (sincronización y aviso) y se puede aceptar o rechazar desde Hoy.
- Al aceptar, la tarea aparece como suya en los dos móviles; al rechazar, aparece sin responsable («pendiente del hogar») en los dos.
- Si la tarea se completa antes de que se responda, la petición se cierra sola.
- Deshacer o cancelar deja la tarea como estaba antes de pedirla.

**Dudas por cerrar**

- Si nadie responde en un plazo (p. ej. 24 h), ¿la petición caduca y la tarea sigue siendo de quien la pidió, o pasa a pendiente del hogar?
- ¿Las peticiones rechazadas cuentan en alguna estadística (p. ej. «peticiones aceptadas»)?

**Técnico (borrador).** Tabla sincronizada `task_requests` (`task_id`, `from_member_id`, `to_member_id`, `status`: open · accepted · declined · cancelled, `responded_at`). En el servidor, la tabla nueva entra en `synced_tables()` con su migración. La carga restante sale de `domain/forecast.ts` o de las tareas pendientes asignadas.

## 2. Resumen semanal

Notificación el domingo por la tarde con lo que hizo cada persona, el reparto de la semana y lo previsto para la siguiente.

## 3. Tareas puntuales

Tareas que se hacen una sola vez («Llamar al fontanero»), con fecha opcional y aviso; al completarlas desaparecen.

## 4. Modo oscuro

La app sigue el tema del sistema; la paleta de personas y de la vista mes se comprueba también en oscuro.

## 5. Iconos y pantalla de arranque propios

Sustituir los de Expo por unos de Hogarín.

## 6. Accesibilidad comprobada

Probar con TalkBack y con letra grande en un móvil real y corregir lo que falle.

## 7. Ampliaciones a valorar

- Lista de la compra compartida.
- Logros suaves del hogar (rachas «al día»), sin ranking entre personas.
