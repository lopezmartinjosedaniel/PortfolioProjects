import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useAbsences, useMe, useMembers } from '@/db/hooks';
import { addAbsence, deleteAbsence } from '@/db/personalRepo';
import { absenceLabel } from '@/domain/absenceLabel';
import { covers, touches } from '@/domain/absences';
import { monthOf } from '@/domain/calendar';
import { type ISODate } from '@/domain/dates';
import {
  EMPTY_SELECTION,
  formatRuns,
  tapDay,
  toRuns,
  type DaySelection,
  type SelectMode,
} from '@/domain/daySelection';
import { formatTime } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { Button, Card, Chip, FieldLabel, IconButton, SectionTitle } from '@/ui/components';
import { MemberBadge } from '@/ui/MemberBadge';
import { DayPicker } from '@/ui/DayPicker';
import { pickTime } from '@/ui/pickTime';
import { Toggle } from '@/ui/Toggle';
import { colors, spacing } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';

/**
 * Vacaciones del hogar y ausencias de cada persona (espec. M10).
 * - Vacaciones: la urgencia se congela y no hay avisos.
 * - Ausencia: a esa persona no le toca nada esos días; lo suyo se reparte.
 */
export default function Ausencias() {
  const today = useToday();
  const me = useMe();
  const people = useMembers();
  const absences = useAbsences();
  // '' = vacaciones de todo el hogar.
  const [who, setWho] = useState<string>('');
  const [mode, setMode] = useState<SelectMode>('days');
  // Desde el Calendario llega ?day=AAAA-MM-DD con ese día ya marcado.
  const { day: dayParam } = useLocalSearchParams<{ day?: string }>();
  const startDay = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : null;
  const [sel, setSel] = useState<DaySelection>(
    startDay ? { days: [startDay], anchor: null } : EMPTY_SELECTION,
  );
  const [month, setMonth] = useState(monthOf(startDay ?? today));
  // Por horas (0.96, AH1 A): de entrada, el día entero.
  const [allDay, setAllDay] = useState(true);
  const [fromTime, setFromTime] = useState(9 * 60);
  const [toTime, setToTime] = useState(14 * 60);
  if (!me) return null;

  const upcoming = absences.filter((a) => a.endDate >= today);
  const nameOf = (id: string | null) => people.find((p) => p.id === id);

  // Lo que ya cuenta para quien se elige: sus ausencias y las vacaciones del hogar.
  const relevant = absences.filter((a) => a.memberId === null || (who && a.memberId === who));
  const marked = (day: ISODate) => {
    const a = relevant.find((x) => touches(x, day));
    if (!a) return null;
    const hours = covers(a, day) ? '' : ' unas horas';
    return a.memberId === null
      ? `vacaciones del hogar${hours}`
      : `fuera ${nameOf(a.memberId)?.name ?? ''}${hours}`;
  };
  // Los días que ya están cubiertos no se vuelven a guardar.
  const sameWho = absences.filter((a) => a.memberId === (who || null));
  const newDays = sel.days.filter((d) => !sameWho.some((a) => covers(a, d)));
  const runs = toRuns(newDays);
  const count = newDays.length;

  // Días sueltos con horas: el mismo tramo cada día; «Del… al…»: salida y vuelta.
  const sameDayTimes = mode === 'days' || runs.every((r) => r.startDate === r.endDate);
  const badTimes = !allDay && sameDayTimes && toTime <= fromTime;
  const add = () => {
    const now = new Date();
    const memberId = who || null;
    if (allDay) {
      for (const r of runs) addAbsence(db, { memberId, ...r, today, now });
    } else if (mode === 'days') {
      for (const d of newDays) {
        addAbsence(db, {
          memberId,
          startDate: d,
          endDate: d,
          startTime: fromTime,
          endTime: toTime,
          today,
          now,
        });
      }
    } else {
      for (const r of runs) {
        addAbsence(db, { memberId, ...r, startTime: fromTime, endTime: toTime, today, now });
      }
    }
    setSel(EMPTY_SELECTION);
  };

  const pickMode = (m: SelectMode) => {
    setMode(m);
    setSel(EMPTY_SELECTION);
  };

  const remove = (id: string, label: string) =>
    alertSheet('Quitar', `¿Quitar «${label}»?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: () => deleteAbsence(db, id, today, new Date()),
      },
    ]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        En vacaciones del hogar no hay avisos y las tareas no se van acumulando: al volver, cada una
        sigue donde estaba. Si solo falta una persona, lo que le tocara pasa a quien está, y su
        carga se compara solo con los días que estuvo.
      </Text>

      <SectionTitle>Añadir</SectionTitle>
      <Card style={{ gap: spacing.md }}>
        <FieldLabel>¿Quién?</FieldLabel>
        <View style={styles.wrap}>
          <Chip label="Todo el hogar" selected={who === ''} onPress={() => setWho('')} />
          {people.length > 1 &&
            people.map((p) => (
              <Chip
                key={p.id}
                label={p.id === me.id ? `${p.name} (tú)` : p.name}
                selected={who === p.id}
                onPress={() => setWho(p.id)}
              />
            ))}
        </View>
        <FieldLabel>¿Qué días?</FieldLabel>
        <View style={styles.wrap}>
          <Chip label="Días sueltos" selected={mode === 'days'} onPress={() => pickMode('days')} />
          <Chip label="Del… al…" selected={mode === 'range'} onPress={() => pickMode('range')} />
        </View>
        <Text style={styles.help}>
          {mode === 'days'
            ? 'Toca cada día que vas a estar fuera; otro toque lo quita.'
            : sel.anchor
              ? 'Ahora toca el último día.'
              : 'Toca el primer día y luego el último.'}
        </Text>
        <DayPicker
          month={month}
          onMonth={setMonth}
          today={today}
          selected={sel.days}
          anchor={sel.anchor}
          onTap={(d) => setSel((current) => tapDay(current, d, mode))}
          marked={marked}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.strong}>Todo el día</Text>
            <Text style={styles.help}>
              {allDay
                ? 'Quítalo para elegir las horas.'
                : mode === 'days'
                  ? 'Las mismas horas cada día elegido.'
                  : 'A qué hora te vas el primer día y a qué hora vuelves el último.'}
            </Text>
          </View>
          <Toggle accessibilityLabel="Todo el día" value={allDay} onValueChange={setAllDay} />
        </View>
        {!allDay && (
          <View style={styles.row}>
            <Text style={[styles.help, { flex: 1 }]}>
              {mode === 'days' ? 'De' : 'Se va el primer día a las'}
            </Text>
            <Button
              label={formatTime(fromTime)}
              variant="secondary"
              onPress={() => pickTime(fromTime, setFromTime)}
            />
            <Text style={styles.help}>{mode === 'days' ? 'a' : 'y vuelve a las'}</Text>
            <Button
              label={formatTime(toTime)}
              variant="secondary"
              onPress={() => pickTime(toTime, setToTime)}
            />
          </View>
        )}
        {badTimes && (
          <Text style={[styles.help, { color: colors.danger }]}>
            La hora de vuelta tiene que ser después de la de salida.
          </Text>
        )}
        {sel.days.length > 0 && (
          <View style={styles.row}>
            <Text style={[styles.help, { flex: 1 }]}>
              {count === 0 ? 'Esos días ya están apuntados.' : formatRuns(runs)}
            </Text>
            <Button label="Borrar" variant="secondary" onPress={() => setSel(EMPTY_SELECTION)} />
          </View>
        )}
        <Button
          label={
            sel.anchor !== null
              ? 'Falta el último día'
              : count === 0
                ? 'Elige los días'
                : `Añadir ${count} ${count === 1 ? 'día' : 'días'}${who ? ' de ausencia' : ' de vacaciones'}`
          }
          onPress={add}
          disabled={count === 0 || sel.anchor !== null || badTimes}
        />
      </Card>

      <SectionTitle>Próximas y en curso</SectionTitle>
      {upcoming.length === 0 ? (
        <Text style={styles.help}>No hay ninguna.</Text>
      ) : (
        <Card style={{ gap: spacing.md }}>
          {upcoming.map((a) => {
            const person = nameOf(a.memberId);
            const title = person ? `Fuera: ${person.name}` : 'Vacaciones del hogar';
            return (
              <View key={a.id} style={styles.row}>
                {person ? (
                  <MemberBadge who={{ name: person.name, color: person.color }} size={32} />
                ) : (
                  <View style={styles.vacationDot} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.strong}>{title}</Text>
                  <Text style={styles.help}>
                    {absenceLabel(a)}
                    {a.startDate <= today ? ' · ahora' : ''}
                  </Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  label={`Quitar ${title}`}
                  onPress={() => remove(a.id, title)}
                />
              </View>
            );
          })}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  vacationDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.vacation,
  },
});
