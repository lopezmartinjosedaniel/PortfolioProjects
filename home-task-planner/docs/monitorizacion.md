# Monitorización para quien opera Hogarín

_Desde la 0.105. Decisiones MO1–MO5 del lienzo de Arquitectura y seguridad (tablero 1.1)._

Todo es solo para quien opera la app. Nada de esto ve lo que hay dentro de los hogares: cifras
agregadas, nombres de comprobaciones y avisos de configuración. El repositorio es público, así que
los registros de GitHub nunca llevan cifras de uso ni datos.

## Qué hay

| Qué                                    | Cuándo                    | Dónde                                                      | Te enteras                    |
| -------------------------------------- | ------------------------- | ---------------------------------------------------------- | ----------------------------- |
| Tipos, lint, formato, tests, Postgres  | Cada cambio               | `.github/workflows/hogarin-android.yml`                    | Rojo en el PR                 |
| CodeQL (puntos débiles del código)     | Cada cambio y cada semana | `.github/workflows/hogarin-codeql.yml`                     | Pestaña Security de GitHub    |
| **SonarQube Cloud** (MO1)              | Cada cambio               | `.github/workflows/hogarin-sonar.yml`                      | Comentario y estado en el PR  |
| Vigilancia del servidor (MO4 amplía)   | Cada día, 05:41 UTC       | `supabase/vigilar.sh`, `hogarin-vigilancia.yml`            | Correo de GitHub si sale rojo |
| **Avisos de Supabase** (MO5)           | Los lunes, 06:23 UTC      | `.github/workflows/hogarin-avisos-supabase.yml`            | Correo de GitHub si sale rojo |
| Copia cifrada y prueba de restauración | Cada semana               | `supabase/copia.sh`, `hogarin-copia.yml`                   | Correo de GitHub si sale rojo |
| **Salud del servidor** (MO2)           | Cuando abres el panel     | App › Ajustes › Análisis de uso › Servidor                 | En la pantalla                |
| Errores de la app (MO3: como estaba)   | Al momento                | Análisis de uso › Logs (con permiso) y «Reportar un error» | En la pantalla y por correo   |

### Vigilancia diaria (`vigilar.sh`)

Antes de la 0.105: migraciones, RLS, permisos sin sesión, espacio (< 80 % del plan), máximos por
hogar, plazos de conservación y sesiones nuevas. **Nuevo en la 0.105 (MO4):**

- **Sin pico de errores de la app en 24 h:** rojo con más de 50 errores y más del triple de la
  media diaria de la semana anterior.
- **Sin pico de errores al sincronizar en 24 h:** rojo si más del 20 % de las instalaciones activas
  (y más de 5) tienen «Error al sincronizar» o «Error al recuperar».
- **Las sugerencias salen por correo:** rojo si una sugerencia lleva más de una hora sin enviarse.
  Solo cuenta cuando el correo ha funcionado alguna vez (sin la clave de Resend no sale ninguno).
- **Las funciones `avisar` y `sugerencia` están desplegadas y responden:** sin sesión deben
  contestar «no» (401). Rojo si contestan «no existe» (404), fallan (5xx) o no contestan. Necesita la
  variable `SUPABASE_URL` del repositorio (la misma que usa la app).

### Salud del servidor (panel)

Pestaña «Servidor» del Análisis de uso (`server_health()`, solo operadores): hogares activos y
nuevos, personas conectadas, avisos enviados, móviles con avisos, sugerencias sin correo, errores
de la app y al sincronizar (con las instalaciones afectadas) y espacio de la base. Arriba, los
mismos avisos que la vigilancia.

### Avisos de Supabase

Son los del panel de Supabase («Advisors»), leídos con la API de gestión. Rojo con cualquier aviso
de seguridad o uno de rendimiento de nivel ERROR. Solo sale el nivel y el nombre de cada aviso. Si
uno se revisa y se acepta, su nombre va en la variable `HOGARIN_AVISOS_ACEPTADOS` (separados por
comas).

## Lo que tienes que hacer tú

1. **SonarQube Cloud:** entra en [sonarcloud.io](https://sonarcloud.io) con GitHub, importa
   `PortfolioProjects` (plan gratuito para código público) y desactiva «Automatic Analysis» (lo hace
   la CI, con la cobertura de los tests). En My Account › Security crea un token y guárdalo como
   secreto `SONAR_TOKEN` del repositorio. Si la organización o la clave del proyecto no son las de
   `home-task-planner/sonar-project.properties`, ponlas en las variables `SONAR_ORGANIZATION` y
   `SONAR_PROJECT_KEY`. El informe es público, como el código.
2. **Avisos de Supabase:** crea un token en supabase.com › Account › Access Tokens y guárdalo como
   secreto `SUPABASE_ACCESS_TOKEN`. Ojo: ese token puede gestionar toda la cuenta de Supabase; solo
   lo usa este trabajo, una vez por semana, y solo para leer los avisos. Con la verificación en dos
   pasos en Supabase, mejor.
3. **Comprobar que existe la variable `SUPABASE_URL`** (ya la usa la compilación del APK).

Sin estos secretos, los trabajos dicen que no hay nada que hacer y salen en verde.

**Ojo:** las tareas programadas de GitHub solo se ejecutan desde `main`.

## Para más adelante

- **Elastic/Kibana o Grafana:** cuando haya miles de hogares o se pase a Supabase Pro (los «log
  drains» de Supabase necesitan Pro; Elastic cuesta desde unos 85 $ al mes).
- **Sentry (región UE) con permiso:** antes de publicar en Google Play, para los cierres nativos con
  su traza (MO3, revisar entonces).
