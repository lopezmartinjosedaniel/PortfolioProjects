import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { tourSteps } from '@/domain/tour';

import { TipCard } from '../TipCard';
import { bubblePlace, Tour } from '../Tour';

describe('tutorial y consejos de la primera vez', () => {
  it('recorre los pasos, resalta lo medido y acaba con la acción final', async () => {
    const steps = tourSteps({ name: 'Ana', rowTitle: 'Fregar', alone: false, joined: false });
    const prepare = jest.fn(async (s: { target: unknown }) =>
      s.target ? { x: 10, y: 200, width: 300, height: 60 } : null,
    );
    const onFinish = jest.fn();
    const horarios = jest.fn();
    await render(
      <Tour
        visible
        steps={steps}
        mascot
        prepare={prepare}
        onFinish={onFinish}
        finalAction={{ label: 'Decirte mis horarios', onPress: horarios }}
      />,
    );
    await act(async () => undefined);
    expect(screen.getByText('¡Hola, Ana! Soy Hogarín')).toBeTruthy();
    expect(screen.getByText(`1 de ${steps.length}`)).toBeTruthy();
    expect(screen.queryByTestId('tour-hole')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
    await act(async () => undefined);
    // Cada paso prepara su pantalla y resalta lo que explica.
    expect(prepare).toHaveBeenLastCalledWith(
      expect.objectContaining({ route: '/', target: 'hoy.row' }),
    );
    expect(screen.getByText('¿Ya has hecho «Fregar»?')).toBeTruthy();
    expect(screen.getByTestId('tour-hole')).toBeTruthy();

    for (let i = 2; i < steps.length; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
      await act(async () => undefined);
    }
    expect(screen.getByText('¡Listo!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ya lo sé' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Decirte mis horarios' }));
    expect(onFinish).toHaveBeenCalledWith('done');
    expect(horarios).toHaveBeenCalledTimes(1);
  });

  it('se puede saltar y los consejos se cierran', async () => {
    const onFinish = jest.fn();
    const dismiss = jest.fn();
    const pin = jest.fn();
    await render(
      <>
        <Tour
          visible
          steps={tourSteps({ name: 'Luis', rowTitle: null, alone: true, joined: true })}
          mascot={false}
          prepare={async () => null}
          onFinish={onFinish}
        />
        <TipCard
          mascot
          title="Hoy, en la pantalla de inicio"
          body="Con el widget ves lo que toca."
          action={{ label: 'Añadir el widget', onPress: pin }}
          onDismiss={dismiss}
        />
      </>,
    );
    await act(async () => undefined);
    await fireEvent.press(screen.getByRole('button', { name: 'Ya lo sé' }));
    expect(onFinish).toHaveBeenCalledWith('skipped');
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir el widget' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ahora no' }));
    expect(pin).toHaveBeenCalledTimes(1);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  it('el bocadillo va donde hay sitio', () => {
    expect(bubblePlace({ x: 0, y: 100, width: 400, height: 60 }, 800)).toEqual({ top: 172 });
    expect(bubblePlace({ x: 0, y: 600, width: 400, height: 60 }, 800)).toEqual({ bottom: 212 });
    expect(bubblePlace({ x: 0, y: 150, width: 400, height: 500 }, 800)).toEqual({ bottom: 20 });
  });
});
