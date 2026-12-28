import { catchUpCandidates, showCatchUpCard, CATCH_UP_MIN } from '../catchUp';

const T = '2026-12-28';
const base = {
  due: '2026-12-25',
  oneOff: false,
  waiting: false,
  mode: 'rotating' as const,
  assignedMemberId: 'me' as string | null,
};

describe('ponerse al día (0.89, QA1)', () => {
  it('solo vencidas de otros días, mías o sin asignar, ni puntuales ni conjuntas', () => {
    const list = [
      { ...base, id: 'mia' },
      { ...base, id: 'sin', assignedMemberId: null },
      { ...base, id: 'otra', assignedMemberId: 'luis' },
      { ...base, id: 'hoy', due: T },
      { ...base, id: 'puntual', oneOff: true },
      { ...base, id: 'juntos', mode: 'joint' as const, assignedMemberId: null },
      { ...base, id: 'espera', waiting: true },
    ];
    expect(catchUpCandidates(list, T, 'me').map((t) => t.id)).toEqual(['mia', 'sin']);
  });

  it('la tarjeta sale desde 8 y «Ahora no» la quita 7 días', () => {
    expect(showCatchUpCard(CATCH_UP_MIN - 1, null, T)).toBe(false);
    expect(showCatchUpCard(CATCH_UP_MIN, null, T)).toBe(true);
    expect(showCatchUpCard(9, '2026-12-25', T)).toBe(false);
    expect(showCatchUpCard(9, '2026-12-21', T)).toBe(true);
    expect(showCatchUpCard(9, 'basura', T)).toBe(true);
  });
});
