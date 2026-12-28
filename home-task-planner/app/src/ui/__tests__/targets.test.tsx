import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button, Chip, CollapsibleSection, IconButton } from '../components';
import { ViewButton } from '../ListControls';

/**
 * Objetivos táctiles (0.67, WCAG 2.5.8 y guía de Android): todo lo que se toca mide al menos
 * 48 dp de alto, contando el margen de toque (hitSlop).
 */
type Slop = number | { top?: number; bottom?: number } | undefined;
function touchHeight(el: { props: { style?: unknown; hitSlop?: Slop } }) {
  const raw =
    typeof el.props.style === 'function'
      ? (el.props.style as (s: { pressed: boolean }) => unknown)({ pressed: false })
      : el.props.style;
  const style = StyleSheet.flatten(raw as Parameters<typeof StyleSheet.flatten>[0]) as
    { height?: number; minHeight?: number } | undefined;
  const h = style?.height ?? style?.minHeight ?? 0;
  const slop = el.props.hitSlop;
  const extra =
    typeof slop === 'number' ? slop * 2 : slop ? (slop.top ?? 0) + (slop.bottom ?? 0) : 0;
  return h + extra;
}

describe('objetivos táctiles de 48 dp', () => {
  it.each([
    ['botón', <Button key="b" label="Guardar" onPress={() => undefined} />],
    ['botón de icono', <IconButton key="i" icon="add" label="Añadir" onPress={() => undefined} />],
    ['chip', <Chip key="c" label="Todas" selected={false} onPress={() => undefined} />],
    [
      'botón Ver',
      <ViewButton
        key="v"
        text="Ver"
        a11y="Ver y ordenar"
        active={false}
        onPress={() => undefined}
      />,
    ],
    [
      'sección plegable',
      <CollapsibleSection key="s" title="Vencidas" count={1} collapsed onToggle={() => undefined}>
        {null}
      </CollapsibleSection>,
    ],
  ])('%s', async (_name, element) => {
    await render(element);
    for (const el of screen.getAllByRole('button')) {
      expect(touchHeight(el as never)).toBeGreaterThanOrEqual(48);
    }
  });
});
