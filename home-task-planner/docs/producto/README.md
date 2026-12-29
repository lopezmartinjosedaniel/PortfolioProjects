# Documentación del producto — Hogarín

_Versión del producto: 0.101.0 · diciembre de 2026._

Documentación de referencia de Hogarín, la app Android para repartir y llevar las tareas de casa.
Describe el producto tal como está hoy; el histórico versión a versión sigue en `docs/`.

| Documento                                               | Para quién                    | Qué contiene                                                                         |
| ------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------ |
| [01 · Arquitectura](01-arquitectura.md)                 | Técnicos, revisión            | Contexto, contenedores, despliegue, decisiones (ADR), calidad, seguridad, riesgos.   |
| [02 · Técnico](02-tecnico.md)                           | Desarrollo                    | Estructura, componentes, modelo de datos, RPC y 13 diagramas de secuencia.           |
| [03 · Funcional](03-funcional.md)                       | Producto, diseño, pruebas     | Visión, usuarios y roles, módulos, reglas de negocio, pantallas, avisos, privacidad. |
| [04 · Historias de usuario](04-historias-de-usuario.md) | Producto, desarrollo, pruebas | Backlog por épicas con prioridad, versión y criterios de aceptación.                 |
| [05 · Diseño UX](05-diseno-ux/README.md)                | Diseño, producto              | Personas, principios, journeys, sistema de diseño y los 45 tableros del lienzo.      |

**Diseño interactivo**: [Hogarín · Definición UX](https://claude.ai/artifact/9vFTPMRhUR5PdZ8ccNtVHi)
(lienzo con demos jugables; copia estática en `05-diseno-ux/tableros/`).

**Otros documentos**

- Seguridad: [`docs/seguridad.md`](../seguridad.md) · Cumplimiento normativo:
  [`docs/cumplimiento.md`](../cumplimiento.md)
- Uso comercial (servidores, normativa, dispositivos): [`docs/uso-comercial.md`](../uso-comercial.md) ·
  Pruebas de requisitos: [`docs/pruebas-de-requisitos.md`](../pruebas-de-requisitos.md)
- Pruebas en móvil: [`docs/pruebas-moviles.md`](../pruebas-moviles.md) · Prueba con usuarios:
  [`docs/prueba-con-usuarios.md`](../prueba-con-usuarios.md)
- Histórico: [`docs/arquitectura.md`](../arquitectura.md),
  [`docs/especificacion-funcional.md`](../especificacion-funcional.md),
  [`docs/pendientes.md`](../pendientes.md)

Los diagramas están en Mermaid: GitHub los dibuja al ver los archivos.

**Mantenimiento**: con cada versión se actualizan la cabecera de versión, las historias
nuevas (04), las pantallas o reglas que cambian (03), los componentes y secuencias afectados (02)
y, si hay cambios de diseño aprobados, los tableros (05).

**Ramas**: los cambios van por PR a `develop`; para sacar versión, PR de `develop` a `main`. `main`
publica Hogarín (migraciones, APK y página de descarga); `develop` publica Hogarín Dev, la app de
pruebas con su propio servidor, donde se valida antes de pasar a `main` (ver 01 · Arquitectura).
