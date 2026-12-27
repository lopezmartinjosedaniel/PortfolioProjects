import { fireEvent, render, screen } from '@testing-library/react-native';

const mockLocal: Record<string, string | null> = {};
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/hooks', () => ({ useLocalSetting: (k: string) => mockLocal[k] ?? null }));
jest.mock('@/db/personalRepo', () => ({
  setLocal: (_db: unknown, k: string, v: string | null) => {
    mockLocal[k] = v;
  },
  getLocal: (_db: unknown, k: string) => mockLocal[k] ?? null,
}));
const mockAsk = jest.fn();
const mockClear = jest.fn(() => Promise.resolve());
jest.mock('@/calendar/device', () => ({
  askCalendarPermission: () => mockAsk(),
  clearCalendarEvents: () => mockClear(),
  chooseCalendar: jest.fn(() => Promise.resolve()),
  writableCalendars: jest.fn(() => Promise.resolve([])),
}));

// eslint-disable-next-line import/first
import { CalendarSettings } from '../CalendarSettings';

describe('calendario del móvil en Ajustes (0.81)', () => {
  beforeEach(() => {
    for (const k of Object.keys(mockLocal)) delete mockLocal[k];
    mockAsk.mockReset();
    mockClear.mockClear();
  });

  it('al activarlo pide el permiso y, si se da, queda activado', async () => {
    mockAsk.mockResolvedValue(true);
    await render(<CalendarSettings />);
    await fireEvent(screen.getByLabelText('Ver mis tareas en el calendario'), 'valueChange', true);
    expect(mockAsk).toHaveBeenCalled();
    expect(mockLocal['calendario.activo']).toBe('1');
  });

  it('sin permiso, no se activa y explica cómo darlo', async () => {
    mockAsk.mockResolvedValue(false);
    await render(<CalendarSettings />);
    await fireEvent(screen.getByLabelText('Ver mis tareas en el calendario'), 'valueChange', true);
    expect(mockLocal['calendario.activo']).toBeUndefined();
    expect(screen.getByText(/Sin permiso de calendario/)).toBeTruthy();
  });

  it('al desactivarlo borra lo que puso Hogarín', async () => {
    mockLocal['calendario.activo'] = '1';
    await render(<CalendarSettings />);
    await fireEvent(screen.getByLabelText('Ver mis tareas en el calendario'), 'valueChange', false);
    expect(mockClear).toHaveBeenCalled();
    expect(mockLocal['calendario.activo']).toBeNull();
  });
});
