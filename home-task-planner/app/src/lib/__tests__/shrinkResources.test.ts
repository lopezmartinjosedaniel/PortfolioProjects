import fs from 'fs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require('../../../plugins/withShrinkResources');

describe('APK más pequeño (RN2 A, 0.115)', () => {
  it('protege las imágenes del JavaScript, las fuentes y los raw', () => {
    expect(plugin.KEEP).toEqual(
      expect.arrayContaining(['@drawable/assets_*', '@drawable/node_modules_*', '@font/*']),
    );
  });

  it('está en la configuración de la app', () => {
    const app = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../app.json'), 'utf8'));
    expect(app.expo.plugins).toContain('./plugins/withShrinkResources');
  });
});
