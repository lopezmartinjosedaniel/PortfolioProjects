import { ALL_OF_US, doneByLabel, whoIds, whoOptions, whoValue } from '../whoDid';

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

  it('ofrece cada persona y «Ambos», y traduce la elección', () => {
    expect(whoOptions(people, 'a').map((o) => o.label)).toEqual(['Ana (tú)', 'Luis', 'Ambos']);
    expect(whoOptions([people[0]], 'a').map((o) => o.label)).toEqual(['Ana (tú)']);
    expect(whoValue(['a', 'l'], people)).toBe(ALL_OF_US);
    expect(whoValue(['l'], people)).toBe('l');
    expect(whoIds(ALL_OF_US, people)).toEqual(['a', 'l']);
    expect(whoIds('l', people)).toEqual(['l']);
  });
});
