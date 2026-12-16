import {
  duplicatePairs,
  findDuplicate,
  pairKey,
  parseDismissed,
  similarTitles,
  titleWords,
} from '../duplicates';

describe('tareas duplicadas', () => {
  it('compara sin tildes, artículos ni plurales', () => {
    expect(titleWords('Fregar los platos')).toEqual(['fregar', 'plato']);
    expect(titleWords('Cambiar las sábanas')).toEqual(['cambiar', 'sabana']);
    expect(titleWords('Limpiar los cristales')).toEqual(['limpiar', 'cristal']);
    expect(similarTitles('Sacar la basura', 'sacar basura')).toBe(true);
    expect(similarTitles('Fregar los platos', 'fregar plato')).toBe(true);
    expect(similarTitles('Regar las plantas!', 'Regar plantas')).toBe(true);
  });

  it('no confunde tareas distintas', () => {
    expect(similarTitles('Fregar los platos', 'Fregar el suelo')).toBe(false);
    expect(similarTitles('Fregar los platos', 'Fregar los platos y vasos')).toBe(false);
    expect(similarTitles('Hacer la cama', 'Cambiar las sábanas')).toBe(false);
    expect(similarTitles('', 'Algo')).toBe(false);
  });

  it('casi iguales con varias palabras cuentan', () => {
    expect(
      similarTitles('Limpiar el polvo de las estanterías', 'Limpiar polvo estanterías salón'),
    ).toBe(true);
  });

  const tasks = [
    { id: 't1', title: 'Sacar la basura', roomId: 'cocina' },
    { id: 't2', title: 'Regar las plantas', roomId: 'terraza' },
    { id: 't3', title: 'Sacar basura', roomId: 'cocina' },
    { id: 't4', title: 'Sacar la basura', roomId: 'bano' },
  ];

  it('busca al crear solo en las habitaciones elegidas', () => {
    expect(findDuplicate('sacar basura', ['cocina'], tasks)?.id).toBe('t1');
    expect(findDuplicate('sacar basura', ['salon'], tasks)).toBeNull();
    expect(findDuplicate('Sacar la basura', ['cocina'], tasks, 't1')?.id).toBe('t3');
    expect(findDuplicate('  ', ['cocina'], tasks)).toBeNull();
  });

  it('agrupa por parejas en la misma habitación y respeta «no son la misma»', () => {
    expect(duplicatePairs(tasks).map(([a, b]) => [a.id, b.id])).toEqual([['t1', 't3']]);
    const dismissed = parseDismissed(pairKey('t3', 't1'));
    expect(duplicatePairs(tasks, dismissed)).toEqual([]);
    expect(parseDismissed(null).size).toBe(0);
  });
});
