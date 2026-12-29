import {
  BUG_FIELD_MAX,
  TRAIL_MAX,
  buildBugReport,
  bugProblem,
  deviceLine,
  lastPlace,
  placeOptions,
  pushTrail,
  screenLabel,
  type BugDraft,
} from '../bugReport';

const draft: BugDraft = {
  what: '  Al marcar «Fregar» no se tacha ',
  where: 'Hoy',
  doing: 'Marcar la tarea desde la lista',
  expected: 'Que saliera hecha',
  result: 'nada',
  resultText: '',
  platform: 'android',
  app: '0.100.0',
  os: '15',
  model: 'Google Pixel 8',
};

describe('Reportar un error (0.100, RE1–RE5)', () => {
  it('solo pide qué falla', () => {
    expect(bugProblem({ what: '  ' })).toBe('Cuenta qué falla.');
    expect(bugProblem({ what: 'algo' })).toBeNull();
    expect(
      buildBugReport({ ...draft, where: null, doing: '', expected: '', result: null }),
    ).not.toBeNull();
    expect(buildBugReport({ ...draft, what: ' ' })).toBeNull();
  });

  it('arma los apartados y el texto del correo en orden', () => {
    const built = buildBugReport(draft)!;
    expect(built.report).toEqual({
      where: 'Hoy',
      doing: 'Marcar la tarea desde la lista',
      expected: 'Que saliera hecha',
      result: 'nada',
      result_text: null,
      platform: 'android',
      app: '0.100.0',
      os: '15',
      model: 'Google Pixel 8',
    });
    expect(built.body.split('\n')).toEqual([
      'Al marcar «Fregar» no se tacha',
      '',
      'Dónde: Hoy',
      'Qué estaba haciendo: Marcar la tarea desde la lista',
      'Qué esperaba: Que saliera hecha',
      'Qué ha hecho la app: No hizo nada',
      'Dispositivo: Android 15 · Google Pixel 8 · Hogarín 0.100.0',
    ]);
  });

  it('lo vacío sale como «—» y lo largo se recorta', () => {
    const built = buildBugReport({
      ...draft,
      doing: 'x'.repeat(BUG_FIELD_MAX + 50),
      expected: '',
      result: 'mensaje',
      resultText: 'Algo ha ido mal',
    })!;
    expect(built.report.doing).toHaveLength(BUG_FIELD_MAX);
    expect(built.body).toContain('Qué esperaba: —');
    expect(built.body).toContain('Qué ha hecho la app: Un mensaje de error: Algo ha ido mal');
  });

  it('el dispositivo se puede cambiar', () => {
    expect(deviceLine({ platform: 'android', os: '15', model: '?' })).toBe('Android 15');
    expect(deviceLine({ platform: 'ios', os: '15', model: 'Pixel' })).toBe('iOS');
    expect(buildBugReport({ ...draft, platform: 'otro' })!.body).toContain('Dispositivo: Otro');
  });

  it('«Dónde» sale de la última pantalla conocida', () => {
    expect(screenLabel('/tarea/[id]')).toBe('Ficha de tarea');
    expect(screenLabel('/reportar')).toBeNull();
    expect(screenLabel('/rara')).toBeNull();
    expect(lastPlace(['/hoy', '/tarea/[id]', '/reportar'])).toBe('Ficha de tarea');
    expect(lastPlace(['/rara'])).toBeNull();
    expect(placeOptions('Ficha de tarea')[0]).toBe('Ficha de tarea');
    expect(placeOptions('Hoy').filter((p) => p === 'Hoy')).toHaveLength(1);
    expect(placeOptions(null)[0]).toBe('Hoy');
  });

  it('el rastro no repite la última y tiene tope', () => {
    let t: string[] = [];
    t = pushTrail(t, '/hoy');
    t = pushTrail(t, '/hoy');
    expect(t).toEqual(['/hoy']);
    for (let i = 0; i < 20; i++) t = pushTrail(t, `/p${i}`);
    expect(t).toHaveLength(TRAIL_MAX);
    expect(t[t.length - 1]).toBe('/p19');
  });
});
