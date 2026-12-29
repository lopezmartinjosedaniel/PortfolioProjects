import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DENSITY_OPTIONS, parseDensity, type Density } from '@/domain/density';

import { Toggle } from './Toggle';
import { BottomSheet } from './BottomSheet';
import { Button } from './components';
import { Segmented } from './Segmented';
import { colors, fonts, spacing, heading } from './theme';

export type PersonOption = { value: string; label: string };

/**
 * Controles encima de Hoy (0.60, segunda ronda de UX aprobada): una sola fila, sin carrusel.
 * En un hogar compartido, «Mías | Todas» segmentado; siempre, un botón «Ver» que abre la hoja
 * con la persona, «Solo lo urgente» y el orden (como el menú «Vista» de Todoist). El punto del
 * botón avisa de que hay algo de la hoja activo.
 */
export function ListControls({
  shared,
  person,
  onPerson,
  active,
  onView,
  onBudget,
}: {
  shared: boolean;
  /** 'me', 'all' o el id de una persona. */
  person: string;
  onPerson: (value: string) => void;
  /** Hay algo elegido en la hoja (otra persona, solo urgente u otro orden). */
  active: boolean;
  onView: () => void;
  /** «Tengo X minutos» (0.63): abre la tanda. */
  onBudget?: () => void;
}) {
  return (
    <View style={styles.row}>
      {shared ? (
        <Segmented
          label="De quién se ven las tareas"
          options={[
            { value: 'me', label: 'Mías' },
            { value: 'all', label: 'Todas' },
          ]}
          value={person === 'me' || person === 'all' ? person : null}
          onChange={onPerson}
        />
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {onBudget && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tengo X minutos: hacer una tanda"
          onPress={onBudget}
          hitSlop={4}
          style={({ pressed }) => [styles.budget, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="hourglass-outline" size={18} color={colors.ink} />
        </Pressable>
      )}
      <ViewButton
        text="Ver"
        a11y={active ? 'Ver y ordenar, con filtros activos' : 'Ver y ordenar'}
        active={active}
        onPress={onView}
      />
    </View>
  );
}

/** Botón «Ver» (Hoy, Calendario): abre una hoja; el punto avisa de que hay un filtro activo. */
export function ViewButton({
  text,
  a11y,
  active,
  onPress,
}: {
  text: string;
  a11y: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.view, pressed && { opacity: 0.75 }]}
    >
      <Ionicons name="options-outline" size={17} color={colors.ink} />
      <Text style={styles.viewText} numberOfLines={1}>
        {text}
      </Text>
      {active && <View style={styles.dot} />}
    </Pressable>
  );
}

/** Hoja «Ver y ordenar»: cada cambio se aplica al momento; «Listo» la cierra. */
export function ViewSheet({
  visible,
  onClose,
  people,
  person,
  onPerson,
  urgent,
  onUrgent,
  prioritizedOnly,
  onPrioritizedOnly,
  sorts,
  sort,
  onSort,
  density,
  onDensity,
  categories,
  category,
  onCategory,
  catchUp = 0,
  onCatchUp,
}: {
  /** «Ponerse al día» (0.89, QA1.1): cuántas vencidas de otros días se pueden poner al día. */
  catchUp?: number;
  onCatchUp?: () => void;
  /** Tipo de tarea (0.84, RA5): «Todos» y los tipos que hay. */
  categories?: PersonOption[];
  category?: string;
  onCategory?: (value: string) => void;
  /** Tamaño de las filas (0.77). */
  density?: Density;
  onDensity?: (value: Density) => void;
  visible: boolean;
  onClose: () => void;
  /** Null en un hogar de una persona. */
  people: PersonOption[] | null;
  person: string;
  onPerson: (value: string) => void;
  urgent: boolean;
  onUrgent: (on: boolean) => void;
  /** «Solo las priorizadas» (0.101, lienzo 38): solo en Hoy. */
  prioritizedOnly?: boolean;
  onPrioritizedOnly?: (on: boolean) => void;
  sorts: PersonOption[];
  sort: string;
  onSort: (value: string) => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>Ver y ordenar</Text>
      {people && (
        <View style={styles.group}>
          <Text
            style={styles.kicker}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            De quién
          </Text>
          <ChipGroup options={people} value={person} onPick={onPerson} />
        </View>
      )}
      {catchUp > 0 && onCatchUp && (
        <Pressable accessibilityRole="button" onPress={onCatchUp} style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Ponerse al día</Text>
            <Text style={styles.switchHint}>
              {catchUp === 1
                ? '1 vencida de otros días vuelve a su próxima vez'
                : `${catchUp} vencidas de otros días vuelven a su próxima vez`}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
        </Pressable>
      )}
      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.switchLabel}>Solo lo urgente</Text>
          <Text style={styles.switchHint}>Solo las vencidas</Text>
        </View>
        <Toggle accessibilityLabel="Solo lo urgente" value={urgent} onValueChange={onUrgent} />
      </View>
      {onPrioritizedOnly && (
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Solo las priorizadas</Text>
            <Text style={styles.switchHint}>Las marcadas con ★ en el hogar</Text>
          </View>
          <Toggle
            accessibilityLabel="Solo las priorizadas"
            value={!!prioritizedOnly}
            onValueChange={onPrioritizedOnly}
          />
        </View>
      )}
      {categories && categories.length > 2 && onCategory && (
        <View style={styles.group}>
          <Text
            style={styles.kicker}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            Tipo
          </Text>
          <ChipGroup options={categories} value={category ?? 'all'} onPick={onCategory} />
        </View>
      )}
      <View style={styles.group}>
        <Text style={styles.kicker} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          Orden
        </Text>
        <ChipGroup options={sorts} value={sort} onPick={onSort} />
      </View>
      {density && onDensity && (
        <View style={styles.group}>
          <Text
            style={styles.kicker}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            Tamaño de las filas
          </Text>
          <ChipGroup
            options={DENSITY_OPTIONS}
            value={density}
            onPick={(v) => onDensity(parseDensity(v))}
          />
          <Text style={styles.switchHint}>
            Compacta y mínima caben más tareas; el menú de cada una sale con una pulsación larga.
          </Text>
        </View>
      )}
      <Button label="Listo" onPress={onClose} />
    </BottomSheet>
  );
}

function ChipGroup({
  options,
  value,
  onPick,
}: {
  options: PersonOption[];
  value: string;
  onPick: (value: string) => void;
}) {
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onPick(o.value)}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.chipOn,
              pressed && { opacity: 0.75 },
            ]}
          >
            <Text style={[styles.chipText, selected && { color: colors.background }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Con letra grande, los botones bajan de línea (0.67).
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  view: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: 160,
  },
  viewText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  budget: {
    width: 44,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dot: {
    position: 'absolute',
    top: 6,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.sunflower,
  },
  title: { fontFamily: fonts.heading, fontSize: heading(20), color: colors.ink },
  group: { gap: spacing.sm },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  switchRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.divider,
  },
  switchLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  switchHint: { fontSize: 12, color: colors.textSecondary },
});
