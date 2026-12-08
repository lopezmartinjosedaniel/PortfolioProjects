// Android 11+ solo deja abrir otra app si se declara en <queries>. Hogarín abre Bring!
// (lista de la compra) por su paquete; sin esto, el móvil diría que no está instalada.
const { withAndroidManifest } = require('expo/config-plugins');

const PACKAGES = ['ch.publisheria.bring'];

module.exports = function withBringQuery(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.queries = manifest.queries ?? [{}];
    const queries = manifest.queries[0];
    queries.package = queries.package ?? [];
    for (const name of PACKAGES) {
      if (!queries.package.some((p) => p.$?.['android:name'] === name)) {
        queries.package.push({ $: { 'android:name': name } });
      }
    }
    return cfg;
  });
};
