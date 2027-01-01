import { ACCESSORIES, parseAccessory, wornAccessory } from '../accessories';
import { confetti, maxMs, MAX_MS, parseAmount, PIECES, seasonFor, seeded } from '../confetti';
import {
  challengeTarget,
  evaluateHouseChallenge,
  houseChallengeValue,
  parseHouseChallenge,
  type ChallengeTask,
} from '../houseChallenge';
import { milestones } from '../history';
import { mascotSvg } from '../mascot';
import { addTrophies, parseTrophyCase, showcase } from '../trophyCase';

const screen = { width: 400, height: 800 };

describe('confeti de la 0.107 (CF1–CF3)', () => {
  it('lee la cantidad y pasa el «off» de antes a Nada', () => {
    expect(parseAmount(null)).toBe('normal');
    expect(parseAmount('off')).toBe('nada');
    expect(parseAmount('mucho')).toBe('mucho');
    expect(parseAmount('raro')).toBe('normal');
  });

  it('Nada no saca piezas; Poco, la mitad; Mucho, más', () => {
    const n = (amount: 'nada' | 'poco' | 'normal' | 'mucho') =>
      confetti('done', screen, null, seeded(3), { amount }).length;
    expect(n('nada')).toBe(0);
    expect(n('normal')).toBe(PIECES.done);
    expect(n('poco')).toBe(PIECES.done / 2);
    expect(n('mucho')).toBeGreaterThan(PIECES.done);
    expect(maxMs('done', 'mucho')).toBeGreaterThan(MAX_MS.done);
  });

  it('corazones con las gracias, casitas al día y estrellas de platino en los logros', () => {
    const shapes = (kind: 'thanks' | 'house' | 'medal') =>
      new Set(confetti(kind, screen, null, seeded(7)).map((p) => p.shape));
    expect(shapes('thanks').has('heart')).toBe(true);
    expect(shapes('house').has('house')).toBe(true);
    expect(shapes('medal').has('star')).toBe(true);
    // Los corazones suben.
    expect(confetti('thanks', screen, null, seeded(7)).every((p) => p.dy < 0)).toBe(true);
  });

  it('el trofeo cae en su metal', () => {
    const colors = (metal: 'bronce' | 'plata') =>
      new Set(confetti('trophy', screen, null, seeded(5), { metal }).map((p) => p.color));
    expect([...colors('bronce')]).toContain(10);
    expect([...colors('plata')]).toContain(11);
    expect([...colors('bronce')]).not.toContain(11);
  });

  it('piezas de temporada en las fiestas, solo en la fiesta de tareas', () => {
    expect(seasonFor('christmas')).toBe('flake');
    expect(seasonFor('halloween')).toBe('pumpkin');
    expect(seasonFor('valentine')).toBe('heart');
    expect(seasonFor(null)).toBeNull();
    const done = confetti('allDone', screen, null, seeded(9), { season: 'flake' });
    expect(done.some((p) => p.shape === 'flake')).toBe(true);
    const streak = confetti('streak', screen, null, seeded(9), { season: 'flake' });
    expect(streak.some((p) => p.shape === 'flake')).toBe(false);
  });
});

describe('vitrina de trofeos', () => {
  it('cuenta bronce, plata y oro con su último día; el platino viene de los logros', () => {
    let c = parseTrophyCase(null);
    c = addTrophies(c, ['bronce', 'bronce', 'oro', 'platino'], '2027-05-02');
    expect(c.counts).toEqual({ bronce: 2, plata: 0, oro: 1, platino: 0 });
    expect(c.last).toEqual({ bronce: '2027-05-02', oro: '2027-05-02' });
    const again = parseTrophyCase(JSON.stringify(c));
    expect(again).toEqual(c);
    expect(showcase(again, 7, '2027-04-30').counts.platino).toBe(7);
    expect(showcase(again, 7, '2027-04-30').last.platino).toBe('2027-04-30');
  });

  it('un valor roto empieza de cero', () => {
    expect(parseTrophyCase('{no').counts.oro).toBe(0);
    expect(parseTrophyCase('{"counts":{"oro":-3,"plata":"x"}}').counts).toEqual({
      bronce: 0,
      plata: 0,
      oro: 0,
      platino: 0,
    });
  });
});

