// RN2 A (0.115): APK más pequeño. R8 ya reduce el código desde Expo 58 (la plantilla trae
// android.enableMinifyInReleaseBuilds=true); esto quita además los recursos de Android que nada
// usa (sobre todo de bibliotecas).
//
// Las imágenes del JavaScript (require('…png')) se copian a res/ al compilar y se cargan por su
// nombre, sin referencia que Android pueda ver: se protegen aquí con tools:keep para que no se
// borren. Las fuentes y los archivos raw también. Los iconos de fiesta, las vistas previas de los
// widgets y el icono de los avisos se referencian desde el manifiesto o el XML y se conservan solos.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const KEEP = ['@drawable/assets_*', '@drawable/node_modules_*', '@raw/*', '@font/*'];

const KEEP_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- Lo genera plugins/withShrinkResources.js: recursos que se cargan por su nombre. -->
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="${KEEP.join(',')}" />
`;

function withShrinkResources(config) {
  config = withGradleProperties(config, (cfg) => {
    const set = (key, value) => {
      cfg.modResults = cfg.modResults.filter((p) => !(p.type === 'property' && p.key === key));
      cfg.modResults.push({ type: 'property', key, value });
    };
    set('android.enableMinifyInReleaseBuilds', 'true');
    set('android.enableShrinkResourcesInReleaseBuilds', 'true');
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/raw');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'hogarin_keep.xml'), KEEP_XML);
      return cfg;
    },
  ]);
}

module.exports = withShrinkResources;
module.exports.KEEP = KEEP;
