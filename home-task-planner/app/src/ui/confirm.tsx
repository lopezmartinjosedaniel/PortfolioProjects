import { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from './components';
import { BottomSheet } from './BottomSheet';
import { colors, fonts, spacing, heading } from './theme';

/** Un botón de la hoja. El último es el principal. */
export type SheetAction = {
  label: string;
  /** `danger`: borra o saca algo (rojo); `cancel`: solo cierra. */
  style?: 'default' | 'danger' | 'cancel';
  onPress?: () => void;
};

type Sheet = { title: string; message?: string; actions: SheetAction[] };

let current: Sheet | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * Hoja propia en lugar de `Alert.alert` (0.32, HU14.8): mismos colores que la app, en claro y
 * oscuro, y botones grandes. Con un solo botón vale para avisar de un error.
 */
export function showSheet(title: string, message?: string, actions?: SheetAction[]) {
  current = { title, message, actions: actions?.length ? actions : [{ label: 'Entendido' }] };
  emit();
}

/** Atajo para «¿Seguro?»: Cancelar y la acción (en rojo si `danger`). */
export function confirmSheet(opts: {
  title: string;
  message?: string;
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  showSheet(opts.title, opts.message, [
    { label: 'Cancelar', style: 'cancel' },
    { label: opts.confirm, style: opts.danger ? 'danger' : 'default', onPress: opts.onConfirm },
  ]);
}

/** Misma forma que `Alert.alert`, para cambiar las llamadas sin reescribirlas. */
export function alertSheet(
  title: string,
  message?: string,
  buttons?: {
    text: string;
    style?: 'default' | 'cancel' | 'destructive';
    onPress?: () => unknown;
  }[],
) {
  showSheet(
    title,
    message,
    buttons?.map((b) => ({
      label: b.text,
      style: b.style === 'destructive' ? 'danger' : b.style,
      onPress: b.onPress ? () => void b.onPress?.() : undefined,
    })),
  );
}

function close() {
  current = null;
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Se monta una vez, en el layout raíz. */
export function SheetHost() {
  const sheet = useSyncExternalStore(subscribe, () => current);
  if (!sheet) return null;
  const run = (a: SheetAction) => {
    close();
    a.onPress?.();
  };
  // Un menú (dos opciones o más, ninguna que borre) no lleva «Cancelar»: se cierra tocando
  // fuera, con «atrás» o deslizando hacia abajo, y las opciones van en el orden escrito, todas
  // iguales. Una confirmación o algo que borra sí lo lleva: el principal, abajo del todo;
  // «Cancelar» encima.
  const options = sheet.actions.filter((a) => a.style !== 'cancel');
  const menu = options.length >= 2 && !options.some((a) => a.style === 'danger');
  const ordered = menu ? options : [...sheet.actions].reverse();
  return (
    <BottomSheet visible={true} onClose={close} style={styles.sheet}>
      <Text accessibilityRole="header" style={styles.title}>
        {sheet.title}
      </Text>
      {sheet.message ? <Text style={styles.message}>{sheet.message}</Text> : null}
      <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
        {ordered.map((a, i) => (
          <Button
            key={a.label}
            label={a.label}
            variant={
              a.style === 'danger'
                ? 'danger'
                : i === 0 && !menu && a.style !== 'cancel'
                  ? 'primary'
                  : 'secondary'
            }
            onPress={() => run(a)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.sm,
  },
  title: { fontSize: heading(20), fontFamily: fonts.heading, color: colors.ink },
  message: { fontSize: 15, lineHeight: 22, color: colors.inkMuted },
});
