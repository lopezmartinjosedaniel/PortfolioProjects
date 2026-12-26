import { parseQuickTask, quickWhenLabel } from '../quickAdd';

// 2026-12-15 es martes.
const today = '2026-12-15';
const rooms = [
  { id: 'r1', name: 'Cocina' },
  { id: 'r2', name: 'Baño' },
  { id: 'r3', name: 'Baño de invitados' },
  { id: 'r4', name: 'Salón' },
];
const p = (t: string) => parseQuickTask(t, today, rooms);

describe('añadir rápido', () => {
  it('sin indicaciones: el nombre, semanal y sin habitación', () => {
    expect(p('  limpiar el horno ')).toEqual({
      title: 'Limpiar el horno',
      frequencyDays: 7,
      recurrence: null,
      oneOff: false,
      date: null,
      roomId: null,
    });
  });

  it('entiende cada N días, semanas y meses', () => {
    expect(p('Regar las plantas cada 3 días')).toMatchObject({
      title: 'Regar las plantas',
      frequencyDays: 3,
    });
    expect(p('cambiar sábanas cada dos semanas').frequencyDays).toBe(14);
    expect(p('Limpiar filtros cada mes').frequencyDays).toBe(30);
    expect(p('fregar a diario').frequencyDays).toBe(1);
    expect(p('Aspirar semanalmente')).toMatchObject({ title: 'Aspirar', frequencyDays: 7 });
  });

  it('entiende días de la semana', () => {
    expect(p('Sacar la basura los martes y viernes')).toMatchObject({
      title: 'Sacar la basura',
      recurrence: 'w:1,4',
      frequencyDays: 1,
    });
    expect(p('Reciclaje cada sábado').recurrence).toBe('w:5');
    expect(p('Cama de lunes a viernes').recurrence).toBe('w:0,1,2,3,4');
    expect(p('regar lunes, miércoles y viernes').recurrence).toBeNull();
    expect(p('regar los lunes, miércoles y viernes').recurrence).toBe('w:0,2,4');
  });

  it('entiende hoy, mañana y un día concreto como una vez', () => {
    expect(p('Llamar al fontanero mañana')).toMatchObject({
      title: 'Llamar al fontanero',
      oneOff: true,
      date: '2026-12-16',
    });
    expect(p('pagar la luz hoy').date).toBe(today);
    expect(p('comprar bombillas el lunes').date).toBe('2026-12-21');
    expect(p('montar la estantería una vez')).toMatchObject({ oneOff: true, date: null });
  });

  it('reconoce la habitación, la más concreta primero, sin tildes', () => {
    expect(p('Limpiar espejo en el baño de invitados cada semana')).toMatchObject({
      title: 'Limpiar espejo',
      roomId: 'r3',
    });
    expect(p('Fregar suelo de la cocina cada 2 días')).toMatchObject({
      title: 'Fregar suelo',
      roomId: 'r1',
      frequencyDays: 2,
    });
    expect(p('quitar el polvo en el salon').roomId).toBe('r4');
  });

  it('describe lo que ha entendido', () => {
    expect(quickWhenLabel(p('regar cada 3 días'), today)).toBe('Cada 3 días');
    expect(quickWhenLabel(p('basura los martes y viernes'), today)).toBe('Los martes y viernes');
    expect(quickWhenLabel(p('fontanero mañana'), today)).toBe('Una vez, mañana');
    expect(quickWhenLabel(p('horno'), today)).toBe('Semanal');
  });
});
