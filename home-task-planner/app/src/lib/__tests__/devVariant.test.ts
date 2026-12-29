// «Hogarín Dev» (29-12-2026): la variante de develop es otra app, con su icono y sin tocar la normal.
/* eslint-disable @typescript-eslint/no-require-imports */
const appConfig = require('../../../app.config.js');
const base = require('../../../app.json').expo;

describe('variante Hogarín Dev', () => {
  const prev = process.env.HOGARIN_VARIANT;
  afterEach(() => {
    process.env.HOGARIN_VARIANT = prev;
  });

  it('sin variante deja la app normal', () => {
    delete process.env.HOGARIN_VARIANT;
    const c = appConfig({ config: base, projectRoot: '/nada' });
    expect(c.android.package).toBe('app.hogarin');
    expect(c.name).toBe('Hogarín');
  });

  it('con HOGARIN_VARIANT=dev es otra app con icono «DEV»', () => {
    process.env.HOGARIN_VARIANT = 'dev';
    const c = appConfig({ config: base, projectRoot: '/nada' });
    expect(c.android.package).toBe('app.hogarin.dev');
    expect(c.name).toBe('Hogarín Dev');
    expect(c.icon).toBe('./assets/dev/icon.png');
    expect(c.android.adaptiveIcon.foregroundImage).toBe('./assets/dev/android-icon-foreground.png');
    expect(c.android.adaptiveIcon.backgroundColor).toBe(base.android.adaptiveIcon.backgroundColor);
    expect(c.extra.variant).toBe('dev');
  });
});
