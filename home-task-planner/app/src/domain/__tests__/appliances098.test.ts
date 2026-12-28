import {
  APPLIANCE_CATALOG,
  cleanField,
  defaultRoom,
  kindOf,
  parseSeen,
  warrantyAlerts,
  warrantyState,
} from '../appliances';

describe('mantenimiento (0.98, MA)', () => {
  it('el catálogo tiene 12 aparatos y «Otro»', () => {
    expect(APPLIANCE_CATALOG).toHaveLength(13);
    expect(APPLIANCE_CATALOG.filter((k) => k.tasks.length > 0)).toHaveLength(12);
    expect(new Set(APPLIANCE_CATALOG.map((k) => k.id)).size).toBe(13);
    for (const k of APPLIANCE_CATALOG) {
      for (const t of k.tasks) {
        expect(t.frequencyDays).toBeGreaterThan(1);
        expect(t.frequencyDays).toBeLessThanOrEqual(365);
        expect(t.title.length).toBeLessThanOrEqual(60);
      }
    }
    expect(kindOf('no-existe').id).toBe('otro');
  });

  it('sugiere la habitación donde suele estar', () => {
    const rooms = [
      { id: 'r1', type: 'salon' },
      { id: 'r2', type: 'cocina' },
    ];
    expect(defaultRoom(kindOf('lavavajillas'), rooms)).toBe('r2');
    expect(defaultRoom(kindOf('caldera'), rooms)).toBe('r2');
    expect(defaultRoom(kindOf('otro'), rooms)).toBe('r1');
    expect(defaultRoom(kindOf('otro'), [])).toBeNull();
  });

  it('avisa un mes antes de que acabe la garantía, hasta «Vale»', () => {
    const list = [
      { id: 'a', name: 'Lavadora', warrantyUntil: '2027-04-20' },
      { id: 'b', name: 'Nevera', warrantyUntil: '2027-08-01' },
      { id: 'c', name: 'Horno', warrantyUntil: '2027-03-01' },
      { id: 'd', name: 'Caldera', warrantyUntil: null },
    ];
    expect(warrantyAlerts(list, '2027-04-01')).toEqual([
      { id: 'a', name: 'Lavadora', until: '2027-04-20', days: 19 },
    ]);
    expect(warrantyAlerts(list, '2027-04-01', ['a:2027-04-20'])).toEqual([]);
    // Si cambia la fecha, se vuelve a avisar.
    expect(warrantyAlerts(list, '2027-04-01', ['a:2027-01-01'])).toHaveLength(1);
    expect(warrantyState('2027-04-20', '2027-04-01')).toBe('soon');
    expect(warrantyState('2027-08-01', '2027-04-01')).toBe('ok');
    expect(warrantyState('2027-03-01', '2027-04-01')).toBe('over');
    expect(warrantyState(null, '2027-04-01')).toBe('none');
  });

  it('limpia los textos y lee con cuidado lo guardado', () => {
    expect(cleanField('  Bosch   Serie 4 ', 60)).toBe('Bosch Serie 4');
    expect(cleanField('   ', 60)).toBeNull();
    expect(cleanField('x'.repeat(80), 60)).toHaveLength(60);
    expect(parseSeen('["a:2027-01-01", 3]')).toEqual(['a:2027-01-01']);
    expect(parseSeen('roto')).toEqual([]);
  });
});
