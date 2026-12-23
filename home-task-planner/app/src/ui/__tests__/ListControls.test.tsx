import { fireEvent, render, screen } from '@testing-library/react-native';

import { ListControls } from '../ListControls';
import { OptionSheet } from '../OptionSheet';

const people = [
  { value: 'me', label: 'Para mí' },
  { value: 'all', label: 'Todas' },
  { value: 'm-2', label: 'Luis' },
];

describe('filtros encima de Hoy (0.59)', () => {
  it('las personas son píldoras a la vista y marcan la elegida', async () => {
    const onPerson = jest.fn();
    await render(
      <ListControls
        people={people}
        person="me"
        onPerson={onPerson}
        urgent={false}
        onUrgent={jest.fn()}
        sort="Estado"
        onSort={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Ver: Para mí' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Ver: Luis' })).not.toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver: Luis' }));
    expect(onPerson).toHaveBeenCalledWith('m-2');
  });

  it('«Urgentes» se activa y el orden abre su hoja; sin hogar compartido no hay personas', async () => {
    const onUrgent = jest.fn();
    const onSort = jest.fn();
    await render(
      <ListControls
        people={null}
        person="me"
        onPerson={jest.fn()}
        urgent
        onUrgent={onUrgent}
        sort="Más cortas"
        onSort={onSort}
      />,
    );
    expect(screen.queryByRole('button', { name: /^Ver:/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Solo lo urgente' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: 'Solo lo urgente' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Orden: Más cortas. Cambiar' }));
    expect(onUrgent).toHaveBeenCalledTimes(1);
    expect(onSort).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Más cortas')).toBeTruthy();
  });

  it('la hoja de orden marca la opción elegida y devuelve la nueva', async () => {
    const onPick = jest.fn();
    await render(
      <OptionSheet
        visible
        title="Ordenar Hoy"
        options={[
          { value: 'status', label: 'Estado' },
          { value: 'short', label: 'Más cortas', hint: 'Lo rápido primero' },
        ]}
        value="status"
        onPick={onPick}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByText('Lo rápido primero')).toBeTruthy();
    expect(screen.getAllByRole('radio')[0].props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(screen.getByText('Más cortas'));
    expect(onPick).toHaveBeenCalledWith('short');
  });
});
