# Icono de Hogarín

Desde la 0.55 el icono es la propia mascota (propuesta «L2»): Hogarín contenta sobre crema
(`#F4F1EA`). `generar.js` toma el dibujo de `app/src/domain/mascot.ts`, lo centra en su centro
visual (el de la silueta, no el de la caja) y saca todos los PNG de `app/assets` (icono, icono
adaptable de Android, monocromo para los iconos temáticos y las notificaciones, pantalla de
arranque y favicon) con Playwright:

```sh
cd design/icono && NODE_PATH=$(npm root -g) node generar.js   # deja los PNG en out/
cp out/{icon,android-icon-*,splash-icon*,favicon}.png ../../app/assets/
```

`vista-previa.png` muestra cómo queda con las máscaras del launcher, a 48 px y en el arranque.
