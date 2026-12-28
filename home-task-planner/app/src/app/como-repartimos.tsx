import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { useLoadSharesRaw, useMe, useMembers } from '@/db/hooks';
import { saveLoadShares } from '@/db/loadShares';
import { applyRebalance, weekRebalance } from '@/db/rebalance';
import {
  isAgreed,
  parseLoadShares,
  roundedPercents,
  serializeShares,
  stepShare,
} from '@/domain/loadShares';
import { useToday } from '@/lib/useToday';
import { syncSoon } from '@/sync/manager';
import { Button, Card, Chip, EmptyState } from '@/ui/components';
import { MemberBadge } from '@/ui/MemberBadge';
import { colors, radius, spacing } from '@/ui/theme';

/**
 * Cómo repartimos (0.99, lienzo de UX 34, QE3 A y QE4 B): a partes iguales o con un porcentaje
 * acordado por persona, de 10 en 10. Lo puede cambiar cualquiera del hogar; el resto lo ve en Hoy.
 * Al guardar se recalcula el reparto de la semana.
 */
export default function ComoRepartimos() {
  const today = useToday();
  const people = useMembers();
  const me = useMe();
  const raw = useLoadSharesRaw();
  const memberIds = people.map((p) => p.id);
  const saved = parseLoadShares(raw);
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<Map<string, number> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (people.length < 2) {
    return (
      <EmptyState
        title="Hace falta alguien más"
        body="Cuando haya más personas en el hogar, aquí podréis acordar cómo os repartís las tareas."
      />
    );
  }

  const isOn = agreed ?? isAgreed(memberIds, saved);
  const pct = draft ?? roundedPercents(memberIds, isOn ? saved : null);
  const step = (id: string, delta: 1 | -1) => {
    const next = stepShare(memberIds, pct, id, delta);
    if (next) setDraft(next);
  };
  const changed =
    (serializeShares(memberIds, isOn ? pct : new Map()) ?? '') !==
    (isAgreed(memberIds, saved)
      ? (serializeShares(memberIds, roundedPercents(memberIds, saved)) ?? '')
      : '');

  const save = () => {
    if (!me) return;
    const now = new Date();
    saveLoadShares(db, isOn ? serializeShares(memberIds, pct) : null, me.id, now);
    const r = weekRebalance(db, today);
    const n = r.changes.length > 0 ? applyRebalance(db, r, now) : 0;
    syncSoon(300);
    setDraft(null);
    setAgreed(null);
    setNotice(
      `Guardado. ${n === 0 ? 'La semana ya estaba bien repartida.' : n === 1 ? '1 tarea cambia de persona.' : `${n} tareas cambian de persona.`} El resto del hogar lo verá en Hoy.`,
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.chips}>
        <Chip
          label="A partes iguales"
          selected={!isOn}
          onPress={() => {
            setAgreed(false);
            setDraft(null);
          }}
        />
        <Chip
          label="Acordado"
          selected={isOn}
          onPress={() => {
            setAgreed(true);
            setDraft(null);
          }}
        />
      </View>
      <Card style={{ gap: spacing.md }}>
        {people.map((p) => {
          const value = pct.get(p.id) ?? 0;
          return (
            <View key={p.id} style={{ gap: 6 }}>
              <View style={styles.row}>
                <MemberBadge who={{ name: p.name, color: p.color }} size={26} />
                <Text style={[styles.strong, { flex: 1 }]}>{p.name}</Text>
                {isOn && (
                  <>
                    <StepButton label="−" name={p.name} onPress={() => step(p.id, -1)} />
                    <Text style={styles.pct}>{Math.round(value)} %</Text>
                    <StepButton label="+" name={p.name} onPress={() => step(p.id, 1)} />
                  </>
                )}
                {!isOn && <Text style={styles.pct}>{Math.round(value)} %</Text>}
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${Math.min(100, value)}%`, backgroundColor: p.color },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </Card>
      <Text style={styles.help}>
        {isOn
          ? 'De 10 en 10. El reparto automático, el ajuste de cada día y «Recalcular reparto» buscan esta proporción. Útil si alguien tiene menos tiempo de forma habitual (trabajo, estudios); para días sueltos, mejor una ausencia.'
          : 'Cada persona recibe más o menos la misma carga, descontando ausencias y días llenos.'}
      </Text>
      <Text style={styles.help}>
        Lo puede cambiar cualquiera del hogar; se avisa al resto en Hoy.
      </Text>
      <Button label="Guardar y recalcular el reparto" onPress={save} disabled={!changed || !me} />
      {notice && (
        <Card style={{ gap: spacing.sm, backgroundColor: colors.primarySoft }}>
          <Text style={styles.strong}>{notice}</Text>
          <Button label="Ver el reparto" variant="secondary" onPress={() => router.back()} />
        </Card>
      )}
    </ScrollView>
  );
}

function StepButton({
  label,
  name,
  onPress,
}: {
  label: string;
  name: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label === '+' ? 'Más' : 'Menos'} para ${name}`}
      onPress={onPress}
      hitSlop={6}
      style={styles.step}
    >
      <Text style={styles.stepText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  strong: { fontSize: 15, fontWeight: '700', color: colors.ink },
  pct: { fontSize: 15, fontWeight: '800', color: colors.ink, minWidth: 48, textAlign: 'center' },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  step: {
    width: 36,
    height: 36,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  stepText: { fontSize: 20, fontWeight: '800', color: colors.ink },
});
