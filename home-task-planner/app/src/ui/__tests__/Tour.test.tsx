import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { tourSteps } from '@/domain/tour';

import { TipCard } from '../TipCard';
import { Tour } from '../Tour';

describe('tutorial y consejos de la primera vez', () => {
  it('recorre los pasos, resalta lo medido y acaba con la acción final', async () => {
    const steps = tourSteps({ name: 'Ana', hasRow: true, alone: false, joined: false });
    const measure = jest.fn(async () => ({ x: 10, y: 200, width: 300, height: 60 }));
    const onFinish = jest.fn();
    const horarios = jest.fn();
    await render(
      <Tour
        visible
        steps={steps}
        mascot
        measure={measure}
        onFinish={onFinish}
        finalAction={{ label: 'Decirte mis horarios', onPress: horarios }}
      />,
    );
    expect(screen.getByText('¡Hola, Ana! Soy Hogarín')).toBeTruthy();
    expect(screen.getByText(`1 de ${steps.length}`)).toBeTruthy();
    expect(screen.queryByTestId('tour-hole')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
    await act(async () => undefined);
    expect(measure).toHaveBeenLastCalledWith('row');
    expect(screen.getByText('Esto es Hoy')).toBeTruthy();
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
          steps={tourSteps({ name: 'Luis', hasRow: false, alone: true, joined: true })}
          mascot={false}
          measure={async () => null}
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
    await fireEvent.press(screen.getByRole('button', { name: 'Ya lo sé' }));
    expect(onFinish).toHaveBeenCalledWith('skipped');
    await fireEvent.press(screen.getByRole('button', { name: 'Añadir el widget' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ahora no' }));
    expect(pin).toHaveBeenCalledTimes(1);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});
