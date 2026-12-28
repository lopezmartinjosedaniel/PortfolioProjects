import { fireEvent, render, screen } from '@testing-library/react-native';

import { ListControls, ViewSheet } from '../ListControls';
import { Segmented } from '../Segmented';

describe('controles de Hoy en una fila (0.60)', () => {
  it('«Mías | Todas» y «Ver» con punto si hay algo activo', async () => {
    const onPerson = jest.fn();
    const onView = jest.fn();
    await render(<ListControls shared person="me" onPerson={onPerson} active onView={onView} />);
    expect(screen.getByRole('radio', { name: 'Mías' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Todas' }));
    expect(onPerson).toHaveBeenCalledWith('all');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ver y ordenar, con filtros activos' }),
    );
    expect(onView).toHaveBeenCalled();
  });

  it('sin hogar compartido solo está «Ver»; con otra persona elegida no se marca ninguna', async () => {
    await render(
      <>
        <ListControls
          shared={false}
          person="me"
          onPerson={jest.fn()}
          active={false}
          onView={jest.fn()}
        />
        <Segmented
          label="De quién"
          options={[
            { value: 'me', label: 'Mías' },
            { value: 'all', label: 'Todas' },
          ]}
          value={null}
          onChange={jest.fn()}
        />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Ver y ordenar' })).toBeTruthy();
    expect(
      screen.getAllByRole('radio').filter((r) => r.props.accessibilityState?.checked),
    ).toHaveLength(0);
  });

  it('la hoja cambia persona, urgentes y orden al momento', async () => {
    const onPerson = jest.fn();
    const onUrgent = jest.fn();
    const onSort = jest.fn();
    const onClose = jest.fn();
    await render(
      <ViewSheet
        visible
        onClose={onClose}
        people={[
          { value: 'me', label: 'Para mí' },
          { value: 'm-2', label: 'Luis' },
        ]}
        person="me"
        onPerson={onPerson}
        urgent={false}
        onUrgent={onUrgent}
        sorts={[
          { value: 'status', label: 'Estado' },
          { value: 'short', label: 'Más cortas' },
        ]}
        sort="status"
        onSort={onSort}
      />,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Luis' }));
    await fireEvent(screen.getByLabelText('Solo lo urgente'), 'valueChange', true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Más cortas' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Listo' }));
    expect(onPerson).toHaveBeenCalledWith('m-2');
    expect(onUrgent).toHaveBeenCalledWith(true);
    expect(onSort).toHaveBeenCalledWith('short');
    expect(onClose).toHaveBeenCalled();
  });
});
