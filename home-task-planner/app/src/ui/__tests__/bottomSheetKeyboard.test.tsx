import { act, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet, Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { BottomSheet } from '../BottomSheet';

describe('hoja inferior y teclado (0.104.3)', () => {
  it('sube por encima del teclado y vuelve al cerrarlo', async () => {
    let onShow: ((e: { endCoordinates: { height: number } }) => void) | undefined;
    let onHide: (() => void) | undefined;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, cb: never) => {
      if (name.endsWith('Show')) onShow = cb;
      else onHide = cb;
      return { remove: jest.fn() };
    }) as never);
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 48, left: 0, right: 0 }}>
        <BottomSheet visible onClose={() => {}}>
          <Text>Buscar una tarea</Text>
        </BottomSheet>
      </SafeAreaInsetsContext.Provider>,
    );
    const padding = () => {
      let node = screen.getByText('Buscar una tarea').parent;
      while (node) {
        const style = StyleSheet.flatten(node.props.style) as
          { paddingBottom?: number } | undefined;
        if (style?.paddingBottom !== undefined && style.paddingBottom >= 48)
          return style.paddingBottom;
        node = node.parent;
      }
      return undefined;
    };
    const base = padding() ?? 0;
    expect(base).toBeGreaterThanOrEqual(48);
    await act(async () => onShow?.({ endCoordinates: { height: 300 } }));
    expect(padding()).toBe(base + 300);
    await act(async () => onHide?.());
    expect(padding()).toBe(base);
  });
});
