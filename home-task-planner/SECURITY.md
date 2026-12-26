# Política de seguridad de Hogarín

## Versiones con soporte

Solo la última versión publicada en la página de descarga recibe arreglos de seguridad. La app
avisa sola cuando hay una versión nueva.

## Cómo avisar de una vulnerabilidad

No abras una incidencia pública. Usa el aviso privado de GitHub en este repositorio
(_Security › Report a vulnerability_). Incluye la versión de la app, los pasos para
reproducirla y su impacto.

- Acuse de recibo: en 7 días.
- Primera valoración: en 14 días.
- Arreglo de lo grave o crítico: en 30 días, publicado como versión nueva, con la
  vulnerabilidad descrita en las novedades una vez arreglada.

## Qué hay en Hogarín

- Componentes: la CI genera la lista (SBOM, CycloneDX) en cada compilación, como artefacto
  `hogarin-dependencias`, junto con la auditoría de dependencias.
- Medidas y riesgos aceptados: `docs/seguridad.md`.
- Protección de datos y normativa: `docs/cumplimiento.md`.
