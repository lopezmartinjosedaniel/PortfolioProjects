import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

jest.mock('@/db/hooks', () => ({
  useMembers: () => [
    { id: 'me', name: 'Dani' },
    { id: 'ana', name: 'Ana' },
  ],
  useMe: () => ({ id: 'me' }),
  useGroupLink: () => null,
}));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/personalRepo', () => ({ setGroupLink: jest.fn() }));
jest.mock('@/sync/manager', () => ({ syncSoon: jest.fn() }));

// eslint-disable-next-line import/first
import { useChainGuard } from '../ChainSheet';
// eslint-disable-next-line import/first
import { HeaderDate } from '../HeaderDate';

const base = { doneTodayId: null, status: 'upcoming', assignedMemberId: 'me' };
const lavadora = {
  ...base,
  id: 'lav',
  title: 'Poner la lavadora',
  afterTaskId: null,
  waiting: false,
  status: 'overdue',
  assignedMemberId: 'ana',
};
const tender = { ...base, id: 'ten', title: 'Tender la ropa', afterTaskId: 'lav', waiting: true };

function Probe({ only, both, task }: { only: () => void; both: () => void; task: typeof tender }) {
  const chain = useChainGuard([lavadora, tender]);
  return (
    <>
      <Text onPress={() => chain.guard(task, only, both)}>marcar</Text>
      {chain.element}
    </>
  );
}

describe('encadenadas (0.80)', () => {
  it('pregunta antes de marcar la que espera', async () => {
    const only = jest.fn();
    const both = jest.fn();
    await render(<Probe only={only} both={both} task={tender} />);
    await fireEvent.press(screen.getByText('marcar'));
    expect(only).not.toHaveBeenCalled();
    expect(screen.getByText('Falta «Poner la lavadora»')).toBeTruthy();
    expect(screen.getByText(/le toca a Ana/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pedírselo al grupo…' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Marcar las dos como hechas' }));
    expect(both).toHaveBeenCalledWith(lavadora);
  });

  it('sin anterior pendiente, marca sin preguntar', async () => {
    const only = jest.fn();
    await render(<Probe only={only} both={jest.fn()} task={{ ...tender, waiting: false }} />);
    await fireEvent.press(screen.getByText('marcar'));
    expect(only).toHaveBeenCalled();
  });
});

describe('fecha de la cabecera (0.80)', () => {
  it('TalkBack lee la larga; en pantalla, la más larga que cabe en una línea', async () => {
    await render(<HeaderDate day="2026-12-26" style={{}} />);
    const shown = screen.getByLabelText('Sábado, 26 de diciembre');
    expect(shown).toBeTruthy();
    const lines = (n: number) => ({ nativeEvent: { lines: Array(n).fill({}) } });
    await fireEvent(
      screen.getByText('Sábado, 26 de diciembre', { includeHiddenElements: true }),
      'textLayout',
      lines(2),
    );
    await fireEvent(
      screen.getByText('Sáb 26', { includeHiddenElements: true }),
      'textLayout',
      lines(1),
    );
    const short = screen.getAllByText('Sáb, 26 dic', { includeHiddenElements: true });
    await fireEvent(short[short.length - 1], 'textLayout', lines(1));
    expect(screen.getByLabelText('Sábado, 26 de diciembre').props.children).toBe('Sáb, 26 dic');
  });
});
