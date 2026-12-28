import { fireEvent, render, screen } from '@testing-library/react-native';

import { RealFrequencyCard } from '@/ui/RealFrequencyCard';

const mockSetLocal = jest.fn();
const mockPush = jest.fn();
let mockSeen: string | null = null;
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/db/hooks', () => ({ useLocalSetting: () => mockSeen }));
jest.mock('@/db/personalRepo', () => ({ setLocal: (...a: unknown[]) => mockSetLocal(...a) }));
jest.mock('@/db/realFrequency', () => ({
  realFrequencyList: () => [
    { id: 't1', title: 'Aspirar', from: 7, to: 14, real: 13, doneCount: 6 },
    { id: 't2', title: 'Regar', from: 3, to: 7, real: 7, doneCount: 5 },
  ],
}));

describe('Frecuencia real en Hoy (0.98, FR)', () => {
  beforeEach(() => {
    mockSeen = null;
    mockSetLocal.mockClear();
    mockPush.mockClear();
  });

  it('sale una vez por semana y lleva a revisar', async () => {
    await render(<RealFrequencyCard today="2027-03-31" version={1} />);
    expect(screen.getByText('2 tareas se hacen con otro ritmo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Revisar'));
    expect(mockSetLocal).toHaveBeenCalledWith({}, 'frecuencia.vista', '2027-03-29');
    expect(mockPush).toHaveBeenCalledWith('/frecuencia');
  });

  it('vista esta semana, no sale', async () => {
    mockSeen = '2027-03-29';
    await render(<RealFrequencyCard today="2027-03-31" version={1} />);
    expect(screen.queryByText(/otro ritmo/)).toBeNull();
  });
});
