# Qué hacer ante una brecha de datos

Procedimiento para los artículos 33 y 34 del RGPD. Una **brecha** es cualquier incidente que haga
que datos de los hogares se pierdan, se cambien o los vea quien no debe (por ejemplo: una clave de
servicio filtrada, un fallo de permisos en el servidor o un proveedor atacado).

## 1. Detectar (hora 0)

Fuentes: avisos de seguridad de Supabase, GitHub (Dependabot, escaneo de secretos), Firebase o
Resend; un informe por `SECURITY.md`; errores raros en el panel de análisis de uso; una sugerencia.

Apunta en el registro de abajo la hora en que lo supiste: desde ahí cuentan las 72 horas.

## 2. Contener (primeras horas)

- Rota la clave afectada: Supabase (Settings › API), `SUPABASE_DB_URL`, Firebase o Resend.
- Si el fallo está en el servidor, corrige la función o la política y despliega la migración (la CI
  la aplica sola).
- Si hace falta, pausa el proyecto de Supabase: la app sigue funcionando sin conexión.

## 3. Valorar el riesgo

| Pregunta                                                                              | Si la respuesta es sí         |
| ------------------------------------------------------------------------------------- | ----------------------------- |
| ¿Afecta a datos personales? (nombres, gastos, notas, sugerencias con contacto)        | Es una brecha: sigue          |
| ¿Es improbable que suponga un riesgo? (p. ej., datos ya cifrados y la clave no salió) | Solo se apunta en el registro |
| ¿Hay riesgo para las personas?                                                        | Notificar a la AEPD en 72 h   |
| ¿El riesgo es alto? (gastos o notas expuestos, muchos hogares)                        | Además, avisar a los hogares  |

## 4. Notificar a la AEPD (antes de 72 h)

En la sede electrónica de la AEPD (formulario de notificación de brechas). Si a las 72 h no se sabe
todo, se notifica lo que se sepa y se completa después. Datos que pide, ya preparados:

```
Responsable: quien publica Hogarín · contacto: [HOGARIN_CONTACTO]
Tratamiento: app de tareas del hogar Hogarín (sincronización de hogares compartidos)
Qué pasó: [descripción] · cuándo: [fecha y hora] · cuándo se supo: [fecha y hora]
Datos afectados: [nombres puestos por los hogares / tareas / gastos / notas / sugerencias]
Personas afectadas (aprox.): [n] en [n] hogares · sin datos sensibles ni de contacto salvo sugerencias
Consecuencias posibles: [p. ej., otras personas ven tareas y gastos de un hogar]
Medidas tomadas: [rotación de claves, corrección desplegada el …]
Medidas para las personas: aviso en la app; no hace falta cambiar contraseñas (no hay)
Aviso a los afectados: [sí, el … por la app / no, porque …]
```

## 5. Avisar a los hogares (si el riesgo es alto)

Con el aviso de incidente de la app (`app_notices`, 0.66): sale en Hoy al sincronizar hasta que se
pulsa «Entendido». Desde el editor SQL de Supabase (título hasta 80 caracteres, texto hasta 600):

```sql
insert into public.app_notices (id, title, body, url)
values (
  'AAAA-MM-incidente',
  'Aviso de seguridad',
  'El [fecha] hubo un fallo que pudo dejar ver [qué] de algunos hogares. Ya está corregido. '
  || 'No tienes que hacer nada.',
  null  -- o una URL https:// con más información
);
-- Para retirarlo: update public.app_notices set active = false where id = 'AAAA-MM-incidente';
```

Texto claro, sin tecnicismos: qué pasó, qué datos, qué se ha hecho y qué puede hacer cada persona.

## 6. Registro

Toda brecha se apunta aquí, aunque no se notifique (art. 33.5).

| Fecha | Qué pasó | Datos | ¿AEPD? | ¿Hogares? | Medidas |
| ----- | -------- | ----- | ------ | --------- | ------- |
|       |          |       |        |           |         |

## 7. Si Hogarín se comercializa: aviso a ENISA (Ley de Ciberresiliencia)

Desde el 11-9-2026, quien comercializa un producto con elementos digitales tiene que avisar de las
**vulnerabilidades que se están explotando** y de los **incidentes graves** que afecten a su
seguridad (art. 14 del Reglamento 2024/2847). Se hace en la plataforma única de notificación de
ENISA, que lo pasa al CSIRT coordinador del país (en España, previsiblemente INCIBE-CERT;
confírmalo al comercializar). Es aparte de la AEPD: una misma brecha puede necesitar las dos.

| Plazo (desde que se sabe)                                                  | Qué se manda                                                                      |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **24 horas**                                                               | Alerta temprana: qué pasa y si se sospecha de un acto malicioso                   |
| **72 horas**                                                               | Notificación: más detalle, medidas tomadas y qué pueden hacer quienes usan la app |
| **14 días** tras tener el arreglo (vulnerabilidad) o **1 mes** (incidente) | Informe final: causa, gravedad, arreglo                                           |

Además hay que avisar a quienes usan la app (el aviso de incidente del apartado 5 sirve) y
publicar el arreglo como versión nueva, como dice `SECURITY.md`.