describe('reto del hogar (GM3 B)', () => {
  const tasks: ChallengeTask[] = [
    {
      id: 'a',
      roomId: 'cocina',
      frequencyDays: 1,
      oneOff: false,
      wholeHouse: false,
      applianceId: null,
    },
    {
      id: 'b',
      roomId: 'baño',
      frequencyDays: 7,
      oneOff: false,
      wholeHouse: false,
      applianceId: null,
    },
    {
      id: 'c',
      roomId: 'salón',
      frequencyDays: 30,
      oneOff: false,
      wholeHouse: false,
      applianceId: 'ap',
    },
  ];

  it('lee y guarda solo retos del catálogo', () => {
    const v = houseChallengeValue({ id: 'casa', start: '2027-05-03' });
    expect(parseHouseChallenge(v)).toEqual({ id: 'casa', start: '2027-05-03' });
    expect(parseHouseChallenge('{"id":"otro","start":"2027-05-03"}')).toBeNull();
    expect(parseHouseChallenge('x')).toBeNull();
  });

  it('la meta depende de la casa', () => {
    expect(challengeTarget('casa', tasks)).toBe(3);
    expect(challengeTarget('temporada', tasks)).toBe(0);
    expect(challengeTarget('puesta', tasks)).toBe(1);
  });

  it('cuenta habitaciones dentro del plazo y avisa si se acabó', () => {
    const s = { id: 'casa' as const, start: '2027-05-03' };
    const recs = [
      { taskId: 'a', doneOn: '2027-05-03' },
      { taskId: 'a', doneOn: '2027-05-04' },
      { taskId: 'b', doneOn: '2027-05-05' },
      { taskId: 'c', doneOn: '2027-05-20' },
    ];
    const mid = evaluateHouseChallenge(s, tasks, recs, '2027-05-05')!;
    expect(mid).toMatchObject({ value: 2, target: 3, done: false, expired: false, daysLeft: 5 });
    const late = evaluateHouseChallenge(s, tasks, recs, '2027-05-12')!;
    expect(late).toMatchObject({ done: false, expired: true });
    const ok = evaluateHouseChallenge(
      s,
      tasks,
      [...recs, { taskId: 'c', doneOn: '2027-05-06' }],
      '2027-05-06',
    )!;
    expect(ok.done).toBe(true);
    expect(ok.unlockId).toBe('hogar:casa@2027-05-03');
  });
});

describe('armario de Hogarín (GM2 A)', () => {
  it('seis accesorios, cada uno con su logro', () => {
    expect(ACCESSORIES).toHaveLength(6);
    expect(new Set(ACCESSORIES.map((a) => a.unlock)).size).toBe(6);
    expect(parseAccessory('gafas')).toBe('gafas');
    expect(parseAccessory('nada')).toBeNull();
  });

  it('solo se lleva si sigue desbloqueado', () => {
    expect(wornAccessory('corona', ['aldia:3'])).toBeNull();
    expect(wornAccessory('corona', ['aldia:30'])).toBe('corona');
    expect(wornAccessory(null, ['aldia:30'])).toBeNull();
  });

  it('se dibuja en la mascota y el disfraz de fiesta manda', () => {
    const plain = mascotSvg('happy');
    const hat = mascotSvg('happy', false, false, null, { accessory: 'chef' });
    expect(hat).not.toBe(plain);
    // Lo que va encima del tejado agranda el lienzo, como los disfraces.
    expect(hat.match(/viewBox="([^"]+)"/)![1]).not.toBe(plain.match(/viewBox="([^"]+)"/)![1]);
    const glasses = mascotSvg('happy', false, false, null, { accessory: 'gafas' });
    expect(glasses.match(/viewBox="([^"]+)"/)![1]).toBe(plain.match(/viewBox="([^"]+)"/)![1]);
    const party = mascotSvg('happy', false, false, 'christmas', { accessory: 'gafas' });
    expect(party).toBe(mascotSvg('happy', false, false, 'christmas'));
  });
});

describe('vuestra historia (GM4 A)', () => {
  it('hitos del más nuevo al más viejo, con la creación del hogar al final', () => {
    const list = milestones(
      { 'aldia:3': '2026-11-04', 'tareas:50': '2026-11-20', 'raro:1': '2026-11-21' },
      '2026-10-01',
    );
    expect(list.map((m) => m.day)).toEqual(['2026-11-20', '2026-11-04', '2026-10-01']);
    expect(list[0].detail).toMatch(/Tareas hechas · nivel 1 de 5/);
    expect(list[2].title).toBe('Creasteis el hogar');
  });
});
