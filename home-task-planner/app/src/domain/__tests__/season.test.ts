import {
  formatSeason,
  inSeason,
  nextSeasonStart,
  parseSeason,
  seasonDue,
  seasonLabel,
  seasonReturn,
} from '../season';

const summer = [4, 5, 6, 7, 8, 9];
const winter = [11, 12, 1, 2];

describe('temporadas (0.94, QC1)', () => {
  it('lee y guarda los meses', () => {
    expect(parseSeason('9,4,5,x,13,4')).toEqual([4, 5, 9]);
    expect(parseSeason('')).toBeNull();
    expect(parseSeason('1,2,3,4,5,6,7,8,9,10,11,12')).toBeNull();
    expect(formatSeason([6, 4])).toBe('4,6');
    expect(formatSeason([])).toBeNull();
  });

  it('salta al inicio de la temporada siguiente', () => {
    expect(inSeason('2026-05-10', summer)).toBe(true);
    expect(nextSeasonStart('2026-11-15', summer)).toBe('2027-04-01');
    expect(
      nextSeasonStart(
        '2026-10-15',
        winter.sort((a, b) => a - b),
      ),
    ).toBe('2026-11-01');
    // Vencida en septiembre y hoy es noviembre: no se arrastra; vuelve en abril.
    expect(seasonDue('2026-09-20', '2026-11-02', summer)).toBe('2027-04-01');
    // Vencida dentro de la temporada: sigue vencida.
    expect(seasonDue('2026-06-01', '2026-06-05', summer)).toBe('2026-06-01');
    // Toca más adelante, fuera de temporada.
    expect(seasonDue('2026-10-03', '2026-09-28', summer)).toBe('2027-04-01');
    expect(seasonDue('2026-10-03', '2026-09-28', null)).toBe('2026-10-03');
  });

  it('dice la temporada con palabras', () => {
    expect(seasonLabel(summer)).toBe('de abril a septiembre');
    expect(seasonLabel([1, 2, 11, 12])).toBe('de noviembre a febrero');
    expect(seasonLabel([1, 3, 5])).toBe('enero, marzo y mayo');
    expect(seasonLabel([7])).toBe('solo en julio');
    expect(seasonLabel(null)).toBe('todo el año');
    expect(seasonReturn('2026-12-28', summer)).toBe('vuelve en abril');
  });
});
