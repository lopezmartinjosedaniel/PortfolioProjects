import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { isAdmin } from '@/db/admin';
import { db } from '@/db/client';
import {
  addExpense,
  creditedMember,
  deleteExpense,
  setExpenseShares,
  settleMonth,
  updateExpense,
  type ExpenseInput,
  type ExpenseRow,
  type PurchaseRow,
} from '@/db/expenses';
import { useJointAccounts, useMascotOn, useMe, useMembers, usePurchases } from '@/db/hooks';
import { setPurchaseCost } from '@/db/repo';
import { formatRelativeDay } from '@/domain/dates';
import {
  effectiveShares,
  formatEuros,
  monthBalances,
  monthLabel,
  monthOf,
  payersOf,
  payersText,
  settleUp,
  shiftMonth,
} from '@/domain/expenses';
import { useToday } from '@/lib/useToday';
import { Button, Card, EmptyState, SectionTitle } from '@/ui/components';
import { ExpenseSheet, type ExpenseDraft } from '@/ui/ExpenseSheet';
import { MemberBadge } from '@/ui/MemberBadge';
import { SharesSheet } from '@/ui/SharesSheet';
import { colors, fonts, radius, spacing, heading } from '@/ui/theme';
import { useCostPrompt } from '@/ui/useCostPrompt';
import { TipCard } from '@/ui/TipCard';
import { useTip } from '@/ui/useTip';
import { alertSheet } from '@/ui/confirm';

/** Una línea de la lista: compra de una tarea, gasto apuntado a mano o pago entre personas. */
type Entry =
  | { kind: 'purchase'; date: string; key: string; row: PurchaseRow }
  | { kind: 'expense'; date: string; key: string; row: ExpenseRow };

const pct = (x: number) => `${Math.round(x * 10) / 10} %`.replace('.', ',');

/**
 * Gastos del hogar (HU6.8 y HU6.9): compras de las tareas, gastos apuntados a mano y pagos
 * entre personas. Por mes: total, lo que pagó cada persona, su parte (a partes iguales o en
 * porcentajes) y su saldo, con los pagos para quedar en paz.
 */
