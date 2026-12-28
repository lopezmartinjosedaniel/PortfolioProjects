import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  askCalendarPermission,
  chooseCalendar,
  clearCalendarEvents,
  writableCalendars,
  type WritableCalendar,
} from '@/calendar/device';
import { db } from '@/db/client';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { BUSY_DAYS_KEY } from '@/domain/busyDays';
import {
  CALENDAR_DAYS,
  CALENDAR_ENABLED_KEY,
  CALENDAR_ID_KEY,
  CALENDAR_STATUS_KEY,
  parseCalendarStatus,
} from '@/domain/calendarSync';

/** «14:05» en hora local. */
const formatClock = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

import { BottomSheet } from './BottomSheet';
import { Button, Card, FieldLabel } from './components';
import { colors, spacing } from './theme';
import { Toggle } from './Toggle';

/**
 * Ajustes › Calendario del móvil (0.81, lienzo de UX 20): mis tareas y las conjuntas de los
 * próximos 14 días en la app de calendario que use cada uno. Solo en este móvil.
 */
export function CalendarSettings() {
  const on = useLocalSetting(CALENDAR_ENABLED_KEY) === '1';
  const chosen = useLocalSetting(CALENDAR_ID_KEY);
  const status = parseCalendarStatus(useLocalSetting(CALENDAR_STATUS_KEY));
  const busyOn = useLocalSetting(BUSY_DAYS_KEY) === '1';
  const [denied, setDenied] = useState(false);
  const [list, setList] = useState<WritableCalendar[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const current = list?.find((c) => c.id === chosen);

  const toggle = async (value: boolean) => {
    setNotice(null);
    if (!value) {
      setLocal(db, CALENDAR_ENABLED_KEY, null);
      await clearCalendarEvents().catch(() => undefined);
      setNotice('Quitado: se han borrado del calendario las tareas que puso Hogarín.');
      return;
    }
    const granted = await askCalendarPermission().catch(() => false);
    setDenied(!granted);
    if (granted) setLocal(db, CALENDAR_ENABLED_KEY, '1');
  };
  // Días llenos (0.97, DL2 A): leer cuántas citas hay; apagado de entrada.
  const toggleBusy = async (value: boolean) => {
    if (!value) {
      setLocal(db, BUSY_DAYS_KEY, null);
      return;
    }
    const granted = await askCalendarPermission().catch(() => false);
    setDenied(!granted);
    if (granted) setLocal(db, BUSY_DAYS_KEY, '1');
  };
  const openPicker = async () => setList(await writableCalendars().catch(() => []));
  const pick = async (id: string | null) => {
    setList(null);
    await chooseCalendar(id).catch(() => undefined);
  };

  return (
    <Card style={{ gap: spacing.md }}>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <FieldLabel>Ver mis tareas en el calendario</FieldLabel>
          <Text style={styles.help}>
            En la app de calendario que uses: las tuyas y las conjuntas de los próximos{' '}
            {CALENDAR_DAYS} días. Con hora de aviso van en su hueco; sin hora, todo el día.
          </Text>
        </View>
        <Toggle
          accessibilityLabel="Ver mis tareas en el calendario"
          value={on}
          onValueChange={toggle}
        />
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <FieldLabel>Tener en cuenta mis citas</FieldLabel>
          <Text style={styles.help}>
            Hogarín mira cuántas citas tienes cada día (no qué son) para no mover tareas a un día
            lleno: 4 citas o 3 horas ocupadas. Nada se guarda ni sale del móvil.
          </Text>
        </View>
        <Toggle
          accessibilityLabel="Tener en cuenta mis citas"
          value={busyOn}
          onValueChange={toggleBusy}
        />
      </View>
      {denied && (
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.help}>
            Sin permiso de calendario no se puede. Puedes darlo en los ajustes de Android.
          </Text>
          <Button
            label="Abrir ajustes de Android"
            variant="secondary"
            onPress={() => Linking.openSettings()}
          />
        </View>
      )}
      {on && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Elegir calendario"
            onPress={openPicker}
            style={styles.pick}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Calendario</Text>
              <Text style={styles.help}>
                {chosen && current && !current.own
                  ? `${current.title} (${current.account})`
                  : chosen && !current
                    ? 'El elegido (toca para ver)'
                    : '«Hogarín», solo en este móvil'}
              </Text>
            </View>
            <Text style={styles.help}>›</Text>
          </Pressable>
          {status && (
            <Text
              style={[styles.help, !status.ok && { color: colors.dangerText }]}
              accessibilityLiveRegion="polite"
            >
              {status.ok
                ? `Al día (${formatClock(status.at)}): ${status.count === 1 ? '1 tarea' : `${status.count} tareas`} en el calendario.`
                : `No se pudo escribir en el calendario (${formatClock(status.at)}). Prueba a elegir otro calendario o a desactivarlo y activarlo.`}
            </Text>
          )}
          <Button label="Quitar del calendario" variant="secondary" onPress={() => toggle(false)} />
        </>
      )}
      {notice && <Text style={styles.help}>{notice}</Text>}
      <Text style={styles.help}>
        Hogarín solo escribe sus eventos y no lee tus otros eventos. Sin recordatorios del
        calendario: ya avisa Hogarín. Al hacer una tarea, su evento se quita.
      </Text>
      <BottomSheet visible={list !== null} onClose={() => setList(null)}>
        <View style={{ gap: spacing.sm }}>
          <Text style={styles.title} accessibilityRole="header">
            ¿En qué calendario?
          </Text>
          <Option
            title="«Hogarín», solo en este móvil"
            sub="Recomendado: se oculta o se borra de una vez"
            selected={!chosen || !!list?.find((c) => c.id === chosen)?.own}
            onPress={() => pick(null)}
          />
          {(list ?? [])
            .filter((c) => !c.own)
            .map((c) => (
              <Option
                key={c.id}
                title={c.title}
                sub={`${c.account} · se ve donde esté esa cuenta, también con quien la compartas`}
                selected={c.id === chosen}
                onPress={() => pick(c.id)}
              />
            ))}
        </View>
      </BottomSheet>
    </Card>
  );
}

function Option(p: { title: string; sub: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: p.selected }}
      onPress={p.onPress}
      style={[styles.option, p.selected && styles.optionOn]}
    >
      <Text style={styles.label}>{p.title}</Text>
      <Text style={styles.help}>{p.sub}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  help: { fontSize: 13, lineHeight: 18, color: colors.textSecondary },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  title: { fontSize: 19, fontWeight: '800', color: colors.ink },
  pick: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  option: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 2,
    minHeight: 48,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
});
