# Pruebas de requisitos

Qué se prueba de cada requisito (funcional y no funcional), cómo y con qué resultado. Se repite
en cada cambio en la CI; las medidas de abajo son de la 0.90.4 en un portátil (en un móvil
normal, la app va unas 5–10 veces más lenta: los límites de las pruebas dejan ese margen).

## Funcionales

Cada historia de usuario (`docs/producto/04-historias-de-usuario.md`) tiene pruebas automáticas
de su lógica; las pantallas, además, se prueban a mano en móvil (`docs/pruebas-moviles.md`).

| Parte                          | Archivos de pruebas | Qué cubren                                                                                                            |
| ------------------------------ | ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `src/domain`                   | 66                  | Fechas, recurrencias, urgencia, reparto, vacaciones, estadísticas, avisos, ponerse al día, comprobar avisos, conexión |
| `src/db`                       | 35                  | Hoy y sus órdenes, tareas, registros, rutinas, peticiones, gastos, copia de seguridad, rendimiento                    |
| `src/ui`                       | 32                  | Tema, contraste, textos, componentes                                                                                  |
| `src/sync`                     | 6                   | Sincronización entre dos móviles, errores, invitaciones, esquema del servidor, fechas que llegan de fuera             |
| `src/lib`, `src/notifications` | 6                   | Registro sin secretos, avisos                                                                                         |
| Servidor (`supabase/tests`)    | 4 guiones           | Permisos, RLS, límites, sincronización, copia del servidor, migraciones, rendimiento                                  |

Resultado (0.90.4): **1578 pruebas de la app, todas bien**; cobertura del código probado: 88,6 %
de líneas, 79,6 % de ramas. Servidor: todas bien.

## No funcionales (03-funcional §10)

| Requisito                | Criterio                                               | Prueba                                                                                              | Resultado                                                                                           |
| ------------------------ | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Sin conexión             | Todo salvo invitar, unirse, recuperar y el panel       | `sync/__tests__/engine.test.ts` (los cambios se guardan y suben después), `errors.test.ts`          | Bien                                                                                                |
| Rendimiento              | Hoy visible al abrir; marcar al instante               | `db/__tests__/limites.test.ts` (hogar en los límites) y `rendimiento.test.ts` (3 años de historial) | Hoy con 3000 tareas: 82 ms; cualquier orden: < 8 ms; widget: 84 ms                                  |
| Sincronización           | Cambios en segundos                                    | `supabase/tests/rendimiento.test.sh`                                                                | Sin cambios: 7 ms; subir 200 filas: 85 ms; bajar 200 cambios: 12 ms                                 |
| Muchos hogares a la vez  | (nuevo, 0.90.5)                                        | `supabase/tests/carga.test.sh` (1000 hogares, 32 conexiones)                                        | ≈ 1600 sincronizaciones por segundo, sin errores; el 95 % en < 35 ms                                |
| Unirse a un hogar grande | (nuevo, 0.90.4)                                        | Las dos anteriores                                                                                  | 203.000 filas en 102 páginas de ≤ 1,3 MB (≤ 75 ms cada una); guardar cada página en el móvil: 35 ms |
| Accesibilidad            | WCAG 2.1 AA                                            | `ui/__tests__/contrast.test.ts`, `theme.test.ts`; `docs/auditoria-accesibilidad.md`                 | Bien (TalkBack, a mano)                                                                             |
| Compatibilidad           | Android 7.0 (API 24); versiones conviven               | `minSdk = 24` de React Native; `schema_status` y pruebas de versiones anteriores en `tests.sql`     | Bien                                                                                                |
| Límites                  | 6 personas, 3000 tareas, 200 habitaciones, 200 rutinas | `tests.sql` (el servidor los hace cumplir) y `limites.test.ts`                                      | Bien; desde la 0.90.4, también 6 personas en el servidor                                            |
| Seguridad                | `docs/seguridad.md`                                    | `tests.sql`, CodeQL, auditoría de dependencias                                                      | Ver fases 1–15                                                                                      |

## Lo que encontraron las pruebas de rendimiento (0.90.4)

- **Bajar el hogar entero era una sola respuesta**: con un hogar en los límites, 4,5 s y 68 MB,
  cerca del límite de tiempo de Supabase (unirse habría fallado con algo más) y repetible por
  cualquiera del hogar. Ahora va por páginas (hallazgo 57 de seguridad).
- **Guardar lo que baja era lento**: 873 ms por cada 2000 filas (unos 90 s para unirse a un hogar
  grande, varios minutos en un móvil). Con consultas preparadas que se reutilizan: 35 ms.
- **Tablas que crecían sin límite** y **personas sin máximo en el servidor**: hallazgos 58 y 59.
