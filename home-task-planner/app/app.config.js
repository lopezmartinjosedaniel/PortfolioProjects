// Configuración de Expo: la base es app.json.
// - Si existe google-services.json (lo escribe la CI desde la variable GOOGLE_SERVICES_JSON), se
//   activa Firebase para los avisos al momento.
// - Con HOGARIN_VARIANT=dev (la CI de develop) sale «Hogarín Dev»: otra app (app.hogarin.dev) que
//   se instala junto a la normal, con el icono marcado «DEV» y su propio servidor de pruebas.
const fs = require('fs');
const path = require('path');

module.exports = ({ config, projectRoot }) => {
  let out = config;
  if (process.env.HOGARIN_VARIANT === 'dev') {
    out = {
      ...out,
      name: 'Hogarín Dev',
      icon: './assets/dev/icon.png',
      android: {
        ...out.android,
        package: 'app.hogarin.dev',
        adaptiveIcon: {
          ...out.android?.adaptiveIcon,
          foregroundImage: './assets/dev/android-icon-foreground.png',
        },
      },
      extra: { ...out.extra, variant: 'dev' },
    };
  }
  const file = path.join(projectRoot, 'google-services.json');
  if (!fs.existsSync(file)) return out;
  return {
    ...out,
    android: { ...out.android, googleServicesFile: './google-services.json' },
  };
};
