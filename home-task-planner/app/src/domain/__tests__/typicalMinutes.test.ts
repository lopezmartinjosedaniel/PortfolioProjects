import { ROOM_TEMPLATES } from '../templates';
import { estimateLabel, typicalMinutes, typicalMinutesFor } from '../typicalMinutes';

describe('duración típica', () => {
  it('todas las tareas de las plantillas tienen su tiempo típico', () => {
    for (const room of ROOM_TEMPLATES) {
      for (const task of room.tasks) {
        expect([task.title, typicalMinutesFor(task.title)]).toEqual([
          task.title,
          expect.any(Number),
        ]);
      }
    }
  });

  it('distingue tareas parecidas', () => {
    expect(typicalMinutesFor('Sacar la basura')).toBe(5);
    expect(typicalMinutesFor('Hacer la cama')).toBe(3);
    expect(typicalMinutesFor('Cambiar las sábanas')).toBe(15);
    expect(typicalMinutesFor('Fregar los platos')).toBe(15);
    expect(typicalMinutesFor('Fregar el suelo')).toBe(20);
    expect(typicalMinutesFor('Limpiar el baño')).toBe(30);
    expect(typicalMinutesFor('Planchar')).toBe(45);
    expect(typicalMinutesFor('LIMPIAR LOS CRISTALES')).toBe(30);
  });

  it('sin parecido usa la intensidad', () => {
    expect(typicalMinutesFor('Llamar al fontanero')).toBeNull();
    expect(typicalMinutes('Llamar al fontanero', 1)).toBe(10);
    expect(typicalMinutes('Llamar al fontanero', 3)).toBe(45);
    expect(typicalMinutes('Sacar la basura', 3)).toBe(5);
  });

  it('dice si es aproximado o medido', () => {
    expect(estimateLabel(15, 0)).toMatch(/aproximado/);
    expect(estimateLabel(12, 1)).toMatch(/medido.*una vez/);
    expect(estimateLabel(12, 9)).toMatch(/últimas 5 veces/);
  });
});
