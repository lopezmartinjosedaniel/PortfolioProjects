import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { canManageMember, isAdmin, ownerMemberId, setAdmin } from '@/db/admin';
import { isOffline, MAX_MEMBERS } from '@/db/offline';
import {
  useChosenAdmins,
  useHousehold,
  useLocalSetting,
  useMe,
  useMembers,
  usePurchases,
  useTaskViews,
} from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { recentMinutes, removeMember } from '@/db/sharing';
import { DAY_CAP_KEY, DAY_CAP_OPTIONS, parseDayCap } from '@/domain/dayCap';
import { toISODate } from '@/domain/dates';
import { balanceLine, monthBalances, monthOf, settleUp } from '@/domain/expenses';
import { NUDGE_MESSAGE, staleDays, staleLabel } from '@/domain/presence';
import { formatDuration } from '@/domain/monthly';
import { tabUsesTwoPanes, useLayoutClass } from '@/ui/layout';
import { RoutePane, usePaneNav } from '@/ui/RoutePane';
import { TwoPane } from '@/ui/TwoPane';
import { useToday } from '@/lib/useToday';
import { useSyncStatus } from '@/sync/manager';
import { IconButton } from '@/ui/components';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { OptionSheet } from '@/ui/OptionSheet';
import { alertSheet } from '@/ui/confirm';
import { MemberBadge } from '@/ui/MemberBadge';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, spacing, heading, fitLines } from '@/ui/theme';

/**
 * Hogar (0.32, HU14.8): las personas del hogar y su reparto. Desde la 0.96 (HG) lo tuyo se abre
 * con tu fila, los resúmenes y logros están en Progreso (Hoy) y las herramientas de tareas y los
 * gastos, en Hogar › «Dinero» (0.106). Los ajustes de este móvil están en Ajustes (el engranaje).
 */
