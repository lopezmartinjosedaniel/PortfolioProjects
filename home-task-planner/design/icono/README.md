# Icono de Hogarín

Una casa blanca con un ✓ sobre el verde de la app (`#2E7D5B`). `generar.js` dibuja el SVG y
saca todos los PNG de `app/assets` (icono, icono adaptable de Android, monocromo para los
iconos temáticos y las notificaciones, pantalla de arranque y favicon) con Playwright:

```sh
cd design/icono && NODE_PATH=$(npm root -g) node generar.js   # deja los PNG en out/
cp out/{icon,android-icon-*,splash-icon*,favicon}.png ../../app/assets/
```

`vista-previa.png` muestra cómo queda con las máscaras del launcher y en el arranque.
