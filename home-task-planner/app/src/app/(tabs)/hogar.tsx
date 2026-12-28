import { router } from 'expo-router';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { canManageMember, isAdmin, ownerMemberId, setAdmin } from '@/db/admin';
import { isOffline, MAX_MEMBERS } from '@/db/offline';
import { useChosenAdmins, useHousehold, useMe, useMembers, useTaskViews } from '@/db/hooks';
import { currentLoads, removeMember } from '@/db/sharing';
import { toISODate } from '@/domain/dates';
import { NUDGE_MESSAGE, staleDays, staleLabel } from '@/domain/presence';
import { loadPoints } from '@/domain/rotation';
import { useToday } from '@/lib/useToday';
import { useSyncStatus } from '@/sync/manager';
import { AchievementBadges } from '@/ui/AchievementBadges';
import { IconButton, SectionTitle } from '@/ui/components';
import { ListGroup, ListRow } from '@/ui/ListGroup';
import { alertSheet } from '@/ui/confirm';
import { MemberBadge } from '@/ui/MemberBadge';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, spacing, heading, fitLines } from '@/ui/theme';

/**
 * Hogar (0.32, HU14.8): tú, las personas y lo del hogar (reparto, gastos, resúmenes y logros).
 * Los ajustes de este móvil están en Ajustes (el engranaje).
 */
export default function HogarScreen() {
  const peopleAnchor = useTourAnchor('hogar.people');
  const { household } = useHousehold();
  const me = useMe();
  const people = useMembers();
  const chosenAdmins = useChosenAdmins();
  // Quien creó el hogar: la persona más antigua (useMembers ya refresca al cambiar).
  const owner = people.length ? ownerMemberId(db) : null;
  const today = useToday();
  // Suscribe la pantalla a los cambios de tareas para que la carga se recalcule al completar.
  useTaskViews(today);
  const loads = currentLoads(db, today);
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
              const points = `${loadPoints(loads.get(p.id) ?? 0)} puntos de carga`;
              return (
                <View key={p.id} style={styles.person}>
                  <MemberBadge who={{ name: p.name, color: p.color }} size={34} />
                  <View style={{ flex: 1, minWidth: 0 }}>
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
                  </View>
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
            días). Las conjuntas cuentan enteras para cada uno.
          </Text>
        </View>

        <ListGroup title="Tú">
          <ListRow label="Mi rutina y preferencias" onPress={() => router.push('/perfil')} />
          <ListRow label="Ausencias y vacaciones" onPress={() => router.push('/ausencias')} />
          <ListRow label="Sugerencias" onPress={() => router.push('/sugerencias')} />
        </ListGroup>

        <ListGroup title="Organización">
          {people.length > 1 && (
            <ListRow label="Reparto de la semana" onPress={() => router.push('/reparto')} />
          )}
          <ListRow label="Gastos del hogar" onPress={() => router.push('/gastos')} />
          <ListRow label="Resumen semanal" onPress={() => router.push('/resumen')} />
          <ListRow label="Resumen del mes" onPress={() => router.push('/resumen-mes')} />
          <ListRow label="Estadísticas" onPress={() => router.push('/estadisticas')} />
          <ListRow label="Importar tareas" onPress={() => router.push('/importar')} />
          <ListRow label="Bajar el ritmo" onPress={() => router.push('/ritmo')} />
          <ListRow label="Eliminadas hace poco" onPress={() => router.push('/eliminadas')} />
        </ListGroup>

        <SectionTitle>Logros del hogar</SectionTitle>
        <AchievementBadges today={today} />
      </ScrollView>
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
