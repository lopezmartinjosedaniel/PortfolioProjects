import { fireEvent, render, screen } from '@testing-library/react-native';

import { CategorySheet } from '../CategorySheet';

describe('tipo de tarea en la ficha (0.84)', () => {
  it('ofrece «Según el nombre» con el tipo que sale del título y los 8 tipos', async () => {
    const onPick = jest.fn();
    await render(
      <CategorySheet
        visible
        title="Poner una lavadora"
        chosen={null}
        onPick={onPick}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('Según el nombre (Ropa)')).toBeTruthy();
    await fireEvent.press(screen.getByText('🔧 Mantenimiento'));
    expect(onPick).toHaveBeenCalledWith('mantenimiento');
    await fireEvent.press(screen.getByText('Según el nombre (Ropa)'));
    expect(onPick).toHaveBeenLastCalledWith(null);
  });
});
