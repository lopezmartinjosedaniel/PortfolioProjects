import { fireEvent, render, screen } from '@testing-library/react-native';

import Armario from '@/app/armario';
import Historia from '@/app/historia';
import Logros from '@/app/logros';
import { progress, type Totals } from '@/domain/achievements';

const mockPush = jest.fn();
const totals: Totals = {
  runs: { current: 12, best: 21, total: 40, perfectWeeks: 1, rests: [] },
  activityBest: 8,
  completions: 60,
  minutes: 900,
  helped: 0,
  thanks: 6,
};
const mockData = {
  totals,
  list: progress(totals),
  demo: false,
  week: [
    { day: '2027-05-03', dot: 'ok' },
    { day: '2027-05-04', dot: 'rest' },
    { day: '2027-05-05', dot: 'today' },
    { day: '2027-05-06', dot: 'future' },
    { day: '2027-05-07', dot: 'future' },
    { day: '2027-05-08', dot: 'future' },
    { day: '2027-05-09', dot: 'future' },
  ],
  dates: { 'aldia:3': '2027-04-20', 'tareas:50': '2027-04-28' },
  since: '2027-04-01',
};
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/lib/useToday', () => ({ useToday: () => '2027-05-05' }));
jest.mock('@/db/personalRepo', () => ({ setLocal: jest.fn(), getLocal: () => null }));
jest.mock('@/db/achievementsData', () => ({
  ACHIEVEMENTS_DEMO_KEY: 'logros.prueba',
  achievementsData: () => mockData,
}));
jest.mock('@/db/challengesData', () => ({
  challengesData: () => [
    {
      id: 'dia:limpio',
      period: 'dia',
      periodKey: 'x',
      tier: 'bronce',
      title: 'Todo hecho',
      description: 'Sin vencidas',
      value: 1,
      target: 1,
      done: true,
    },
    {
      id: 'semana:casa',
      period: 'semana',
      periodKey: 'x',
      tier: 'plata',
      title: 'Toda la casa',
      description: 'Algo en cada habitación',
      value: 1,
      target: 3,
      done: false,
    },
  ],
}));
jest.mock('@/db/houseChallenge', () => ({
  houseChallengeState: () => null,
  houseChallengeOptions: () => [],
  startHouseChallenge: jest.fn(),
  clearHouseChallenge: jest.fn(),
}));
jest.mock('@/db/hooks', () => ({
  useLocalSetting: (k: string) =>
    k === 'trofeos.vitrina'
      ? '{"counts":{"bronce":4,"plata":1,"oro":0},"last":{"bronce":"2027-05-04"}}'
      : null,
  useTaskViews: () => ({ views: [], roomViews: [] }),
}));

describe('logros del hogar (0.107)', () => {
  it('enseña racha, vitrina, anillos y medallas, y abre el detalle', async () => {
    await render(<Logros />);
    expect(screen.getByLabelText('12 días al día seguidos')).toBeTruthy();
    expect(screen.getByLabelText(/4 trofeos de bronce/)).toBeTruthy();
    // Platino: niveles conseguidos (al día 3, 7 y 14; semanas 1; constancia 7; tareas 50; horas 10; gracias 5).
    expect(screen.getByLabelText(/8 trofeos de platino/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/trofeos de bronce/));
    expect(screen.getByText(/El último, el 4 de mayo de 2027/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Al día: 3 de 8/));
    expect(screen.getByText('20 de abril de 2027')).toBeTruthy();
    await fireEvent.press(screen.getByText('ⓘ Cómo funciona'));
    expect(screen.getByText('Cómo funciona')).toBeTruthy();
    await fireEvent.press(screen.getByText('Vuestra historia'));
    expect(mockPush).toHaveBeenCalledWith('/historia');
  });

  it('historia y armario se abren sin fallos', async () => {
    await render(<Historia />);
    expect(screen.getByText('Creasteis el hogar')).toBeTruthy();
    await render(<Armario />);
    expect(screen.getByLabelText(/Corona\. Se desbloquea con/)).toBeTruthy();
    expect(screen.getByLabelText(/Gafas\. Desbloqueado/)).toBeTruthy();
  });
});
