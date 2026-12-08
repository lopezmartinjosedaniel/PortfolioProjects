# Pendientes — Hogarín

Lo acordado y aún sin terminar, en dos listas: **próximas funcionalidades** (lo nuevo que verá quien usa la app) y **deuda técnica** (lo que hay que arreglar, comprobar o rehacer para que lo que ya existe sea más fiable). Al terminar algo se pasa a la [especificación](especificacion-funcional.md) o a la [arquitectura](arquitectura.md) y se quita de aquí.

# Próximas funcionalidades

Por orden de prioridad.

## F1. Pedir a otra persona que haga una de tus tareas · en curso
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

**Decisiones**

- Si nadie responde en un plazo (p. ej. 24 h), ¿la petición caduca y la tarea sigue siendo de quien la pidió, o pasa a pendiente del hogar?
- ~~¿Caduca?~~ Sí: a las 24 h sin respuesta caduca y la tarea pasa a pendiente del hogar.
- ~~¿Estadísticas?~~ Sí: pedidas, aceptadas, rechazadas y caducadas por persona.
- Además: un área de **peticiones y avisos** con un indicador cuando hay algo nuevo.

**Técnico (borrador).** Tabla sincronizada `task_requests` (`task_id`, `from_member_id`, `to_member_id`, `status`: open · accepted · declined · cancelled, `responded_at`). En el servidor, la tabla nueva entra en `synced_tables()` con su migración. La carga restante sale de `domain/forecast.ts` o de las tareas pendientes asignadas.

## F2. Resumen semanal

Notificación el domingo por la tarde con lo que hizo cada persona, el reparto de la semana y lo previsto para la siguiente.

## F3. Tareas puntuales

Tareas que se hacen una sola vez («Llamar al fontanero»), con fecha opcional y aviso; al completarlas desaparecen.

## F4. Modo oscuro

La app sigue el tema del sistema; la paleta de personas y de la vista mes se comprueba también en oscuro.

## F5. Ampliaciones a valorar

- Lista de la compra compartida.
- Logros suaves del hogar (rachas «al día»), sin ranking entre personas.

# Deuda técnica

## D1. Probar en un móvil real lo que solo tiene tests

El widget «Hoy», las pantallas de la fase 5 (perfil, sugerencias, ausencias, recuperar, copia) y corregir días pasados solo se han comprobado con tests y compilando el APK. Hay que recorrerlos en el móvil, también con la app cerrada (widget y avisos) y en un Xiaomi con ahorro de batería.

## D2. Accesibilidad comprobada

Las etiquetas para lectores de pantalla están puestas, pero nunca se ha probado con TalkBack ni con letra grande. Probar y corregir.

## D3. Restaurar una copia cuando el servidor ya no reconoce el código

Hoy los datos de la copia se ponen, pero ese móvil no puede volver a sincronizar ese hogar (avisa y pide una invitación de «Nuevo móvil»). Mejor: que la restauración se pueda ligar al hogar del servidor sin perder lo de la copia.

## D4. Identidad del móvil tras reinstalar

Al desinstalar se pierden la sesión anónima y el código guardado en el móvil, y hay que recuperar con el código a mano. Valorar la copia de seguridad de Android (Auto Backup) para la sesión, o detectar la situación y llevar directamente a «Recuperar mi hogar».

## D5. Compatibilidad entre versiones de la app

Dos móviles con versiones distintas pueden pisarse columnas nuevas (la versión antigua sube la fila sin ellas). Añadir al servidor una versión mínima de la app y avisar en el móvil desactualizado de que hay que instalar el APK nuevo.

## D6. Migraciones del servidor a mano

Cada versión que cambia el servidor obliga a pegar un archivo en el SQL Editor, y olvidarlo rompe la sincronización. Opciones: que la CI aplique las migraciones con la CLI de Supabase y un secreto del repositorio, o que la app compruebe la versión del esquema y diga qué archivo falta.

## D7. Iconos y pantalla de arranque propios

Siguen los de Expo por defecto.

## D8. Rendimiento con mucho historial

Estadísticas, calendario y carga se calculan en el móvil leyendo todos los registros del rango. Medir con un año de datos y, si hace falta, añadir índices o resúmenes.
