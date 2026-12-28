import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { centeredStyle, layoutClass, tabUsesTwoPanes } from '../layout';
import { TwoPane } from '../TwoPane';

describe('pantallas anchas (0.91, PA1)', () => {
  it('clases de ancho de Material 3', () => {
    expect(layoutClass(360)).toBe('compact');
    expect(layoutClass(599)).toBe('compact');
    expect(layoutClass(600)).toBe('medium');
    expect(layoutClass(839)).toBe('medium');
    expect(layoutClass(840)).toBe('expanded');
    expect(layoutClass(1280)).toBe('expanded');
  });

  it('en el móvil nada cambia; en tablet, columna centrada', () => {
    expect(centeredStyle('compact')).toBeUndefined();
    expect(centeredStyle('medium')).toMatchObject({ maxWidth: 640, alignSelf: 'center' });
  });

  it('dos paneles solo en Hoy, Casa y Calendario, y solo en pantallas expandidas', () => {
    for (const tab of ['index', 'habitaciones', 'calendario']) {
      expect(tabUsesTwoPanes('expanded', tab)).toBe(true);
      expect(tabUsesTwoPanes('medium', tab)).toBe(false);
    }
    expect(tabUsesTwoPanes('expanded', 'hogar')).toBe(false);
    expect(tabUsesTwoPanes('expanded', 'rutinas')).toBe(false);
  });

  it('TwoPane enseña el detalle solo si está activo', async () => {
    const { rerender } = await render(
      <TwoPane enabled={false} detail={<Text>ficha</Text>}>
        <Text>lista</Text>
      </TwoPane>,
    );
    expect(screen.getByText('lista')).toBeTruthy();
    expect(screen.queryByText('ficha')).toBeNull();
    await rerender(
      <TwoPane enabled detail={<Text>ficha</Text>}>
        <Text>lista</Text>
      </TwoPane>,
    );
    expect(screen.getByText('lista')).toBeTruthy();
    expect(screen.getByText('ficha')).toBeTruthy();
  });
});
