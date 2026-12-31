// Icono de la app en fiestas (0.101, lienzo de UX 36, IC1 A e IC2 A). Android no deja cambiar el
// icono de una actividad, pero sí activar y desactivar «alias» de la actividad principal, cada uno
// con su icono. Este plugin:
// - copia los iconos de assets/festive-icons (los genera scripts/iconos-fiesta.mjs) a res/, con
//   el fondo de color de cada fiesta (0.105);
// - quita la entrada del lanzador de MainActivity y la pone en el alias HogarinIcon_default
//   (activo) y en uno por disfraz (inactivos), con los accesos directos del icono en todos;
// - el módulo nativo (HogarinAndroidModule.setLauncherIcon) cambia de alias al salir de la app.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const COSTUMES = [
  'christmas',
  'newYear',
  'kings',
  'carnival',
  'valentine',
  'halloween',
  'muertos',
  'anniversary',
  'women',
  'earth',
  'pride',
  'easter',
  'lantern',
  'lights',
  'diya',
  'holi',
  'lunarLantern',
  'nowruz',
  // Días internacionales (0.105, lienzo 44.7): el color de la fecha con un símbolo pequeño.
  'water',
  'zeroWaste',
  'health',
  'families',
  'environment',
  'domesticWork',
  'peace',
  'food',
  'care',
  'endViolence',
  'disability',
  'volunteers',
  'humanRights',
];

/** Nombre de recurso de Android (minúsculas): «lunarLantern» → «hogarin_icon_lunarlantern». */
const resName = (costume) => `hogarin_icon_${costume.toLowerCase()}`;

/** Icono adaptable de un disfraz: su fondo de color (0.105) y su primer plano; el monocromo de siempre. */
function adaptiveXml(costume) {
  return `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@drawable/${resName(costume)}_bg"/>
  <foreground android:drawable="@drawable/${resName(costume)}_fg"/>
  <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
}

const LAUNCHER = 'android.intent.category.LAUNCHER';
const MAIN = 'android.intent.action.MAIN';

const isLauncherFilter = (f) =>
  (f.action ?? []).some((a) => a.$['android:name'] === MAIN) &&
  (f.category ?? []).some((c) => c.$['android:name'] === LAUNCHER);

/** Cambia el manifiesto (pura, para probarla). */
function applyAliases(manifest) {
  const app = manifest.application[0];
  const main = (app.activity ?? []).find((a) => a.$['android:name'] === '.MainActivity');
  if (!main) return manifest;
  main['intent-filter'] = (main['intent-filter'] ?? []).filter((f) => !isLauncherFilter(f));
  // Los accesos directos del icono (withShortcuts) van con la entrada del lanzador. Se ponen con
  // su recurso, sin depender del orden en que corran los plugins.
  main['meta-data'] = (main['meta-data'] ?? []).filter(
    (m) => m.$['android:name'] !== 'android.app.shortcuts',
  );
  const alias = (name, icon, enabled) => ({
    $: {
      'android:name': `.HogarinIcon_${name}`,
      'android:enabled': String(enabled),
      'android:exported': 'true',
      'android:icon': icon,
      'android:roundIcon': icon,
      'android:label': '@string/app_name',
      'android:targetActivity': '.MainActivity',
    },
    'intent-filter': [
      {
        action: [{ $: { 'android:name': MAIN } }],
        category: [{ $: { 'android:name': LAUNCHER } }],
      },
    ],
    'meta-data': [
      {
        $: {
          'android:name': 'android.app.shortcuts',
          'android:resource': '@xml/hogarin_shortcuts',
        },
      },
    ],
  });
  app['activity-alias'] = [
    ...(app['activity-alias'] ?? []).filter(
      (a) => !String(a.$['android:name']).startsWith('.HogarinIcon_'),
    ),
    alias('default', '@mipmap/ic_launcher', true),
    ...COSTUMES.map((c) => alias(c, `@mipmap/${resName(c)}`, false)),
  ];
  return manifest;
}

function withFestiveIcons(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');
      const from = path.join(cfg.modRequest.projectRoot, 'assets/festive-icons');
      for (const dir of ['drawable-nodpi', 'mipmap-nodpi', 'mipmap-anydpi-v26']) {
        fs.mkdirSync(path.join(res, dir), { recursive: true });
      }
      for (const c of COSTUMES) {
        fs.copyFileSync(
          path.join(from, `${c}.png`),
          path.join(res, 'drawable-nodpi', `${resName(c)}_fg.png`),
        );
        fs.copyFileSync(
          path.join(from, `bg-${c}.png`),
          path.join(res, 'drawable-nodpi', `${resName(c)}_bg.png`),
        );
        fs.copyFileSync(
          path.join(from, `legacy-${c}.png`),
          path.join(res, 'mipmap-nodpi', `${resName(c)}.png`),
        );
        fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', `${resName(c)}.xml`), adaptiveXml(c));
      }
      return cfg;
    },
  ]);
  return withAndroidManifest(config, (cfg) => {
    applyAliases(cfg.modResults.manifest);
    return cfg;
  });
}

module.exports = withFestiveIcons;
module.exports.applyAliases = applyAliases;
module.exports.adaptiveXml = adaptiveXml;
module.exports.COSTUMES = COSTUMES;
module.exports.resName = resName;
