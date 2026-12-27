# Pendientes — Hogarín

Lo acordado y aún sin terminar, en dos listas: **próximas funcionalidades** (lo nuevo que verá quien usa la app) y **deuda técnica** (lo que hay que arreglar, comprobar o rehacer para que lo que ya existe sea más fiable). Al terminar algo se pasa a la [especificación](especificacion-funcional.md) o a la [arquitectura](arquitectura.md) y se quita de aquí.

# Próximas funcionalidades

Por orden de prioridad.

F1 (pedir a otra persona que haga una tarea) está hecha desde la versión 0.8.0: ver HU6.5 en la especificación.
F2 (resumen semanal) está hecha desde la versión 0.9.0: ver HU11.4 en la especificación.

F3 (tareas puntuales) está hecha desde la versión 0.10.0: ver HU4.2 en la especificación.
F4 (modo oscuro) está hecho desde la versión 0.12.0: ver HU12.5 en la especificación y el apartado 8 bis de la arquitectura.

## F5. Ampliaciones a valorar

- ~~Lista de la compra compartida~~: usáis Bring!; desde la 0.11.0 Hogarín la abre (no tiene API pública para leer o escribir la lista).
- ~~Logros suaves del hogar~~: hechos en la 0.15.0 (HU11.5 en la especificación).
- **En reserva (ronda 5 del lienzo, sección 10, sin implementar):** «Gracias» entre personas del hogar (10.2), Mantenimiento por aparato con garantías (10.3) y plan de Limpieza a fondo (10.4). Orden propuesto si se retoman: Gracias, Limpieza a fondo, Mantenimiento.
- **Aplazado:** Premios del hogar (lienzo 8.2).
- ~~**«La hago yo»**~~ y ~~**Hogares sin uso (F8)**~~: hechos en 0.83 (lienzo de UX, secciones 21 y 22).
- **Reparto automático** (lienzo de UX, sección 23): se ajusta solo cada día sin tocar lo de hoy, con carga prevista, intensidad, habitación, tipo de tarea y tiempo total. Decisiones RA1–RA7 pendientes de aprobar. Corrección ya hecha en 0.83: al crear varias tareas a la vez ya no van todas a la misma persona.
- **Tipo de tarea en la ficha** (categorización filtrable): campo «Tipo» con 8 tipos (Limpieza, Cocina, Ropa, Orden, Compras, Exterior y plantas, Mascotas, Mantenimiento) que se pone solo por el título y se cambia en la ficha; filtro en Hoy y Tareas; lo usa el reparto (RA5). Ronda propia.
- **Calendario del móvil:** hecho en la 0.81 (lienzo 20). Más adelante, si se pide: enlace de suscripción para el ordenador (CA1 B) y leer el calendario para avisar de días llenos en Planificar (CA6 B).
- **Marketing:** decisiones B1–B7 y M1–M9 tomadas (todas las recomendadas, 27-12-2026). Borradores de la [ficha de Play](marketing/ficha-play.md) y la [nota de prensa](marketing/nota-de-prensa.md); capturas y gráfico destacado hechos (`marketing/ficha/`); falta comprobar la marca en la OEPM y la EUIPO.
- **Chat del hogar:** decidido en el lienzo 17 (0.79): sin chat propio; Hogarín abre el grupo de WhatsApp, Telegram o Signal del hogar y comparte tareas. **Pendiente:** replantear comentarios en las tareas cuando estén activos los avisos al momento (Firebase), con borrado a los 30 días y lo que pida Play.
- ~~Nueva identidad (logo L3 y mascota M3)~~: aprobada en el lienzo de UX (sección 12) y hecha en la 0.74.

# Deuda técnica

Revisión completa de huecos (0.81): [auditoria-gaps.md](auditoria-gaps.md).

## Configuración manual aplazada

- **Clave de firma propia**: preparados el móvil y las cuentas; faltan crear la clave y los
  secretos de GitHub (ver «3 · Firma del APK» en [seguridad](seguridad.md)).
- Avisos al momento (Firebase) y correo de sugerencias (Resend), opcionales.
- Fase 5 de [cumplimiento](cumplimiento.md), solo si se publica en Play.
- **Traducciones (fase posterior)**: inventario y plan en [i18n/plan-traducciones.md](i18n/plan-traducciones.md); decisiones T1–T8 tomadas en la 0.80: se traduce después de publicar.

## D1. Probar en un móvil real lo que solo tiene tests

El widget «Hoy», las pantallas de la fase 5 (perfil, sugerencias, ausencias, recuperar, copia) y corregir días pasados solo se han comprobado con tests y compilando el APK. Hay que recorrerlos en el móvil, también con la app cerrada (widget y avisos) y en un Xiaomi con ahorro de batería.

## D2. Accesibilidad comprobada

Las etiquetas para lectores de pantalla están puestas, pero nunca se ha probado con TalkBack ni con letra grande. Probar y corregir.

## D3. Restaurar una copia cuando el servidor ya no reconoce el código · hecho en 0.71.0

Si el hogar ya no está en el servidor, se vuelve a crear desde la copia (`restore_household`); si sigue, al unirse con una invitación de «Nuevo móvil» se añade lo que solo tenía la copia. Ver la nota «Restaurar sin código válido» en la especificación. Falta probarlo en un móvil real (D1, prueba 5.87).

## D4. Identidad del móvil tras reinstalar · hecho en 0.18.0

La copia de seguridad de Android guarda la base de datos (con la sesión y una copia del código) y, al reinstalar, la app recupera el hogar sola; si no puede, Hoy lleva a «Recuperar mi hogar». Ver HU1.3. Falta probarlo en un móvil real (D1): Android solo restaura si la copia de Google está activada y ya se hizo una.

## D5. Compatibilidad entre versiones de la app · hecho en 0.9.1

El servidor ya no borra las columnas que una versión antigua no manda, y dice la versión mínima de la app; las apps desde la 0.9.1 avisan si son más antiguas. Las anteriores a la 0.9.1 no saben leer ese aviso: conviene que los dos móviles se actualicen a la vez.

## D6. Migraciones del servidor a mano · hecho (CI, después de la 0.24.0)

La app comprueba el servidor (`schema_status()`, 0.8.1) y, con el secreto `SUPABASE_DB_URL` en GitHub, la CI aplica sola las migraciones que falten antes de publicar el APK (`supabase/aplicar.sh`). Ver «Migraciones automáticas» en `app/README.md`.

## D7. Iconos y pantalla de arranque propios · hecho en 0.11.1

Casa con ✓ sobre el verde de la app; el origen está en `design/icono`.

## D8. Rendimiento con mucho historial · hecho en 0.71.0

Medido con tres años de datos (`app/src/db/__tests__/rendimiento.test.ts`, que avisa si algo vuelve a recorrer todo el historial). Ver la nota «Mucho historial» en la especificación. Falta notarlo en un móvil real con datos de verdad (D1).