export default function Gastos() {
  const mascot = useMascotOn();
  const tip = useTip('gastos');
  const today = useToday();
  const me = useMe();
  const people = useMembers();
  const [month, setMonth] = useState(monthOf(today));
  const { purchases, expenses, shares } = usePurchases(month, today);
  const cost = useCostPrompt();
  const accounts = useJointAccounts();
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);
  const [editingShares, setEditingShares] = useState(false);

  const ids = people.map((p) => p.id);
  const balances = monthBalances([...purchases, ...expenses], ids, shares);
  const transfers = settleUp(balances);
  const total =
    purchases.reduce((s, p) => s + (p.costCents ?? 0), 0) +
    expenses.filter((e) => !e.toMemberId).reduce((s, e) => s + e.costCents, 0);
  const missing = purchases.filter((p) => p.costCents === null).length;
  const count = purchases.length + expenses.filter((e) => !e.toMemberId).length;
  const person = (id: string | null) => people.find((p) => p.id === id);
  const nameOf = (id: string | null) => person(id)?.name ?? 'Alguien que ya no está';
  const sharesPct = effectiveShares(ids, shares);
  const canEditShares = isAdmin(db);
  const memberList = people.map((p) => ({ id: p.id, name: p.name }));

  const entries: Entry[] = [
    ...purchases.map((row): Entry => ({
      kind: 'purchase',
      date: row.doneOn,
      key: row.completionId,
      row,
    })),
    ...expenses.map((row): Entry => ({ kind: 'expense', date: row.spentOn, key: row.id, row })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const editPurchase = (p: PurchaseRow) =>
    cost.ask(
      {
        title: p.title,
        payer: p.paidBy ?? creditedMember(db, p.completionId) ?? me?.id ?? '',
        initialCents: p.costCents,
        initialSplit: p.paidSplit,
      },
      (paid) => setPurchaseCost(db, p.completionId, paid, new Date()),
    );

  const openExpense = (e: ExpenseRow) =>
    setDraft({
      id: e.id,
      kind: e.toMemberId ? 'transfer' : 'expense',
      concept: e.concept,
      cents: e.costCents,
      paidBy: e.paidBy,
      paidSplit: e.paidSplit,
      toMemberId: e.toMemberId,
      spentOn: e.spentOn,
    });

  const newDraft = (kind: ExpenseDraft['kind'], over: Partial<ExpenseDraft> = {}) =>
    setDraft({
      id: null,
      kind,
      concept: '',
      cents: null,
      paidBy: me?.id ?? ids[0] ?? '',
      toMemberId: null,
      // En un mes pasado, el gasto nuevo va a ese mes.
      spentOn: month === monthOf(today) ? today : `${month}-01`,
      ...over,
    });

  const save = (input: ExpenseInput) => {
    const now = new Date();
    if (draft?.id) updateExpense(db, draft.id, input, now);
    else addExpense(db, input, now);
    setDraft(null);
  };

  const remove = () => {
    const id = draft?.id;
    if (!id) return;
    alertSheet('Eliminar', '¿Eliminar este gasto?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deleteExpense(db, id, new Date());
          setDraft(null);
        },
      },
    ]);
  };

  const settleAll = () =>
    alertSheet(
      'Saldar el mes',
      `Se apuntarán ${transfers.length === 1 ? 'el pago' : `${transfers.length} pagos`} y los saldos quedarán a 0. Hazlo cuando os hayáis pagado.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Saldar', onPress: () => settleMonth(db, month, today, new Date()) },
      ],
    );

  const canGoForward = month < monthOf(today);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {tip.show && (
        <TipCard
          mascot={mascot}
          title="Las cuentas claras"
          body="Al marcar una compra se apunta lo que costó y quién pagó. Aquí ves el saldo del mes: quién debe a quién para quedar en paz."
          onDismiss={tip.dismiss}
        />
      )}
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
          {count === 1 ? '1 gasto' : `${count} gastos`}
          {missing > 0 ? ` · ${missing} compra${missing === 1 ? '' : 's'} sin coste` : ''}
        </Text>
      </Card>
      <Button label="Añadir gasto" onPress={() => newDraft('expense')} />

      {people.length > 1 && (
        <View style={{ gap: spacing.sm }}>
          <SectionTitle>Saldo</SectionTitle>
          <Pressable
            accessibilityRole="button"
            disabled={!canEditShares}
            onPress={() => setEditingShares(true)}
            style={styles.sharesRow}
          >
            <Text style={[styles.muted, { flex: 1 }]}>
              {shares
                ? `Reparto: ${people.map((p, i) => `${p.name} ${pct(sharesPct[i])}`).join(' · ')}`
                : 'Reparto: a partes iguales'}
            </Text>
            {canEditShares && <Text style={styles.link}>Cambiar</Text>}
          </Pressable>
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
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Ver, crear o cambiar las cuentas conjuntas"
            onPress={() => router.push('/cuentas-conjuntas')}
            style={styles.sharesRow}
          >
            <Ionicons name="wallet-outline" size={18} color={colors.textSecondary} />
            <Text style={[styles.muted, { flex: 1 }]}>
              {accounts.length === 0
                ? 'Cuentas conjuntas: ninguna'
                : `Cuentas conjuntas: ${accounts.map((a) => a.name).join(' · ')}`}
            </Text>
            <Text style={styles.link}>{accounts.length === 0 ? 'Crear' : 'Ver'}</Text>
          </Pressable>
          {transfers.length > 0 ? (
            <Card style={{ gap: spacing.sm }}>
              <Text style={styles.strong}>Para quedar en paz</Text>
              {transfers.map((t) => (
                <View key={`${t.from}-${t.to}`} style={styles.transferRow}>
                  <Text style={[styles.body, { flex: 1 }]}>
                    {nameOf(t.from)} paga {formatEuros(t.cents)} a {nameOf(t.to)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      newDraft('transfer', { cents: t.cents, paidBy: t.from, toMemberId: t.to })
                    }
                    hitSlop={8}
                  >
                    <Text style={styles.link}>Apuntar pago</Text>
                  </Pressable>
                </View>
              ))}
              <Button label="Saldar el mes" variant="secondary" onPress={settleAll} />
            </Card>
          ) : (
            total > 0 && <Text style={styles.hint}>Este mes está en paz: nadie debe nada.</Text>
          )}
        </View>
      )}

      <View style={{ gap: spacing.sm }}>
        <SectionTitle>Movimientos</SectionTitle>
        {entries.length === 0 && (
          <EmptyState
            mascot={mascot ? 'thinking' : null}
            title="Sin gastos este mes"
            body="Apunta gastos con «Añadir gasto». Al marcar como hecha una tarea de compra también se pide lo que costó."
          />
        )}
        {entries.map((e) => {
          if (e.kind === 'purchase') {
            const p = e.row;
            return (
              <Pressable
                key={e.key}
                accessibilityRole="button"
                accessibilityHint="Cambiar el coste o quién pagó"
                onPress={() => editPurchase(p)}
                style={styles.item}
              >
                <Ionicons name="cart-outline" size={20} color={colors.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.strong}>{p.title}</Text>
                  <Text style={styles.muted}>
                    {formatRelativeDay(p.doneOn, today)}
                    {p.paidBy ? ` · ${payersText(payersOf(p), nameOf)}` : ''}
                  </Text>
                </View>
                {p.costCents !== null ? (
                  <Text style={styles.amount}>{formatEuros(p.costCents)}</Text>
                ) : (
                  <Text style={[styles.amount, { color: colors.danger }]}>Sin coste</Text>
                )}
              </Pressable>
            );
          }
          const x = e.row;
          const transfer = x.toMemberId !== null;
          return (
            <Pressable
              key={e.key}
              accessibilityRole="button"
              accessibilityHint="Cambiar o eliminar"
              onPress={() => openExpense(x)}
              style={styles.item}
            >
              <Ionicons
                name={transfer ? 'swap-horizontal' : 'receipt-outline'}
                size={20}
                color={colors.textSecondary}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.strong}>
                  {transfer ? `${nameOf(x.paidBy)} pagó a ${nameOf(x.toMemberId)}` : x.concept}
                </Text>
                <Text style={styles.muted}>
                  {formatRelativeDay(x.spentOn, today)}
                  {transfer ? ' · para saldar' : ` · ${payersText(payersOf(x), nameOf)}`}
                </Text>
              </View>
              <Text style={[styles.amount, transfer && { color: colors.textSecondary }]}>
                {formatEuros(x.costCents)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {cost.sheet}
      <ExpenseSheet
        draft={draft}
        members={memberList}
        today={today}
        onSave={save}
        onDelete={remove}
        onClose={() => setDraft(null)}
      />
      <SharesSheet
        visible={editingShares}
        members={memberList}
        shares={shares}
        onSave={(next) => {
          setExpenseShares(db, next, new Date());
          setEditingShares(false);
        }}
        onClose={() => setEditingShares(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 80 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: {
    fontSize: heading(20),
    fontFamily: fonts.heading,
    color: colors.ink,
    textTransform: 'capitalize',
  },
  total: { fontSize: heading(32), fontFamily: fonts.heading, color: colors.ink },
  sharesRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  balance: { fontSize: 17, fontWeight: '700' },
  transferRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  item: {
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
  link: { fontSize: 14, fontWeight: '600', color: colors.primary },
  muted: { fontSize: 13, color: colors.textSecondary },
  hint: { fontSize: 12, color: colors.textSecondary },
});
