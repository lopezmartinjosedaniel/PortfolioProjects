# Ley de Ciberresiliencia (CRA): preparación

Reglamento (UE) 2024/2847. Solo obliga si Hogarín se **comercializa** (ver
[uso comercial](../uso-comercial.md)); esto lo deja preparado. Hogarín sería un producto de la
**categoría por defecto** (no es «importante» ni «crítico»): basta la **autoevaluación** (módulo A,
control interno), sin organismo notificado. No es asesoramiento jurídico.

| Desde      | Qué                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| 11-9-2026  | Avisar a ENISA de vulnerabilidades explotadas e incidentes graves ([brechas, apartado 7](brechas.md))                      |
| 11-12-2027 | Todo lo demás: requisitos esenciales, documentación técnica, declaración UE de conformidad, marcado CE, periodo de soporte |

## Requisitos esenciales (anexo I) y dónde se cumplen

### Parte I · Propiedades del producto

| Requisito                                                   | Cómo lo cumple Hogarín                                                                                    | Prueba                                                 |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Diseño según una evaluación de riesgos                      | 15 fases de revisión con hallazgos y gravedades                                                           | [seguridad](../seguridad.md)                           |
| Sin vulnerabilidades explotables conocidas al comercializar | Auditoría de dependencias (falla con lo crítico), CodeQL                                                  | CI: «Dependencias de producción», CodeQL               |
| Seguro por defecto y se puede volver al estado inicial      | Sin permisos de más; análisis de uso desactivado por defecto; borrar datos y hogar                        | `cumplimiento.md`; `forget_me()`, `delete_household()` |
| Arreglos de seguridad, mejor automáticos                    | La app avisa de cada versión nueva; con Play, actualizaciones automáticas                                 | `lib/appUpdate.ts`; `SECURITY.md`                      |
| Protección contra el acceso no autorizado                   | Sesión por móvil, RLS, funciones con permisos mínimos, invitaciones y códigos de recuperación con límites | `supabase/tests/tests.sql`; vigilancia diaria          |
| Confidencialidad                                            | Solo HTTPS; copias del servidor cifradas; nada sensible en los registros                                  | MASVS L1 en `seguridad.md`                             |
| Integridad                                                  | APK firmado; el servidor valida filas, fechas, tamaños y permisos                                         | `tests.sql`; «Comprobar la firma» en la CI             |
| Minimización de datos                                       | Sin email, teléfono ni ubicación; nombres que pone cada hogar                                             | `cumplimiento.md`                                      |
| Disponibilidad y resistencia a la denegación de servicio    | Funciona sin conexión; límites por minuto, por hogar y por envío; bajada por páginas                      | Pruebas de rendimiento y de carga                      |
| No perjudicar a otros servicios                             | Límite de avisos push y de sincronizaciones                                                               | `tests.sql`                                            |
| Superficie de ataque mínima                                 | Sin acceso directo a tablas; solo las funciones que la app usa                                            | Prueba «lo que la app puede tocar»; vigilancia         |
| Reducir el impacto de un incidente                          | Cada hogar aislado (RLS); clave de servicio fuera de la app                                               | `tests.sql`                                            |
| Registro de actividad relevante para la seguridad           | Registros sin datos personales; vigilancia del servidor                                                   | `lib/redact.ts`; `supabase/vigilar.sh`                 |
| Borrar todos los datos de forma segura                      | «Borrar mis datos y salir», «Borrar el hogar», página web de borrado                                      | `forget_me()`, `delete_household()`                    |

### Parte II · Gestión de vulnerabilidades

| Requisito                                                        | Dónde                                                            |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| Lista de componentes (SBOM)                                      | CycloneDX en cada compilación (artefacto `hogarin-dependencias`) |
| Arreglar sin demora; arreglos de seguridad separados si se puede | `SECURITY.md` (plazos)                                           |
| Pruebas y revisiones periódicas                                  | CI en cada cambio; fases de `seguridad.md`                       |
| Publicar las vulnerabilidades arregladas                         | Novedades de cada versión                                        |
| Política de divulgación coordinada                               | `SECURITY.md`                                                    |
| Punto de contacto para avisar de vulnerabilidades                | Aviso privado de GitHub (`SECURITY.md`)                          |
| Distribución segura de actualizaciones                           | APK firmado con huella SHA-256 publicada; Play                   |
| Arreglos gratuitos y con aviso                                   | `SECURITY.md`; aviso de incidente en la app                      |

## Lo que falta al comercializar

1. **Periodo de soporte** (en general, al menos 5 años) declarado en `SECURITY.md`, en la ficha y en
   la página de descarga, con la fecha de fin.
2. **Documentación técnica** (anexo VII): descripción del producto, diseño (los documentos de
   `docs/producto/`), esta evaluación de riesgos, resultados de las pruebas (`pruebas-de-requisitos.md`
   y la CI), normas aplicadas, SBOM y la declaración de conformidad. Guardarla **10 años** o lo que
   dure el soporte, si es más.
3. **Información para quien usa la app** (anexo II): fabricante y contacto, punto de contacto de
   vulnerabilidades, uso previsto, riesgos previsibles, fin del soporte y enlace a la declaración.
   La página de descarga y la ficha de Play son el sitio natural.
4. **Declaración UE de conformidad** (anexo V), con esta plantilla:

```
Declaración UE de conformidad n.º [HOGARIN-AAAA-1]
1. Producto: Hogarín, app de Android para organizar las tareas del hogar, versión [x.y.z]
2. Fabricante: [nombre o razón social], [dirección], [contacto]
3. Esta declaración se expide bajo la exclusiva responsabilidad del fabricante.
4. Objeto: el producto del punto 1, identificado por su versión y la huella SHA-256 del APK.
5. El objeto de la declaración es conforme con el Reglamento (UE) 2024/2847.
6. Normas o especificaciones aplicadas: [p. ej., EN 18031, OWASP MASVS L1, si procede]
7. Procedimiento: control interno (módulo A); sin organismo notificado.
8. Información adicional: periodo de soporte hasta [fecha].
Firmado en nombre de: [nombre] · [lugar y fecha] · [firma]
```

5. **Marcado CE**: en la información de la app (Ajustes › Acerca de), la página de descarga y la
   ficha, junto al nombre del fabricante.
