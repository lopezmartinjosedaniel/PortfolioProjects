# Icono de Hogarín

Desde la 0.74 el icono es el logo «L3»: la casa con chimenea y el ✓ dibujados con una sola línea
blanca sobre verde (`#2E7D5B`). `generar.js` toma el trazo de `app/src/domain/logo.ts` y saca todos
los PNG de `app/assets`: icono (sin ojos, igual que el monocromo desde la 0.115.1), icono adaptable de Android (dentro de su zona segura), monocromo sin
ojos y con trazo grueso para los iconos temáticos y las notificaciones, pantalla de arranque (sin ojos desde la 0.116 y dentro del círculo de 2/3 que recorta Android 12+; verde,
y oscura con el logo verde claro) con el nombre ya trazado (`app/src/domain/wordmark.ts`, Nunito Black con el ✓ en la í), y favicon. La ficha
de Ajustes rápidos usa el mismo trazo como vector (`modules/hogarin-android/.../hogarin_tile.xml`).

```sh
cd design/icono && NODE_PATH=$(npm root -g) node generar.js   # deja los PNG en out/
cp out/{icon,android-icon-*,splash-icon*,favicon}.png ../../app/assets/
```

`vista-previa.png` muestra cómo queda con las máscaras del launcher, a 48 px y en el arranque.
