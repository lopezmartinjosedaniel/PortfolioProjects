import {
  allowed,
  deleteMeans,
  householdNoticeKey,
  mark,
  parseMarks,
  prune,
  requestNoticeKey,
  returnedSince,
  snoozeOptions,
  unmark,
  visibility,
} from '../inboxActions';

const NOW = new Date(2026, 11, 26, 13, 5); // sábado 26 dic 2026, 13:05

describe('acciones de los avisos (0.78)', () => {
  it('claves estables por estado y por día', () => {
    expect(requestNoticeKey('a', 'open')).toBe('r:a:open');
    expect(requestNoticeKey('a', 'accepted')).not.toBe(requestNoticeKey('a', 'open'));
    expect(householdNoticeKey('t', '2026-12-26')).toBe('h:t:2026-12-26');
  });

  it('reglas por tipo (NT5)', () => {
    expect(allowed('pide', 'archive')).toBe(false);
    expect(allowed('pide', 'snooze')).toBe(true);
    expect(allowed('pide', 'delete')).toBe(true);
    expect(allowed('hogar', 'delete')).toBe(false);
    expect(allowed('hogar', 'archive')).toBe(true);
    expect(allowed('nov', 'archive') && allowed('nov', 'delete')).toBe(true);
    expect(deleteMeans('pide')).toBe('decline');
    expect(deleteMeans('pedido')).toBe('cancel');
    expect(deleteMeans('nov')).toBeNull();
  });

  it('archivar, aplazar, eliminar y devolver', () => {
    let m = mark({}, ['a'], 'archive', NOW);
    expect(visibility(m, 'a', NOW)).toBe('archived');
    m = mark(m, ['b'], 'snooze', NOW, new Date(NOW.getTime() + 3600_000));
    expect(visibility(m, 'b', NOW)).toBe('hidden');
    expect(visibility(m, 'b', new Date(NOW.getTime() + 2 * 3600_000))).toBe('live');
    m = mark(m, ['c'], 'delete', NOW);
    expect(visibility(m, 'c', NOW)).toBe('hidden');
    expect(visibility(unmark(m, ['a']), 'a', NOW)).toBe('live');
    expect(visibility(m, 'otro', NOW)).toBe('live');
  });

  it('lo aplazado que vuelve suma en la campana hasta que se ve', () => {
    const until = new Date(NOW.getTime() + 3600_000);
    const m = mark({}, ['b'], 'snooze', NOW, until);
    const later = new Date(NOW.getTime() + 2 * 3600_000);
    expect(returnedSince(m, ['b'], NOW, null)).toBe(0);
    expect(returnedSince(m, ['b'], later, NOW.toISOString())).toBe(1);
    expect(returnedSince(m, ['b'], later, later.toISOString())).toBe(0);
  });

  it('se olvida lo de hace más de 14 días', () => {
    const old = new Date(NOW.getTime() - 15 * 86_400_000);
    const m = { ...mark({}, ['viejo'], 'archive', old), ...mark({}, ['nuevo'], 'delete', NOW) };
    expect(Object.keys(prune(m, NOW))).toEqual(['nuevo']);
  });

  it('lee el ajuste guardado aunque esté roto', () => {
    expect(parseMarks(null)).toEqual({});
    expect(parseMarks('{roto')).toEqual({});
    expect(parseMarks('{"a":{"action":"archive","at":"x"}}').a.action).toBe('archive');
  });

  it('momentos para aplazar (NT3)', () => {
    const o = snoozeOptions(NOW);
    expect(o.map((x) => x.label)).toEqual(['En 1 hora', 'Esta tarde', 'Mañana', 'El lunes']);
    expect(o[1].until.getHours()).toBe(18);
    expect(o[3].until.getDay()).toBe(1);
    // Por la tarde no hay «Esta tarde»; el domingo, «El lunes» es mañana.
    const sunday = new Date(2026, 11, 27, 19, 0);
    expect(snoozeOptions(sunday).map((x) => x.label)).toEqual(['En 1 hora', 'Mañana']);
  });

  it('una petición que caduca no se aplaza más allá', () => {
    const cap = new Date(NOW.getTime() + 5 * 3600_000); // caduca a las 18:05
    const o = snoozeOptions(NOW, cap);
    const latest = cap.getTime() - 3600_000;
    o.forEach((x) => expect(x.until.getTime()).toBeLessThanOrEqual(latest));
    expect(new Set(o.map((x) => +x.until)).size).toBe(o.length);
  });
});
