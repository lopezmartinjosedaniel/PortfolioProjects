# Aviso legal y contratos de encargo

## Aviso legal (LSSI, art. 10)

Solo hace falta con actividad económica (al cobrar algo). Plantilla para la página de descarga,
junto a la política de privacidad:

```
Titular: [nombre y apellidos o razón social] · NIF: [NIF]
Domicilio: [dirección]
Contacto: [correo]
[Si es empresa: datos del Registro Mercantil]
Hogarín es una app para organizar las tareas del hogar. Las condiciones de uso y la política de
privacidad están en [enlaces].
```

Para ponerla en la página: añadirla a `descarga/legal.json` con los datos en variables de GitHub
(como `HOGARIN_CONTACTO`), nunca en el repositorio, que es público.

## Contratos de encargo (art. 28 RGPD)

Son gratis y se aceptan en el panel de cada proveedor. Hay que hacerlo antes de ofrecer la app a
otras personas, aunque sea gratis (ver [uso comercial](../uso-comercial.md)).

| Proveedor       | Para qué                           | Dónde se acepta (comprobar, los menús cambian)                                                                        |
| --------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Supabase        | Servidor y sesiones                | Panel de la organización, documentos legales: DPA (se firma en línea)                                                 |
| Google Firebase | Avisos al momento                  | Consola de Firebase › Configuración del proyecto › Privacidad: términos de tratamiento de datos                       |
| Resend          | Correo de sugerencias              | Su DPA está en su web de documentos legales y forma parte de sus condiciones                                          |
| GitHub          | Copias cifradas y descarga del APK | Sus condiciones incluyen el DPA para cuentas de pago; con la gratuita, la copia va cifrada y GitHub no tiene la clave |
