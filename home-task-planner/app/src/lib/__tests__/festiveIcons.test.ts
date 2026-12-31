import fs from 'fs';
import path from 'path';

import { ALL_COSTUMES } from '@/domain/festive';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require('../../../plugins/withFestiveIcons');

type Node = { $: Record<string, string>; [k: string]: unknown };

const manifest = () => ({
  application: [
    {
      activity: [
        {
          $: { 'android:name': '.MainActivity' },
          'intent-filter': [
            {
              action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
              category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
            },
            {
              action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
              data: [{ $: { 'android:scheme': 'hogarin' } }],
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
        },
      ],
    },
  ],
});

describe('icono de la app en fiestas (0.101, IC1)', () => {
  it('hay un icono por disfraz, generado', () => {
    expect(plugin.COSTUMES).toEqual(ALL_COSTUMES);
    const dir = path.join(__dirname, '../../../assets/festive-icons');
    for (const c of ALL_COSTUMES) {
      expect(fs.existsSync(path.join(dir, `${c}.png`))).toBe(true);
      expect(fs.existsSync(path.join(dir, `legacy-${c}.png`))).toBe(true);
      // 0.105 (DF4 B): cada fiesta con su fondo de color.
      expect(fs.existsSync(path.join(dir, `bg-${c}.png`))).toBe(true);
    }
    expect(plugin.resName('lunarLantern')).toBe('hogarin_icon_lunarlantern');
    expect(plugin.adaptiveXml('pride')).toContain('@drawable/hogarin_icon_pride_fg');
    expect(plugin.adaptiveXml('pride')).toContain('@drawable/hogarin_icon_pride_bg');
    expect(plugin.adaptiveXml('pride')).toContain('@mipmap/ic_launcher_monochrome');
  });

  it('la entrada del lanzador pasa a los alias; solo el de siempre activo', () => {
    const m = plugin.applyAliases(manifest());
    const app = m.application[0];
    const main = app.activity[0];
    // MainActivity sigue abriendo los enlaces, pero ya no sale en el lanzador.
    expect(main['intent-filter']).toHaveLength(1);
    expect(main['meta-data']).toHaveLength(0);
    const aliases: Node[] = app['activity-alias'];
    expect(aliases).toHaveLength(ALL_COSTUMES.length + 1);
    const enabled = aliases.filter((a) => a.$['android:enabled'] === 'true');
    expect(enabled.map((a) => a.$['android:name'])).toEqual(['.HogarinIcon_default']);
    for (const a of aliases) {
      expect(a.$['android:targetActivity']).toBe('.MainActivity');
      expect(JSON.stringify(a['meta-data'])).toContain('@xml/hogarin_shortcuts');
    }
    // Aplicarlo dos veces no duplica nada.
    expect(plugin.applyAliases(m).application[0]['activity-alias']).toHaveLength(
      ALL_COSTUMES.length + 1,
    );
  });
});
