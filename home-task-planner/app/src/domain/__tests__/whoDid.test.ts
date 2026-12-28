import { canSaveDone, doneByLabel, doneChanges, sameWho, stepMinutes, toggleWho } from '../whoDid';

const people = [
  { id: 'a', name: 'Ana' },
  { id: 'l', name: 'Luis' },
];

describe('quién la hizo', () => {
  it('nombra a las personas, con «ti» primero', () => {
    expect(doneByLabel(['a'], people, 'a')).toBe('ti');
    expect(doneByLabel(['l'], people, 'a')).toBe('Luis');
    expect(doneByLabel(['l', 'a'], people, 'a')).toBe('ti y Luis');
    expect(doneByLabel(['x'], people, 'a')).toBe('alguien');
  });

  it('marca y desmarca personas; el orden no cuenta', () => {
    expect(toggleWho(['a'], 'l')).toEqual(['a', 'l']);
    expect(toggleWho(['a', 'l'], 'a')).toEqual(['l']);
    expect(sameWho(['a', 'l'], ['l', 'a'])).toBe(true);
    expect(sameWho(['a'], ['a', 'l'])).toBe(false);
  });

  it('detecta los cambios y solo deja guardar si los hay', () => {
    const saved = { memberIds: ['a'], minutes: 20 };
    expect(doneChanges(saved, { memberIds: ['a'], minutes: 20 })).toEqual([]);
    expect(canSaveDone(saved, { memberIds: ['a'], minutes: 20 })).toBe(false);
    expect(doneChanges(saved, { memberIds: ['l'], minutes: 20 })).toEqual(['who']);
    expect(doneChanges(saved, { memberIds: ['l', 'a'], minutes: 25 })).toEqual(['who', 'minutes']);
    expect(canSaveDone(saved, { memberIds: ['l'] })).toBe(true);
    // Sin nadie no se puede guardar.
    expect(canSaveDone(saved, { memberIds: [], minutes: 25 })).toBe(false);
    expect(canSaveDone(saved, { memberIds: ['a'], minutes: 0 })).toBe(false);
  });

  it('sube y baja minutos de 5 en 5, sin salirse', () => {
    expect(stepMinutes(20, 1)).toBe(25);
    expect(stepMinutes(22, 1)).toBe(25);
    expect(stepMinutes(22, -1)).toBe(20);
    expect(stepMinutes(5, -1)).toBe(1);
    expect(stepMinutes(1440, 1)).toBe(1440);
  });
});
