import { fireEvent, render, screen } from '@testing-library/react-native';

import { DeepCleanCard } from '@/ui/DeepCleanCard';

const mockSetLocal = jest.fn();
const mockPush = jest.fn();
let mockProgress: unknown = null;
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/db/hooks', () => ({ useLocalSetting: () => null }));
jest.mock('@/db/personalRepo', () => ({ setLocal: (...a: unknown[]) => mockSetLocal(...a) }));
jest.mock('@/db/deepClean', () => ({
  deepState: () => ({ plan: null, done: 0 }),
  deepProgress: () => mockProgress,
  settleDeep: () => false,
}));

describe('Limpieza a fondo en Hoy (0.97, LF2)', () => {
  beforeEach(() => {
    mockProgress = null;
    mockSetLocal.mockClear();
    mockPush.mockClear();
  });

  it('en marzo la propone; «Ahora no» la quita hasta la próxima temporada', async () => {
    await render(<DeepCleanCard today="2027-03-10" version={1} />);
    expect(screen.getByText('🧽 ¿Limpieza a fondo de primavera?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Planificar'));
    expect(mockPush).toHaveBeenCalledWith('/a-fondo');
    await fireEvent.press(screen.getByText('Ahora no'));
    expect(mockSetLocal).toHaveBeenCalledWith({}, 'afondo.ahora-no', '2027-03');
  });

  it('fuera de temporada y sin plan no sale', async () => {
    await render(<DeepCleanCard today="2027-06-10" version={1} />);
    expect(screen.queryByText(/Limpieza a fondo/)).toBeNull();
  });

  it('con un plan en curso enseña cómo va', async () => {
    mockProgress = {
      week: 1,
      weeks: 4,
      total: 7,
      done: 2,
      items: [],
      thisWeek: [
        { id: 't1', title: 'Juntas y silicona', minutes: 30, due: '2027-06-10', done: false },
      ],
    };
    await render(<DeepCleanCard today="2027-06-10" version={1} />);
    expect(screen.getByText('2 de 7 · semana 1 de 4')).toBeTruthy();
    expect(screen.getByText('☐ Juntas y silicona · 30 min')).toBeTruthy();
  });
});
