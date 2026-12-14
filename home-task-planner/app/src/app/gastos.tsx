import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import { creditedMember, type PurchaseRow } from '@/db/expenses';
import { useMe, useMembers, usePurchases } from '@/db/hooks';
import { setPurchaseCost } from '@/db/repo';
import { formatRelativeDay } from '@/domain/dates';
import {
  formatEuros,
  monthBalances,
  monthLabel,
  monthOf,
  settleUp,
  shiftMonth,
} from '@/domain/expenses';
import { useToday } from '@/lib/useToday';
import { Card, EmptyState, SectionTitle } from '@/ui/components';
import { MemberBadge } from '@/ui/MemberBadge';
import { colors, radius, spacing } from '@/ui/theme';
import { useCostPrompt } from '@/ui/useCostPrompt';

/**
 * Gastos de la compra (HU6.8): lo que costó cada compra del mes, lo que pagó cada persona y su
 * saldo (lo pagado menos su parte, a partes iguales). Se puede apuntar o corregir un coste.
 */
export default function Gastos() {
  const today = useToday();
  const me = useMe();
  const people = useMembers();
  const [month, setMonth] = useState(monthOf(today));
  const { purchases } = usePurchases(month, today);
  const cost = useCostPrompt();

  const balances = monthBalances(
    purchases,
    people.map((p) => p.id),
  );
  const transfers = settleUp(balances);
  const total = purchases.reduce((s, p) => s + (p.costCents ?? 0), 0);
  const missing = purchases.filter((p) => p.costCents === null).length;
  const person = (id: string | null) => people.find((p) => p.id === id);
  const nameOf = (id: string | null) => person(id)?.name ?? 'Alguien que ya no está';

  const edit = (p: PurchaseRow) =>
    cost.ask(
      {
        title: p.title,
        payer: p.paidBy ?? creditedMember(db, p.completionId) ?? me?.id ?? '',
        initialCents: p.costCents,
      },
      (paid) => setPurchaseCost(db, p.completionId, paid, new Date()),
    );

  const canGoForward = month < monthOf(today);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          onPress={() => setMonth(shiftMonth(month, -1))}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={26} color={colors.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.month}>
          {monthLabel(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          disabled={!canGoForward}
          onPress={() => setMonth(shiftMonth(month, 1))}
          hitSlop={8}
          style={{ opacity: canGoForward ? 1 : 0.3 }}
        >
          <Ionicons name="chevron-forward" size={26} color={colors.ink} />
        </Pressable>
      </View>

      <Card style={{ gap: spacing.xs }}>
        <Text style={styles.muted}>Total del mes</Text>
        <Text style={styles.total}>{formatEuros(total)}</Text>
        <Text style={styles.muted}>
          {purchases.length === 1 ? '1 compra' : `${purchases.length} compras`}
          {missing > 0 ? ` · ${missing} sin coste` : ''}
          {people.length > 1
            ? ` · se reparte a partes iguales entre ${people.length} personas`
            : ''}
        </Text>
      </Card>

      {people.length > 1 && (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>Saldo</SectionTitle>
          {balances.map((b) => {
            const p = person(b.memberId);
            if (!p) return null;
            return (
              <Card key={b.memberId} style={styles.balanceRow}>
                <MemberBadge who={{ name: p.name, color: p.color }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.strong}>{p.name}</Text>
                  <Text style={styles.muted}>
                    Pagó {formatEuros(b.paid)} · le toca {formatEuros(b.share)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.balance,
                    {
                      color:
                        b.balance > 0
                          ? colors.primary
                          : b.balance < 0
                            ? colors.danger
                            : colors.textSecondary,
                    },
                  ]}
                >
                  {formatEuros(b.balance, true)}
                </Text>
              </Card>
            );
          })}
          <Text style={styles.hint}>
            Positivo: ha pagado más de su parte y le deben. Negativo: debe.
          </Text>
          {transfers.length > 0 && (
            <Card style={{ gap: spacing.xs }}>
              <Text style={styles.strong}>Para quedar en paz</Text>
              {transfers.map((t) => (
                <Text key={`${t.from}-${t.to}`} style={styles.body}>
                  {nameOf(t.from)} paga {formatEuros(t.cents)} a {nameOf(t.to)}
                </Text>
              ))}
            </Card>
          )}
        </View>
      )}

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>Compras</SectionTitle>
        {purchases.length === 0 && (
          <EmptyState
            title="Sin compras este mes"
            body="Al marcar como hecha una tarea de compra («Hacer la compra») se pide lo que costó."
          />
        )}
        {purchases.map((p) => (
          <Pressable
            key={p.completionId}
            accessibilityRole="button"
            accessibilityHint="Cambiar el coste o quién pagó"
            onPress={() => edit(p)}
            style={styles.purchase}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.strong}>{p.title}</Text>
              <Text style={styles.muted}>
                {formatRelativeDay(p.doneOn, today)}
                {p.paidBy ? ` · pagó ${nameOf(p.paidBy)}` : ''}
              </Text>
            </View>
            {p.costCents !== null ? (
              <Text style={styles.amount}>{formatEuros(p.costCents)}</Text>
            ) : (
              <Text style={[styles.amount, { color: colors.danger }]}>Sin coste</Text>
            )}
          </Pressable>
        ))}
      </View>
      {cost.sheet}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: 80 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontSize: 20, fontWeight: '700', color: colors.ink, textTransform: 'capitalize' },
  total: { fontSize: 32, fontWeight: '700', color: colors.ink },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  balance: { fontSize: 17, fontWeight: '700' },
  purchase: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  amount: { fontSize: 16, fontWeight: '700', color: colors.ink },
  strong: { fontSize: 15, fontWeight: '600', color: colors.ink },
  body: { fontSize: 14, color: colors.ink },
  muted: { fontSize: 13, color: colors.textSecondary },
  hint: { fontSize: 12, color: colors.textSecondary },
});
