import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { LIST_PANE } from './layout';
import { colors } from './theme';

/**
 * Lista a la izquierda y detalle a la derecha (0.91, PA1). Sin `enabled`, solo la lista, como en
 * el móvil.
 */
export function TwoPane({
  enabled,
  children,
  detail,
}: {
  enabled: boolean;
  children: ReactNode;
  detail: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <View style={styles.row}>
      <View style={styles.list}>{children}</View>
      <View style={styles.detail} accessibilityLabel="Detalle">
        {detail}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  list: {
    width: LIST_PANE,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.divider,
  },
  detail: { flex: 1, backgroundColor: colors.background },
});
