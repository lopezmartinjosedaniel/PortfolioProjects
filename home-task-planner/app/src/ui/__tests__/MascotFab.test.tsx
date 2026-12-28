import { fireEvent, render, screen } from '@testing-library/react-native';

import { fabItems } from '@/domain/fabMenu';

import { MascotFab } from '../MascotFab';

const items = fabItems({ urgentRooms: 1, urgentTasks: 2, routinesToday: 0, timerRunning: false });

describe('Hogarín en el botón flotante (0.38)', () => {
  it('se despliega al tocarla, elige y se cierra', async () => {
    const onPick = jest.fn();
    await render(<MascotFab expression="happy" items={items} onPick={onPick} />);
    const fab = screen.getByRole('button', { name: 'Hogarín: acciones, menú' });
    expect(screen.queryByText('Nueva tarea')).toBeNull();

    await fireEvent.press(fab);
    expect(fab).toBeExpanded();
    expect(screen.getByText('Nueva tarea')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hacer lo urgente, 2 tareas')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Hacer lo urgente, 2 tareas'));
    expect(onPick).toHaveBeenCalledWith('urgent');
    expect(screen.queryByText('Nueva tarea')).toBeNull();
  });

  it('se cierra tocando fuera; con la mascota oculta es el + de siempre', async () => {
    const onPick = jest.fn();
    await render(<MascotFab expression={null} items={items} onPick={onPick} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Acciones, menú' }));
    await fireEvent.press(screen.getByLabelText('Cerrar el menú de Hogarín'));
    expect(screen.queryByText('Cronometrar')).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('«Añadir» como en la propuesta (0.59)', () => {
  it('arriba es una píldora con texto y abre el mismo menú', async () => {
    const onPick = jest.fn();
    await render(<MascotFab expression="happy" items={items} onPick={onPick} extended />);
    expect(screen.getByText('Añadir')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir y más acciones, menú' }));
    await fireEvent.press(screen.getByText('Nueva tarea'));
    expect(onPick).toHaveBeenCalledWith('new');
  });
});

describe('abanico igualado (0.80.2)', () => {
  it('al acabar, todas las opciones quedan a tamaño 1 y en su sitio', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Animated } = require('react-native');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { fanStyle } = require('../MascotFab');
    const p = new Animated.Value(1);
    for (let i = 0; i < 5; i++) {
      const [move, scale] = fanStyle(p, i).transform;
      expect(scale.scale.__getValue()).toBeCloseTo(1);
      expect(move.translateY.__getValue()).toBeCloseTo(0);
    }
  });
});
