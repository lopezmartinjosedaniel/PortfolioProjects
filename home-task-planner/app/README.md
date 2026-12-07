# Hogarín · app Android

App de planificación de tareas del hogar para parejas. Ver la [especificación](../docs/especificacion-funcional.md) y la [arquitectura](../docs/arquitectura.md).

## Instalar en el móvil

1. En el móvil Android, abre la release **«Hogarín · último APK»** del repositorio (pestaña _Releases_) y descarga `hogarin.apk`.
2. Ábrelo y permite «Instalar apps desconocidas» para el navegador o el gestor de archivos.
3. Cada push que toca `home-task-planner/app/` genera un APK nuevo con GitHub Actions (workflow _Hogarín · Android_). También se puede lanzar a mano desde la pestaña _Actions_.

## Estado

| Fase                | Estado                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| 0 · Base            | Hecha                                                                                                |
| 1 · Uso en un móvil | Hecha: bienvenida, habitaciones con plantillas, tareas, Hoy con urgencia, hecha / deshacer, aplazar  |
| 2 · Hábitos         | Hecha: avisos por tarea y hora por defecto, rutinas con modo recorrer, temporizador con notificación |

Los datos se guardan en SQLite en el móvil (`hogarin.db`). Desinstalar la app los borra hasta que llegue la sincronización (fase 3).

## Desarrollo

Requisitos: Node.js 22.

```bash
npm install
npm start          # servidor de desarrollo (necesita un development build en el móvil)
npm run check      # tipos + lint + formato + tests (lo mismo que la CI)
npm test           # solo tests
npm run format     # formatear con Prettier
```

Instalar librerías siempre con `npx expo install <paquete>` para obtener versiones compatibles con el SDK.

## Estructura

```
src/
├── app/        # pantallas (Expo Router): index = Hoy, calendario, rutinas, habitaciones, hogar
├── db/         # esquema Drizzle, migraciones SQL, repositorio, consultas y hooks
├── domain/     # reglas de negocio puras y testeadas (fechas, urgencia, avisos, temporizador…)
├── lib/        # utilidades (ids, fecha de hoy, reloj, iniciar temporizador)
├── notifications/ # canales, avisos programados, notificación del temporizador y acciones
├── test/       # base de datos SQLite en memoria para los tests
└── ui/         # tema y componentes compartidos
```

Las carpetas `android/` e `ios/` no se versionan: las genera `expo prebuild` a partir de `app.json`.
