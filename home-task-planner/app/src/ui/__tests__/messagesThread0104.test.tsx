import { act, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/hooks', () => ({
  useMe: () => ({ id: 'ana', name: 'Ana' }),
  useAllMembers: () => [{ id: 'ana', name: 'Ana', deletedAt: null }],
  useGroupLink: () => null,
}));
jest.mock('@/db/messages', () => ({
  canDeleteMessage: () => false,
  deleteMessage: jest.fn(),
  sendMessage: jest.fn(),
}));
jest.mock('@/sync/manager', () => ({ syncSoon: jest.fn() }));

// eslint-disable-next-line import/first
import { MessagesThread } from '../MessagesThread';

describe('hilo del hogar (0.104.1)', () => {
  it('el cuadro de escribir queda por encima de la barra de Android', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 48, left: 0, right: 0 }}>
        <MessagesThread list={[]} views={[]} days={90} />
      </SafeAreaInsetsContext.Provider>,
    );
    let node = screen.getByLabelText('Mensaje para el hogar').parent;
    let padding: unknown;
    while (node && padding === undefined) {
      const style = StyleSheet.flatten(node.props.style) as { paddingBottom?: number } | undefined;
      if (style?.paddingBottom !== undefined && style.paddingBottom > 8)
        padding = style.paddingBottom;
      node = node.parent;
    }
    expect(padding).toBe(56);
  });

  it('con el teclado abierto, el cuadro sube su altura (0.104.2)', async () => {
    let onShow: ((e: { endCoordinates: { height: number } }) => void) | undefined;
    let onHide: (() => void) | undefined;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, cb: never) => {
      if (name.endsWith('Show')) onShow = cb;
      else onHide = cb;
      return { remove: jest.fn() };
    }) as never);
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 48, left: 0, right: 0 }}>
        <MessagesThread list={[]} views={[]} days={90} />
      </SafeAreaInsetsContext.Provider>,
    );
    const padding = () => {
      let node = screen.getByLabelText('Mensaje para el hogar').parent;
      while (node) {
        const style = StyleSheet.flatten(node.props.style) as
          { paddingBottom?: number } | undefined;
        if (style?.paddingBottom !== undefined && style.paddingBottom > 8)
          return style.paddingBottom;
        node = node.parent;
      }
      return undefined;
    };
    expect(padding()).toBe(56);
    await act(async () => onShow?.({ endCoordinates: { height: 300 } }));
    expect(padding()).toBe(356);
    await act(async () => onHide?.());
    expect(padding()).toBe(56);
  });
});
