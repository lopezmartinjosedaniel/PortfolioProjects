import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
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
});
