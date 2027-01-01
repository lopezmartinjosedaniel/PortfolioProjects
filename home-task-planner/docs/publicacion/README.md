# Publicación en Google Play (fase 5)

Lo que se puede preparar sin tus cuentas ya está hecho (0.82). Lo que queda necesita que entres tú.

| Paso                                                       | Estado                                                                                                                                                         | Dónde                                                  |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Política de privacidad en una URL pública                  | Hecha: `…/hogarin/privacidad/` en la página de descarga                                                                                                        | `descarga/legal.json`                                  |
| Página web para pedir el borrado                           | Hecha: `…/hogarin/borrar-datos/`                                                                                                                               | `descarga/legal.json`                                  |
| Formulario de seguridad de los datos                       | Respuestas listas para copiar                                                                                                                                  | [seguridad-de-los-datos.md](seguridad-de-los-datos.md) |
| Procedimiento ante una brecha                              | Escrito, con plantilla para la AEPD                                                                                                                            | [brechas.md](brechas.md)                               |
| Contacto de privacidad en las páginas                      | **Tú**: variable de GitHub `HOGARIN_CONTACTO` (Settings › Secrets and variables › Actions › Variables). Sin ella, las páginas mandan a «Enviar una sugerencia» | `hogarin-android.yml`                                  |
| Región UE de Supabase y DPA de Supabase, Firebase y Resend | Región hecha (Irlanda). DPA: **Tú**                                                                                                                            | paneles de cada servicio                               |
| Clave de firma propia                                      | **Tú**                                                                                                                                                         | `docs/seguridad.md` § 3                                |
| Prueba cerrada (12 personas, 14 días)                      | **Tú**                                                                                                                                                         | Play Console                                           |
| Ficha, capturas y gráfico                                  | Hechos                                                                                                                                                         | `docs/marketing/`                                      |

El contacto no se guarda en el repositorio: la CI lo pone al generar las páginas.

Todos los pasos con cada clic: [guía paso a paso](guia-paso-a-paso.md).

Antes de dar la app a probar a personas conocidas (con o sin Play): [prueba con conocidos](../prueba-con-conocidos.md). La página para quien prueba es `…/hogarin/probar/`.
