import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useAbsences, useMe, useMembers } from '@/db/hooks';
import { addAbsence, deleteAbsence } from '@/db/personalRepo';
import { addDays, diffDays, formatLongDate, type ISODate } from '@/domain/dates';
import { useToday } from '@/lib/useToday';
import { Button, Card, Chip, FieldLabel, IconButton, SectionTitle } from '@/ui/components';
import { MemberBadge } from '@/ui/MemberBadge';
import { pickDate } from '@/ui/pickDate';
import { colors, spacing } from '@/ui/theme';
import { alertSheet } from '@/ui/confirm';

const range = (a: ISODate, b: ISODate) =>
  a === b ? formatLongDate(a) : `${formatLongDate(a)} – ${formatLongDate(b)}`;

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
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 6));
  if (!me) return null;

  const upcoming = absences.filter((a) => a.endDate >= today);
  const nameOf = (id: string | null) => people.find((p) => p.id === id);

  const add = () => {
    const now = new Date();
    addAbsence(db, { memberId: who || null, startDate: start, endDate: end, today, now });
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

  const days = diffDays(start, end) + 1;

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
        <View style={styles.row}>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <FieldLabel>Desde</FieldLabel>
            <Button
              label={formatLongDate(start)}
              variant="secondary"
              onPress={() =>
                pickDate(start, (d) => {
                  setStart(d);
                  if (end < d) setEnd(d);
                })
              }
            />
          </View>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <FieldLabel>Hasta (incluido)</FieldLabel>
            <Button
              label={formatLongDate(end)}
              variant="secondary"
              onPress={() => pickDate(end, setEnd, start)}
            />
          </View>
        </View>
        <Button
          label={`Añadir ${days} ${days === 1 ? 'día' : 'días'}${who ? ` de ausencia` : ' de vacaciones'}`}
          onPress={add}
          disabled={end < start}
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
                    {range(a.startDate, a.endDate)}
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
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: 60 },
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
