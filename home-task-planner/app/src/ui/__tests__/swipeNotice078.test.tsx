import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { SwipeNotice } from '../SwipeNotice';

const setup = async (over: Partial<Parameters<typeof SwipeNotice>[0]> = {}) => {
  const fns = {
    onArchive: jest.fn(),
    onSnooze: jest.fn(),
    onDelete: jest.fn(),
    onSelect: jest.fn(),
  };
  await render(
    <SwipeNotice
      label="Ana ha aceptado «Limpiar el baño»"
      canArchive
      canDelete
      selecting={false}
      selected={false}
      {...fns}
      {...over}
    >
      <Text>Ana ha aceptado</Text>
    </SwipeNotice>,
  );
  return fns;
};

describe('SwipeNotice (0.78)', () => {
  it('mantener pulsado selecciona', async () => {
    const f = await setup();
    await fireEvent(screen.getByLabelText(/Ana ha aceptado/), 'longPress');
    expect(f.onSelect).toHaveBeenCalled();
  });

  it('con la selección en marcha, tocar selecciona', async () => {
    const f = await setup({ selecting: true });
    await fireEvent.press(screen.getByLabelText(/Ana ha aceptado/));
    expect(f.onSelect).toHaveBeenCalled();
  });

  it('TalkBack: archivar, aplazar y eliminar', async () => {
    const f = await setup();
    const el = screen.getByLabelText(/Ana ha aceptado/);
    for (const actionName of ['archive', 'snooze', 'delete'])
      await fireEvent(el, 'accessibilityAction', { nativeEvent: { actionName } });
    expect(f.onArchive).toHaveBeenCalled();
    expect(f.onSnooze).toHaveBeenCalled();
    expect(f.onDelete).toHaveBeenCalled();
  });

  it('sin archivar ni eliminar, no se ofrecen a TalkBack', async () => {
    await setup({ canArchive: false, canDelete: false });
    const names = (
      screen.getByLabelText(/Ana ha aceptado/).props.accessibilityActions as {
        name: string;
      }[]
    ).map((a) => a.name);
    expect(names).toEqual(['snooze', 'longpress']);
  });
});