export default function HogarScreen() {
  const dayCap = parseDayCap(useLocalSetting(DAY_CAP_KEY));
  const [capSheet, setCapSheet] = useState(false);
  const peopleAnchor = useTourAnchor('hogar.people');
  const { household } = useHousehold();
  const me = useMe();
  const people = useMembers();
  const today = useToday();
  const { purchases, expenses, shares, missing } = usePurchases(monthOf(today), today);
  const missingCosts = missing.length;
  const balance = balanceLine(
    settleUp(
      monthBalances(
        [...purchases, ...expenses],
        people.map((p) => p.id),
        shares,
      ),
    ),
    me?.id ?? null,
    (id) => people.find((p) => p.id === id)?.name ?? 'Alguien',
  );
  const chosenAdmins = useChosenAdmins();
  // Quien creó el hogar: la persona más antigua (useMembers ya refresca al cambiar).
  const owner = people.length ? ownerMemberId(db) : null;
  // Suscribe la pantalla a los cambios de tareas para que la carga se recalcule al completar.
  useTaskViews(today);
  // Tablet (0.110, PL2 A): lista a la izquierda y lo elegido a la derecha.
  const panes = tabUsesTwoPanes(useLayoutClass(), 'hogar');
  const { route: paneRoute, open } = usePaneNav(panes);
  const minutes = recentMinutes(db, today);
  const sync = useSyncStatus();
  if (!household || !me) return null;
  const admin = isAdmin(db);
  // Lo que se puede hacer con cada persona (0.61: en su menú ⋯, solo lo permitido).
  const memberActions = (p: (typeof people)[number]) => {
    const out: { text: string; style?: 'destructive'; onPress: () => void }[] = [];
    if (me.id === owner && p.id !== owner && !isOffline(p)) {
      const on = chosenAdmins.includes(p.id);
      out.push({
        text: on ? 'Quitar de admin' : 'Hacer admin',
        onPress: () => setAdmin(db, p.id, !on, new Date()),
      });
    }
    if (canManageMember({ meId: me.id, targetId: p.id, ownerId: owner, admin })) {
      if (sync.configured) {
        out.push({
          text: isOffline(p) ? 'Darle la app' : 'Nuevo móvil',
          onPress: () => router.push({ pathname: '/invitar', params: { member: p.id } }),
        });
      }
      out.push({
        text: 'Sacar del hogar',
        style: 'destructive',
        onPress: () =>
          alertSheet(
            'Sacar del hogar',
            `${p.name} dejará de ver el hogar. Su historial se conserva y sus tareas se reparten.`,
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Sacar',
                style: 'destructive',
                onPress: () => {
                  const now = new Date();
                  removeMember(db, p.id, toISODate(now), now);
                },
              },
            ],
          ),
      });
    }
    return out;
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TwoPane enabled={panes} detail={<RoutePane route={paneRoute} />}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.subtitle}>{household.name}</Text>
              <Text
                accessibilityRole="header"
                style={styles.title}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                Hogar
              </Text>
            </View>
            <IconButton
              icon="settings-outline"
              label="Ajustes"
              onPress={() => router.push('/ajustes')}
            />
          </View>

          <View ref={peopleAnchor} collapsable={false}>
            <ListGroup title={`Personas · ${people.length}`}>
              {people.map((p) => {
                const actions = memberActions(p);
                const role =
                  p.id === owner
                    ? 'Admin · creó el hogar'
                    : chosenAdmins.includes(p.id)
                      ? 'Admin'
                      : isOffline(p)
                        ? 'Sin móvil · lo gestiona un admin'
                        : null;
                // En minutos, no en puntos (0.108, tablero 54, RV3 A).
                const points = `${formatDuration(minutes.get(p.id) ?? 0)} en 14 días`;
                return (
                  <View key={p.id} style={styles.person}>
                    <MemberBadge who={{ name: p.name, color: p.color }} size={34} />
                    <Pressable
                      disabled={p.id !== me.id}
                      accessibilityRole={p.id === me.id ? 'button' : undefined}
                      accessibilityHint={
                        p.id === me.id ? 'Tu rutina, ausencias y sugerencias' : undefined
                      }
                      onPress={() => open('/tu')}
                      style={{ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' }}
                    >
                      <Text style={styles.strong} numberOfLines={fitLines(1)}>
                        {p.name}
                        {p.id === me.id ? ' (tú)' : ''}
                      </Text>
                      <Text style={styles.help} numberOfLines={fitLines(1)}>
                        {role ? `${role} · ${points}` : points}
                      </Text>
                      {staleDays(p, me.id, me.seenHidden === true, today) !== null && (
                        <Text style={styles.stale} numberOfLines={fitLines(2)}>
                          {staleLabel(p.seenOn!, today)}: no ve lo de estos días
                        </Text>
                      )}
                      {p.id === me.id && (
                        <Text style={styles.nudge} numberOfLines={fitLines(1)}>
                          Tu rutina, ausencias y sugerencias ›
                        </Text>
                      )}
                    </Pressable>
                    {staleDays(p, me.id, me.seenHidden === true, today) !== null && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Avisar a ${p.name}`}
                        hitSlop={8}
                        onPress={() => void Share.share({ message: NUDGE_MESSAGE })}
                      >
                        <Text style={styles.nudge}>Avisarle</Text>
                      </Pressable>
                    )}
                    {actions.length > 0 && (
                      <IconButton
                        icon="ellipsis-horizontal"
                        label={`Opciones de ${p.name}`}
                        onPress={() =>
                          alertSheet(p.name, undefined, [
                            { text: 'Cancelar', style: 'cancel' },
                            ...actions,
                          ])
                        }
                      />
                    )}
                  </View>
                );
              })}
              {sync.configured && people.length < MAX_MEMBERS && (
                <ListRow
                  accent
                  icon="person-add-outline"
                  label="Invitar a alguien"
                  onPress={() => router.push('/invitar')}
                />
              )}
              {admin && people.length < MAX_MEMBERS && (
                <ListRow
                  accent
                  icon="add"
                  label="Añadir persona sin móvil"
                  onPress={() => router.push('/persona-sin-movil')}
                />
              )}
            </ListGroup>
            <Text style={[styles.help, { marginTop: spacing.sm }]}>
              Las tareas que rotan van a quien menos carga lleva (minutos × intensidad, últimos 14
              días). Las conjuntas cuentan enteras para cada persona.
            </Text>
          </View>

          {/* Herramientas del hogar (0.106, lienzo de UX 51.2, MV2 A y MV3 A). */}
          <ListGroup title="Juntos">
            {people.length > 1 && (
              <ListRow
                icon="git-compare-outline"
                label="Reparto de la semana"
                onPress={() => open('/reparto')}
              />
            )}
            {/* Tope diario (0.94, QC2), de este móvil; desde la 0.106.1 aquí y no en Ajustes. */}
            <ListRow
              icon="speedometer-outline"
              label="Tope diario"
              value={dayCap ? `${dayCap} min` : 'Sin tope'}
              hint="Si hoy te toca más, Hoy te avisa y te propone pasar lo que sobra a otros días. Solo en este móvil"
              onPress={() => setCapSheet(true)}
            />
            <ListRow
              icon="trending-down-outline"
              label="Bajar el ritmo"
              value="Menos tareas un tiempo"
              hint="Espacia las tareas durante una temporada"
              onPress={() => router.push('/ritmo')}
            />
          </ListGroup>

          <ListGroup title="Dinero">
            <ListRow
              icon="wallet-outline"
              label="Gastos"
              badge={missingCosts > 0 ? `${missingCosts} sin coste` : null}
              value={balance}
              hint="Quién pagó, quién debe y cómo va el mes"
              onPress={() => open('/gastos')}
            />
          </ListGroup>

          <ListGroup>
            {/* Ayuda a la vista (0.103, lienzo de UX 42, UA3 A). */}
            <ListRow
              icon="help-circle-outline"
              label="Ayuda"
              value="Preguntas, tutorial y sugerencias"
              onPress={() => open('/ayuda')}
            />
          </ListGroup>
        </ScrollView>
      </TwoPane>
      <OptionSheet<string>
        visible={capSheet}
        title="Tope diario"
        options={[
          { value: '', label: 'Sin tope', hint: 'Hoy no avisa por los minutos' },
          ...DAY_CAP_OPTIONS.map((m) => ({ value: String(m), label: `${m} min` })),
        ]}
        value={dayCap ? String(dayCap) : ''}
        onPick={(v) => {
          setLocal(db, DAY_CAP_KEY, v || null);
          setCapSheet(false);
        }}
        onClose={() => setCapSheet(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  stale: { fontSize: 12, color: colors.warningText },
  nudge: { fontSize: 14, fontWeight: '700', color: colors.primary },
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  subtitle: { fontSize: 12, color: colors.textSecondary },
  title: {
    fontSize: heading(26),
    lineHeight: heading(31),
    fontFamily: fonts.heading,
    color: colors.ink,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  person: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  strong: { fontSize: 15, fontWeight: '600', color: colors.ink },
});
