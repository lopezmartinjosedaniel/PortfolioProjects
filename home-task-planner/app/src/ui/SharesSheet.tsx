import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { effectiveShares, type Shares } from '@/domain/expenses';

import { Button } from './components';
import { colors, radius, spacing } from './theme';

type Props = {
  visible: boolean;
  members: { id: string; name: string }[];
  shares: Shares | null;
  onSave: (shares: Shares | null) => void;
  onClose: () => void;
};

/** Cómo se reparte el gasto del hogar: a partes iguales o en porcentajes (HU6.9). */
export function SharesSheet(props: Props) {
  return <SharesSheetContent key={props.visible ? 'abierta' : 'cerrada'} {...props} />;
}

function SharesSheetContent({ visible, members, shares, onSave, onClose }: Props) {
  const start = effectiveShares(
    members.map((m) => m.id),
    shares,
  );
  // Con un decimal, y el último ajustado para que sumen 100 (3 personas: 33,3 + 33,3 + 33,4).
  const rounded = start.map((x) => Math.round(x * 10) / 10);
  if (rounded.length > 0) {
    const rest = rounded.slice(0, -1).reduce((a, b) => a + b, 0);
    rounded[rounded.length - 1] = Math.round((100 - rest) * 10) / 10;
  }
  const [texts, setTexts] = useState(rounded.map((x) => String(x).replace('.', ',')));
  const values = texts.map((t) => Number(t.replace(',', '.')));
  const sum = values.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
  const valid = values.every((v) => Number.isFinite(v) && v >= 0) && Math.abs(sum - 100) < 0.001;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={styles.sheet}>
        <Text style={styles.kicker}>Reparto del gasto</Text>
        <Text style={styles.hint}>
          Qué parte del gasto del mes pone cada persona. Por ejemplo, según lo que gana cada una.
        </Text>
        {members.map((m, i) => (
          <View key={m.id} style={styles.row}>
            <Text style={styles.name}>{m.name}</Text>
            <TextInput
              accessibilityLabel={`Porcentaje de ${m.name}`}
              value={texts[i]}
              onChangeText={(t) =>
                setTexts((cur) => cur.map((x, j) => (j === i ? t.replace(/[^0-9.,]/g, '') : x)))
              }
              keyboardType="decimal-pad"
              style={styles.input}
              maxLength={5}
            />
            <Text style={styles.unit}>%</Text>
          </View>
        ))}
        <Text style={[styles.hint, !valid && { color: colors.danger }]}>
          {valid ? 'Suma 100 %.' : `Suma ${Math.round(sum * 10) / 10} %: tiene que sumar 100 %.`}
        </Text>
        <Button
          label="Guardar"
          disabled={!valid}
          onPress={() => onSave(Object.fromEntries(members.map((m, i) => [m.id, values[i]])))}
        />
        <Button label="A partes iguales" variant="secondary" onPress={() => onSave(null)} />
        <Button label="Cancelar" variant="secondary" onPress={onClose} style={{ borderWidth: 0 }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(28, 35, 33, 0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: 16, color: colors.ink },
  input: {
    width: 80,
    height: 44,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    textAlign: 'right',
    paddingHorizontal: spacing.sm,
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
  },
  unit: { fontSize: 16, color: colors.textSecondary },
  hint: { fontSize: 12, color: colors.textSecondary },
});
