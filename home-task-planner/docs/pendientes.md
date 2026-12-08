# Pendientes — Hogarín

Lo acordado y aún sin terminar, en dos listas: **próximas funcionalidades** (lo nuevo que verá quien usa la app) y **deuda técnica** (lo que hay que arreglar, comprobar o rehacer para que lo que ya existe sea más fiable). Al terminar algo se pasa a la [especificación](especificacion-funcional.md) o a la [arquitectura](arquitectura.md) y se quita de aquí.

# Próximas funcionalidades

Por orden de prioridad.

F1 (pedir a otra persona que haga una tarea) está hecha desde la versión 0.8.0: ver HU6.5 en la especificación.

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
