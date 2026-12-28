// eslint-disable-next-line @typescript-eslint/no-require-imports
const { shortcutsXml, SHORTCUTS } = require('../../../plugins/withShortcuts');

describe('accesos directos del icono', () => {
  it('abren enlaces de la app en la actividad principal', () => {
    const xml: string = shortcutsXml('app.hogarin');
    expect(SHORTCUTS.map((s: { uri: string }) => s.uri)).toEqual([
      'hogarin://tarea/nueva',
      'hogarin://temporizador',
      'hogarin://tanda?min=15',
      'hogarin://urgente',
    ]);
    expect(xml).toContain('android:targetClass="app.hogarin.MainActivity"');
    expect(xml).toContain('@string/hogarin_shortcut_tanda');
  });
});
