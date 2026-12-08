// Configuración de Expo: la base es app.json. Si existe google-services.json (lo escribe la CI
// desde la variable GOOGLE_SERVICES_JSON), se activa Firebase para los avisos al momento.
const fs = require('fs');
const path = require('path');

module.exports = ({ config, projectRoot }) => {
  const file = path.join(projectRoot, 'google-services.json');
  if (!fs.existsSync(file)) return config;
  return {
    ...config,
    android: { ...config.android, googleServicesFile: './google-services.json' },
  };
};
