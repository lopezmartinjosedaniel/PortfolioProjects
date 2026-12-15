import { useState } from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Disclosure } from '../components';

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <Disclosure
      title="Más"
      summary="Aviso, tiempo, pedir y compartir"
      open={open}
      onToggle={() => setOpen((o) => !o)}
    >
      <Text>Contenido</Text>
    </Disclosure>
  );
}

describe('desplegable', () => {
  it('se abre y se cierra, y dice si está desplegado', async () => {
    await render(<Example />);
    const header = screen.getByRole('button', { name: 'Más: Aviso, tiempo, pedir y compartir' });
    expect(header.props.accessibilityState).toEqual({ expanded: false });
    expect(screen.queryByText('Contenido')).toBeNull();

    await fireEvent.press(header);
    expect(screen.getByText('Contenido')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Más: Aviso, tiempo, pedir y compartir' }).props
        .accessibilityState,
    ).toEqual({ expanded: true });

    await fireEvent.press(screen.getByRole('button', { name: /^Más/ }));
    expect(screen.queryByText('Contenido')).toBeNull();
  });
});
