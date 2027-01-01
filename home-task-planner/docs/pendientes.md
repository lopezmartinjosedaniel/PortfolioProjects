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
- ~~«Gracias» entre personas del hogar~~ (lienzo 10.2): hecho en la 0.92.
- ~~Limpieza a fondo (10.4) y días llenos (CA6 B)~~: hechos en la 0.97 (lienzo 32). ~~Mantenimiento por aparato con garantías (10.3)~~: hecho en la 0.98, con la frecuencia real (lienzo 33, FR).
- **Descartado (28-12-2026):** Premios del hogar (lienzo 8.2: choca con la crítica a «llevar la cuenta» en pareja) y enlace de suscripción al calendario para el ordenador (CA1 B: publicaría las tareas en un enlace de internet).
- ~~Quejas de apps parecidas, rondas 2 a 4~~ (lienzo 28–31): hechas en 0.92–0.95 (mi orden, recuperar, varias, gracias, duración a mano, temporada y pausa, tope diario, accesos del icono, avisos por tipo, importar, imprimir, silenciar y bajar el ritmo).
- ~~Varios dispositivos por persona~~ (lienzo 35, MD1 A): hecho en la 0.111, con su revisión de seguridad (decimoctava fase).
- ~~Tablet, web e iPhone con la web~~ (lienzo 53, PL1–PL6): hechos en la 0.110, 0.112 y 0.113. Los avisos web (PL7 A) están en la 0.114; para que lleguen hace falta crear las claves VAPID (`node scripts/vapid.mjs`), guardar la pública como variable `VAPID_PUBLIC_KEY` del repositorio y las dos como secretos de la función «avisar», y desplegarla. Queda la **app nativa de iOS en TestFlight** cuando haya quien la pruebe (cuenta de Apple, 99 $ al año; ya compila en la CI).
- **Revisión de sesgos** (lienzo 36, 29-12-2026): hecha. En 0.100, SB3, SB4, SB7 y SB8; en 0.101, SB1 («En común», «La hacemos a la vez»), SB2 (contador de personas y mascotas en la bienvenida), SB5 (festivos del calendario del móvil o del país y fiestas opcionales, sin las judías y con el Orgullo todo junio), SB6 («Quién puede hacerla») e IC1–IC2 (icono de la app en fiestas). Queda por comprobar en un móvil real que el cambio de icono funciona en los lanzadores más comunes (5.123.7) y revisar cada año las fechas lunares de `domain/festive.ts` (tabla hasta 2036).
- ~~Reportar un error~~ (lienzo 35, RE1–RE5): hecho en la 0.100.
- ~~Quejas de apps parecidas, ronda 5~~ (lienzo 34): hecha en la 0.99 (lo que no se ve, modo calma y cómo repartimos; el porcentaje lo cambia cualquiera del hogar, QE4 B).
- ~~**«La hago yo»**~~ y ~~**Hogares sin uso (F8)**~~: hechos en 0.83 (lienzo de UX, secciones 21 y 22).
- ~~**Reparto automático**~~ (lienzo de UX, sección 23): hecho en 0.84 (RA1–RA4, RA6, RA7). El tipo de tarea (RA5) está en 0.85.
- ~~**Tipo de tarea en la ficha**~~ (categorización filtrable): hecho en 0.85.
- ~~**Revisión de todo lo que afecta al reparto**~~ (lienzo de UX, sección 24): RV1–RV7 hechas en 0.86. El horizonte único quedó en 7 días hechos + 7 por delante (con 14 hechos, la simulación repartía peor).
- **Disfraces, segunda vuelta** (lienzos de UX 44.5–44.7 y 50.1–50.3): hecha entre la 0.105 y la 0.105.4 (EN1–EN3, IC5, WG1 y widgets rehechos). Queda probarla en un móvil real (pruebas 5.136–5.140).
- **Calendario del móvil:** hecho en la 0.81 (lienzo 20). Días llenos (CA6 B), hecho en la 0.97; el enlace para el ordenador (CA1 B), descartado.
- **Marketing:** decisiones B1–B7 y M1–M9 tomadas (todas las recomendadas, 27-12-2026). Borradores de la [ficha de Play](marketing/ficha-play.md) y la [nota de prensa](marketing/nota-de-prensa.md); capturas y gráfico destacado hechos (`marketing/ficha/`). Búsqueda previa de la marca hecha (28-12-2026, ver [identidad de marca](marketing/identidad-de-marca.md)); falta la consulta oficial en la OEPM y la EUIPO (gratuita, a mano).
- **Chat del hogar:** decidido en el lienzo 17 (0.79): sin chat propio; Hogarín abre el grupo de WhatsApp, Telegram o Signal del hogar y comparte tareas. **Pendiente:** replantear comentarios en las tareas cuando estén activos los avisos al momento (Firebase), con borrado a los 30 días y lo que pida Play.
- ~~Nueva identidad (logo L3 y mascota M3)~~: aprobada en el lienzo de UX (sección 12) y hecha en la 0.74.

# Deuda técnica

Revisión completa de huecos (0.81): [auditoria-gaps.md](auditoria-gaps.md).

## Configuración manual aplazada

- **Clave de firma propia**: preparados el móvil y las cuentas; faltan crear la clave y los
  secretos de GitHub (ver «3 · Firma del APK» en [seguridad](seguridad.md)).
- Avisos al momento (Firebase) y correo de sugerencias (Resend), opcionales.
- Monitorización (0.105): secretos `SONAR_TOKEN` y `SUPABASE_ACCESS_TOKEN` (ver
  [monitorización](monitorizacion.md)).
- Fase 5 de [cumplimiento](cumplimiento.md), solo si se publica en Play.
- **Traducciones (fase posterior)**: inventario y plan en [i18n/plan-traducciones.md](i18n/plan-traducciones.md); decisiones T1–T8 tomadas en la 0.80: se traduce después de publicar.

## D1. Probar en un móvil real lo que solo tiene tests

El widget «Hoy», las pantallas de la fase 5 (perfil, sugerencias, ausencias, recuperar, copia) y corregir días pasados solo se han comprobado con tests y compilando el APK. Hay que recorrerlos en el móvil, también con la app cerrada (widget y avisos) y en un Xiaomi con ahorro de batería.

## D2. Accesibilidad comprobada

Las etiquetas para lectores de pantalla están puestas, pero nunca se ha probado con TalkBack ni con letra grande. Probar y corregir. Desde la 0.95.1, una prueba automática (`ui/__tests__/a11yScan.test.ts`) comprueba que todo lo que se pulsa tiene rol y, si no tiene texto, etiqueta; el contraste de los colores ya lo comprobaba `contrast.test.ts`. Falta la prueba en el móvil.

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
