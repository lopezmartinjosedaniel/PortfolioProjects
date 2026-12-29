import { fireEvent, render, screen } from '@testing-library/react-native';

const mockComplete = jest.fn();
jest.mock('@/db/hooks', () => ({
  useMembers: () => [
    { id: 'me', name: 'Dani' },
    { id: 'ana', name: 'Ana' },
  ],
}));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/repo', () => ({ completeTask: (...a: unknown[]) => mockComplete(...a) }));
jest.mock('../useCostPrompt', () => ({
  useCostPrompt: () => ({
    confirm: (_t: unknown, _m: unknown, go: (p: null) => void) => go(null),
    sheet: null,
  }),
}));

// eslint-disable-next-line import/first
import { ShareCard } from '../ShareCard';

const task = { id: 'ten', title: 'Tender la ropa' };

describe('«La hicimos juntos» con encadenadas (0.82)', () => {
  beforeEach(() => mockComplete.mockClear());

  it('pasa por el aviso antes de marcar', async () => {
    let pending: (() => void) | null = null;
    const guard = jest.fn((go: () => void) => {
      pending = go;
    });
    const onDone = jest.fn();
    await render(
      <ShareCard task={task} doneToday={false} meId="me" onDone={onDone} guard={guard} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'La hicimos en común' }));
    expect(guard).toHaveBeenCalled();
    expect(mockComplete).not.toHaveBeenCalled();
    pending!();
    expect(mockComplete).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ taskId: 'ten', together: true }),
    );
    expect(onDone).toHaveBeenCalled();
  });

  it('sin aviso, marca al momento', async () => {
    await render(<ShareCard task={task} doneToday={false} meId="me" onDone={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'La hicimos en común' }));
    expect(mockComplete).toHaveBeenCalledTimes(1);
  });
});
