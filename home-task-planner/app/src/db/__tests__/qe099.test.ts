import { addExtraWork, deleteExtraWork, listExtraWork, restoreExtraWork } from '../extraWork';
import {
  loadShares,
  loadSharesRaw,
  loadWeights,
  markSharesSeen,
  saveLoadShares,
  sharesNotice,
  LOAD_SHARES_SEEN_KEY,
} from '../loadShares';
import { addOfflineMember } from '../offline';
import { getLocal } from '../personalRepo';
import { createHousehold, getMe } from '../repo';
import { currentLoads, loadRecords } from '../sharing';
import { createTestDb } from '@/test/testDb';

jest.mock('@/lib/id', () => ({ newId: () => globalThis.crypto.randomUUID() }));
jest.mock('@/db/client', () => ({ db: {} }));

const TODAY = '2027-03-03';
const NOW = new Date('2027-03-03T10:00:00Z');

function setup() {
  const db = createTestDb();
  createHousehold(db, {
    name: 'Casa',
    myName: 'Ana',
    roomTypes: ['salon'],
    today: '2027-01-01',
    now: new Date('2027-01-01T10:00:00Z'),
  });
  const me = getMe(db)!;
  const luis = addOfflineMember(db, 'Luis', new Date('2027-01-01T11:00:00Z'));
  return { db, me: me.id, luis };
}

describe('lo que no se ve en la base de datos (0.99, QE1)', () => {
  it('se apunta, cuenta en la carga y se puede quitar y recuperar', () => {
    const { db, me } = setup();
    const id = addExtraWork(
      db,
      {
        memberId: me,
        title: ' Pedir cita del pediatra ',
        minutes: 15,
        kind: 'gestiones',
        doneOn: TODAY,
      },
      NOW,
    );
    expect(listExtraWork(db, TODAY, TODAY)).toEqual([
      expect.objectContaining({ id, title: 'Pedir cita del pediatra', minutes: 15 }),
    ]);
    expect(loadRecords(db, TODAY)).toContainEqual({
      doneOn: TODAY,
      minutes: 15,
      intensity: 1,
      memberIds: [me],
    });
    expect(currentLoads(db, TODAY).get(me)).toBeGreaterThan(0);
    deleteExtraWork(db, id, NOW);
    expect(listExtraWork(db, TODAY, TODAY)).toEqual([]);
    expect(currentLoads(db, TODAY).get(me)).toBe(0);
    restoreExtraWork(db, id, NOW);
    expect(listExtraWork(db, TODAY, TODAY)).toHaveLength(1);
  });

  it('no acepta un registro sin texto', () => {
    const { db, me } = setup();
    expect(() =>
      addExtraWork(db, { memberId: me, title: '', minutes: 15, kind: null, doneOn: TODAY }, NOW),
    ).toThrow(/Escribe/);
  });
});

describe('cómo repartimos en la base de datos (0.99, QE3 y QE4)', () => {
  it('guarda el porcentaje con quién lo cambió y da los pesos', () => {
    const { db, me, luis } = setup();
    expect(loadWeights(db)).toBeNull();
    saveLoadShares(db, JSON.stringify({ [me]: 40, [luis]: 60 }), me, NOW);
    expect(loadShares(db)).toEqual({ [me]: 40, [luis]: 60 });
    const w = loadWeights(db)!;
    expect(w.get(me)).toBeCloseTo(0.8);
    expect(w.get(luis)).toBeCloseTo(1.2);
    // Este móvil lo da por visto: no se avisa a sí mismo.
    const raw = loadSharesRaw(db);
    expect(getLocal(db, LOAD_SHARES_SEEN_KEY)).toBe(raw);
    expect(sharesNotice(raw, raw, me)).toBeNull();
    // A partes iguales otra vez: queda quién lo cambió y vuelve el peso 1.
    saveLoadShares(db, null, luis, NOW);
    expect(loadWeights(db)).toBeNull();
  });

  it('avisa en los demás móviles hasta que se ve', () => {
    const { db, me, luis } = setup();
    saveLoadShares(db, JSON.stringify({ [me]: 40, [luis]: 60 }), luis, NOW);
    const raw = loadSharesRaw(db);
    // Lo cambió Luis (desde otro móvil) y aquí aún no se ha visto.
    expect(sharesNotice(raw, null, me)).toBe(luis);
    markSharesSeen(db);
    expect(sharesNotice(raw, getLocal(db, LOAD_SHARES_SEEN_KEY), me)).toBeNull();
  });
});
