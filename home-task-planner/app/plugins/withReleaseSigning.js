// Firma del APK (0.58). La plantilla de Expo firma la versión «release» con la clave de pruebas
// pública (debug.keystore, igual en todos los proyectos): cualquiera podría firmar otro APK que
// se instale encima de Hogarín y lea sus datos. Si la compilación recibe una clave propia por
// variables de entorno, la usa; si no, se queda la de pruebas (para compilar sin secretos).
//   HOGARIN_KEYSTORE           ruta del .jks
//   HOGARIN_KEYSTORE_PASSWORD  contraseña del almacén
//   HOGARIN_KEY_ALIAS          alias de la clave
//   HOGARIN_KEY_PASSWORD       contraseña de la clave (si falta, la del almacén)
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// hogarin: firma propia';

const SIGNING = `
    ${MARK}
    if (System.getenv('HOGARIN_KEYSTORE')) {
        signingConfigs {
            hogarin {
                storeFile file(System.getenv('HOGARIN_KEYSTORE'))
                storePassword System.getenv('HOGARIN_KEYSTORE_PASSWORD')
                keyAlias System.getenv('HOGARIN_KEY_ALIAS')
                keyPassword System.getenv('HOGARIN_KEY_PASSWORD') ?: System.getenv('HOGARIN_KEYSTORE_PASSWORD')
            }
        }
        buildTypes.release.signingConfig signingConfigs.hogarin
    }
`;

/** Añade la firma propia al final del bloque android { … } (pura, para probarla). */
function addReleaseSigning(gradle) {
  if (gradle.includes(MARK)) return gradle;
  const start = gradle.search(/^android\s*\{/m);
  if (start < 0) throw new Error('withReleaseSigning: no encuentro el bloque android { }');
  // Cierre del bloque: la llave que vuelve la profundidad a cero.
  let depth = 0;
  for (let i = gradle.indexOf('{', start); i < gradle.length; i++) {
    if (gradle[i] === '{') depth++;
    else if (gradle[i] === '}' && --depth === 0) {
      return gradle.slice(0, i) + SIGNING + gradle.slice(i);
    }
  }
  throw new Error('withReleaseSigning: bloque android { } sin cerrar');
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.addReleaseSigning = addReleaseSigning;
