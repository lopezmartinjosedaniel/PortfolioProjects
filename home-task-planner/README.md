# Hogarín — planificador sencillo de tareas del hogar

Punto de partida del proyecto: investigación de mercado, benchmarking y mock design.

- **Documentación del producto (arquitectura, técnico, funcional, historias de usuario y diseño UX):** [docs/producto](docs/producto/README.md)
- **Definición UX (lienzo interactivo):** https://claude.ai/artifact/9vFTPMRhUR5PdZ8ccNtVHi
- **Mock design inicial:** https://claude.ai/artifact/VzacEtJSFp5pD5XSC8QKuZ
- **Benchmarking completo:** [docs/benchmarking.md](docs/benchmarking.md)
- **Especificación funcional:** [docs/especificacion-funcional.md](docs/especificacion-funcional.md)
- **Pendientes:** [docs/pendientes.md](docs/pendientes.md)
- **Descargar el APK:** [página de descarga](https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/) (versión actual, cómo instalarla y novedades)
- **Arquitectura técnica:** [docs/arquitectura.md](docs/arquitectura.md) — Expo + TypeScript, SQLite + Supabase, solo Android, uso propio (APK)

## Alcance del MVP

| Pantalla         | Qué resuelve                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Bienvenida**   | Formulario inicial de rutina diaria y preferencias → sugerencias de tareas, reparto y horas de aviso.             |
| **Hoy**          | Vencidas + de hoy; marcar en un toque; tareas conjuntas; temporizador; rutina del momento.                        |
| **Temporizador** | Cronómetro por tarea; alimenta estadísticas y la rotación por carga.                                              |
| **Calendario**   | Quién hizo qué cada día (semana / mes) y planificación de tareas y rutinas por día, hora y persona.               |
| **Rutinas**      | Tareas agrupadas por franja horaria con un único aviso y modo «recorrer rutina».                                  |
| **Habitaciones** | Estado (%) de cada estancia según la urgencia de sus tareas; plantillas.                                          |
| **Nueva tarea**  | Habitación, frecuencia, intensidad, modo (rotativa · fija · conjunta), hora de aviso por persona.                 |
| **Hogar**        | Carga por persona en minutos, reparto, ausencias y vacaciones, invitación y aspecto (claro, oscuro o automático). |

Público: **parejas** (se pueden añadir más personas). Sin cuenta (copia de seguridad opcional), gratis. **Fuera del MVP:** compras, gastos, dinero, chat.

## Reglas y modelo de datos

Ver [especificación funcional](docs/especificacion-funcional.md), §2 y §4.

## Licencia

Todos los derechos reservados: ver [`LICENSE`](LICENSE). Las bibliotecas de terceros conservan sus licencias (en la app: Ajustes › Versión › Licencias de código abierto).
