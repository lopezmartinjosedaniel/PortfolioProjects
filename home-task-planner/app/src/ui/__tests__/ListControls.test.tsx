import { fireEvent, render, screen } from '@testing-library/react-native';

import { ListControls } from '../ListControls';
import { OptionSheet } from '../OptionSheet';

describe('filtro y orden encima de Hoy', () => {
  it('los chips dicen cómo está la lista y abren su hoja', async () => {
    const onPerson = jest.fn();
    const onSort = jest.fn();
    await render(
      <>
        <ListControls person="Para mí" sort="Más cortas" onPerson={onPerson} onSort={onSort} />
        <ListControls person={null} sort="Estado" onPerson={onPerson} onSort={onSort} />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar: Para mí. Cambiar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Orden: Más cortas. Cambiar' }));
    expect(onPerson).toHaveBeenCalledTimes(1);
    expect(onSort).toHaveBeenCalledTimes(1);
    // En un hogar de una persona no hay filtro de persona.
    expect(screen.getAllByRole('button', { name: /^Mostrar/ })).toHaveLength(1);
  });

  it('la hoja marca la opción elegida y devuelve la nueva', async () => {
    const onPick = jest.fn();
    await render(
      <OptionSheet
        visible
        title="Ver las tareas de"
        options={[
          { value: 'me', label: 'Para mí' },
          { value: 'all', label: 'Todas', hint: 'Lo de todo el hogar' },
        ]}
        value="me"
        onPick={onPick}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByText('Lo de todo el hogar')).toBeTruthy();
    expect(screen.getAllByRole('radio')[0].props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByText('Todas'));
    expect(onPick).toHaveBeenCalledWith('all');
  });
});
