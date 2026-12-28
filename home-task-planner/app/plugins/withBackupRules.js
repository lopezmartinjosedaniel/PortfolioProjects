// Copia de seguridad de Android (Auto Backup y paso a un móvil nuevo): guarda la base de datos
// (carpeta SQLite: el hogar, la sesión y la copia del código de recuperación) y las preferencias,
// pero no el almacén seguro (sus claves no salen del móvil y no se podría descifrar).
// Así, al reinstalar, la app recupera el hogar sola (pendientes D4). Sustituye a las reglas de
// expo-secure-store, que solo guardan las preferencias.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const RULES = `
    <include domain="file" path="SQLite/"/>
    <include domain="sharedpref" path="."/>
    <exclude domain="sharedpref" path="SecureStore"/>`;

// En la nube, solo si la copia va cifrada de extremo a extremo (el móvil tiene bloqueo de
// pantalla): la base de datos lleva la sesión y la copia del código (0.58). Android 9–11 lo
// pide por archivo con requireFlags; Android 12+, con disableIfNoEncryption.
const RULES_ENCRYPTED = RULES.replace(
  /<include ([^>]*)\/>/g,
  '<include $1 requireFlags="clientSideEncryption"/>',
);

const FULL_BACKUP = `<?xml version="1.0" encoding="utf-8"?>
<!-- Android 11 y anteriores -->
<full-backup-content>${RULES_ENCRYPTED}
</full-backup-content>
`;

const EXTRACTION = `<?xml version="1.0" encoding="utf-8"?>
<!-- Android 12 y posteriores -->
<data-extraction-rules>
  <cloud-backup disableIfNoEncryption="true">${RULES}
  </cloud-backup>
  <device-transfer>${RULES}
  </device-transfer>
</data-extraction-rules>
`;

module.exports = function withBackupRules(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'hogarin_backup_rules.xml'), FULL_BACKUP);
      fs.writeFileSync(path.join(dir, 'hogarin_data_extraction_rules.xml'), EXTRACTION);
      return cfg;
    },
  ]);
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    app.$['android:allowBackup'] = 'true';
    app.$['android:fullBackupContent'] = '@xml/hogarin_backup_rules';
    app.$['android:dataExtractionRules'] = '@xml/hogarin_data_extraction_rules';
    return cfg;
  });
};
