# Formulario «Seguridad de los datos» de Google Play

Respuestas para Hogarín 0.82, sacadas del registro de tratamientos de [cumplimiento](../cumplimiento.md).
Si se activan Firebase o Resend, o cambia lo que se guarda, hay que revisarlas.

## Recogida y uso compartido

| Pregunta                                                                      | Respuesta                                                                                           |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| ¿La app recoge o comparte alguno de los tipos de datos de usuario requeridos? | **Sí**                                                                                              |
| ¿Todos los datos se cifran en tránsito?                                       | **Sí** (solo HTTPS)                                                                                 |
| ¿Ofreces una forma de solicitar que se eliminen los datos?                    | **Sí**: desde la app y en `…/hogarin/borrar-datos/`                                                 |
| ¿Se comparten datos con terceros?                                             | **No** (Supabase, Firebase y Resend son proveedores de servicios: Play no lo cuenta como compartir) |

## Tipos de datos

| Categoría de Play                      | Tipo                                   | ¿Se recoge?                                                              | Obligatorio u opcional              | Finalidad                        |
| -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------- | -------------------------------- |
| Información personal                   | Nombre                                 | Sí (el que pone cada persona, puede ser un apodo)                        | Obligatorio para compartir el hogar | Funcionalidad de la app          |
| Información personal                   | Correo electrónico                     | Solo si lo escribe en una sugerencia                                     | Opcional                            | Comunicaciones del desarrollador |
| Información financiera                 | Otra información financiera            | Sí (coste de las compras del hogar)                                      | Opcional                            | Funcionalidad de la app          |
| Actividad en la app                    | Interacciones con la app               | Sí, solo con el permiso de datos de uso                                  | Opcional                            | Analíticas                       |
| Actividad en la app                    | Otro contenido generado por el usuario | Sí (tareas, notas, sugerencias)                                          | Obligatorio                         | Funcionalidad de la app          |
| Mensajes                               | Otros mensajes en la app               | Sí, solo si el hogar enciende los mensajes (0.104)                       | Opcional                            | Funcionalidad de la app          |
| Información y rendimiento de la app    | Registros de fallos y diagnóstico      | Sí, solo con el permiso de datos de uso                                  | Opcional                            | Analíticas                       |
| Identificadores de dispositivo u otros | Identificadores                        | Sí (sesión anónima y token de avisos)                                    | Obligatorio                         | Funcionalidad de la app          |
| Calendario                             | Eventos del calendario                 | **No**: Hogarín escribe en el calendario y no lee, y nada sale del móvil | —                                   | —                                |

No se recogen: ubicación, contactos, fotos (la cámara solo lee el QR y no guarda nada), audio, mensajes, salud, navegación web ni identificadores publicitarios.

## Datos que no salen del móvil

Play no pide declarar lo que se procesa solo en el dispositivo: el calendario, la copia de seguridad local y, en un hogar de una persona sin sincronizar, todo lo demás.

## Permisos que Play revisa

- `READ_CALENDAR` y `WRITE_CALENDAR` (0.81): justificar como «poner las tareas del usuario en su calendario, a petición suya en Ajustes». Se pide solo al activarlo.
- `SCHEDULE_EXACT_ALARM`: avisos a la hora que elige la persona (app de recordatorios).
- `CAMERA`: leer el QR de una invitación.
