# Huecos funcionales y técnicos (revisión de la 0.81, 27-12-2026)

Recorrido de la documentación (`especificacion-funcional`, `arquitectura`, `pendientes`,
`seguridad`, `cumplimiento`, `auditoria-accesibilidad`, `prueba-con-usuarios`, `producto/`) contrastado
con el código. Gravedad: **Alta** (bloquea publicar o arriesga datos), **Media** (falla en uso
real), **Baja** (pulido o documentación).

## 1. Bloquean la publicación

| #   | Hueco                                                                                                                                                                                                                                           | Gravedad | Quién       | Evidencia                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------- | ------------------------------ |
| P1  | El APK se firma con la clave de pruebas pública de la plantilla                                                                                                                                                                                 | Alta     | Tú (manual) | `seguridad.md` riesgo 3        |
| P2  | **Preparado en 0.82 lo que no necesita cuentas** (páginas, formulario, brechas: `docs/publicacion/`). Fase 5 de cumplimiento: región UE de Supabase y DPA, URL pública de privacidad y de borrado, formulario de Play, procedimiento de brechas | Alta     | Tú + yo     | `cumplimiento.md` «Fase 5»     |
| P3  | Nunca se ha recorrido en un móvil real lo que solo tiene tests (widget, avisos con la app cerrada, restaurar, reinstalar, Xiaomi)                                                                                                               | Alta     | Tú (móvil)  | `pendientes.md` D1, D3, D4, D8 |
| P4  | Accesibilidad sin probar con TalkBack ni letra grande en el móvil                                                                                                                                                                               | Media    | Tú (móvil)  | `pendientes.md` D2             |
| P5  | La prueba con usuarios está preparada pero sin hacer (hoja de resultados vacía)                                                                                                                                                                 | Media    | Tú          | `prueba-con-usuarios.md` §8    |
| P6  | Marca «Hogarín» sin comprobar en la OEPM y la EUIPO                                                                                                                                                                                             | Media    | Tú          | `ficha-play.md`                |

## 2. Funcionales

| #   | Hueco                                                                                                                                                                                                                                    | Gravedad | Evidencia                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| F1  | **Hecho en 0.82.** Avisos y calendario solo se recalculan con la app abierta: si no se abre en 7 días se acaban los avisos, y el calendario (14 días) se queda desfasado; lo que hace otra persona no quita el evento hasta abrir la app | Media    | `arquitectura.md` «Ventana deslizante»; sin `expo-background-task`             |
| F2  | Sin avisos al momento (Firebase sin configurar): en un hogar compartido los cambios, peticiones y respuestas llegan al abrir la app; las peticiones caducan a las 24 h                                                                   | Media    | `especificacion-funcional.md` M1                                               |
| F3  | **Hecho en 0.82.** El aviso de encadenadas (0.80) no cubre el temporizador, «Hacer lo urgente», la tarjeta para compartir ni el widget (marcan sin preguntar; hoy casi nunca muestran una que espera)                                    | Baja     | `temporizador.tsx`, `Recorrido.tsx`, `ShareCard.tsx`, `widget/taskHandler.tsx` |
| F4  | Solo en español (T1–T8 decididas: traducir después de publicar)                                                                                                                                                                          | Baja     | `i18n/plan-traducciones.md`                                                    |
| F5  | Sin comentarios en las tareas (a la espera de Firebase)                                                                                                                                                                                  | Baja     | `pendientes.md` Chat                                                           |
| F6  | En reserva o aplazado: Gracias, Limpieza a fondo, Mantenimiento, Premios del hogar                                                                                                                                                       | Baja     | `pendientes.md` F5                                                             |
| F7  | Sin acceso desde el ordenador ni iPhone (solo Android); el enlace de calendario (CA1 B) quedó para más adelante                                                                                                                          | Baja     | lienzo 20                                                                      |
| F8  | Un hogar abandonado (se desinstala sin «Borrar») se queda en el servidor para siempre: `purge_expired()` no tiene plazo para hogares sin actividad. Afecta a la limitación del plazo (RGPD art. 5)                                       | Media    | `supabase/migrations/20270101000000_datos.sql`                                 |

## 3. Técnicos

| #   | Hueco                                                                                                                                                                              | Gravedad | Evidencia                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------- |
| T1  | Sin copia del servidor documentada ni plan de recuperación (los hogares pueden restaurar desde su copia cifrada, pero no hay copia central ni prueba de restauración del servidor) | Media    | nada en `seguridad.md` ni `arquitectura.md`    |
| T2  | **Hecho en 0.82.** Sin tareas en segundo plano (`expo-background-task` «más adelante»): causa de F1                                                                                | Media    | `arquitectura.md` tabla de tecnología          |
| T3  | Sin pruebas de extremo a extremo en el móvil (Maestro o similar): todo es Jest y compilar el APK                                                                                   | Media    | `app/package.json`, CI                         |
| T4  | Sin informe de fallos si no se da permiso al análisis de uso: un error en un móvil sin consentimiento no se ve                                                                     | Baja     | `cumplimiento.md` «Análisis de uso»            |
| T5  | `useTaskViews` se calcula por separado en Hoy, avisos y calendario (31 sitios): coste repetido con mucho historial                                                                 | Baja     | `CalendarBridge.tsx`, `NotificationBridge.tsx` |

## 4. Documentación desfasada (corregida el 27-12-2026)

| #   | Hueco                                                                                                                                                     | Evidencia                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| D1  | Los cinco documentos de `docs/producto/` siguen en la 0.70.0: faltan 0.71–0.81 (avisos con gestos, grupo, fecha de la cabecera, encadenadas, calendario…) | cabeceras de `producto/*.md`       |
| D2  | `cumplimiento.md` (RGPD) dice «Falta» la información de privacidad, la supresión, la oposición y los plazos, ya hechos en la 0.65–0.66                    | `cumplimiento.md` §RGPD y «Fase 4» |
| D3  | `pendientes.md`: marketing dice que faltan capturas (hechas) y traducciones que T1–T8 están pendientes (decididas en la 0.80)                             | `pendientes.md`                    |
