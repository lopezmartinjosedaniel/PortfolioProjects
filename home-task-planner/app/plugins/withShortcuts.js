// Accesos directos del icono (0.63; «Temporizador» en 0.94, QC3): al mantener pulsado el icono de
// Hogarín salen «Añadir tarea», «Temporizador», «Tengo 15 minutos» y «Lo urgente» (Android
// enseña hasta 4). Son accesos estáticos de Android que abren
// enlaces de la propia app (hogarin://…), los mismos que usa el widget.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const SHORTCUTS = [
  { id: 'nueva', label: 'Añadir tarea', uri: 'hogarin://tarea/nueva' },
  { id: 'temporizador', label: 'Temporizador', uri: 'hogarin://temporizador' },
  { id: 'tanda', label: 'Tengo 15 minutos', uri: 'hogarin://tanda?min=15' },
  { id: 'urgente', label: 'Lo urgente', uri: 'hogarin://urgente' },
];

const escapeXml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** shortcuts.xml (pura, para probarla). */
function shortcutsXml(pkg) {
  const items = SHORTCUTS.map(
    (s) => `  <shortcut
    android:shortcutId="${s.id}"
    android:enabled="true"
    android:icon="@mipmap/ic_launcher"
    android:shortcutShortLabel="@string/hogarin_shortcut_${s.id}">
    <intent
      android:action="android.intent.action.VIEW"
      android:data="${escapeXml(s.uri)}"
      android:targetPackage="${pkg}"
      android:targetClass="${pkg}.MainActivity" />
  </shortcut>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
${items}
</shortcuts>
`;
}

function stringsXml() {
  const items = SHORTCUTS.map(
    (s) => `  <string name="hogarin_shortcut_${s.id}">${escapeXml(s.label)}</string>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
${items}
</resources>
`;
}

function withShortcuts(config) {
  const pkg = config.android?.package;
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');
      fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
      fs.mkdirSync(path.join(res, 'values'), { recursive: true });
      fs.writeFileSync(path.join(res, 'xml/hogarin_shortcuts.xml'), shortcutsXml(pkg));
      fs.writeFileSync(path.join(res, 'values/hogarin_shortcuts.xml'), stringsXml());
      return cfg;
    },
  ]);
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    const main = (app.activity ?? []).find((a) => a.$['android:name'] === '.MainActivity');
    if (main) {
      main['meta-data'] = (main['meta-data'] ?? []).filter(
        (m) => m.$['android:name'] !== 'android.app.shortcuts',
      );
      main['meta-data'].push({
        $: {
          'android:name': 'android.app.shortcuts',
          'android:resource': '@xml/hogarin_shortcuts',
        },
      });
    }
    return cfg;
  });
}

module.exports = withShortcuts;
module.exports.shortcutsXml = shortcutsXml;
module.exports.SHORTCUTS = SHORTCUTS;
