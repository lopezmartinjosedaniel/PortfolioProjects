import { router } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { canManageMember, isAdmin, ownerMemberId, setAdmin } from '@/db/admin';
import { isOffline, MAX_MEMBERS } from '@/db/offline';
import { useChosenAdmins, useHousehold, useMe, useMembers, useTaskViews } from '@/db/hooks';
import { currentLoads, removeMember } from '@/db/sharing';
import { toISODate } from '@/domain/dates';
import { loadPoints } from '@/domain/rotation';
import { useToday } from '@/lib/useToday';
import { useSyncStatus } from '@/sync/manager';
import { AchievementBadges } from '@/ui/AchievementBadges';
import { Button, Card, IconButton, SectionTitle } from '@/ui/components';
import { alertSheet } from '@/ui/confirm';
import { MemberBadge } from '@/ui/MemberBadge';
import { useTourAnchor } from '@/ui/tourTargets';
import { colors, fonts, spacing } from '@/ui/theme';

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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.subtitle}>{household.name}</Text>
            <Text accessibilityRole="header" style={styles.title}>
              Hogar
            </Text>
          </View>
          <IconButton
            icon="settings-outline"
            label="Ajustes"
            onPress={() => router.push('/ajustes')}
          />
        </View>

        <SectionTitle>Tú</SectionTitle>
        <Card style={{ gap: spacing.sm }}>
          <Button
            label="Mi rutina y preferencias"
            variant="secondary"
            onPress={() => router.push('/perfil')}
          />
          <Button
            label="Ver sugerencias"
            variant="secondary"
            onPress={() => router.push('/sugerencias')}
          />
          <Button
            label="Ausencias y vacaciones"
            variant="secondary"
            onPress={() => router.push('/ausencias')}
          />
        </Card>

        <SectionTitle>Personas</SectionTitle>
        <View ref={peopleAnchor} collapsable={false}>
          <Card style={{ gap: spacing.md }}>
            {people.map((p) => (
              <View key={p.id} style={styles.person}>
                <View style={styles.row}>
                  <MemberBadge who={{ name: p.name, color: p.color }} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.strong}>
                      {p.name}
                      {p.id === me.id ? ' (tú)' : ''}
                    </Text>
                    <Text style={styles.help}>
                      {loadPoints(loads.get(p.id) ?? 0)} puntos de carga en 14 días
                    </Text>
                    {isOffline(p) && p.id !== me.id && (
                      <Text style={styles.help}>Sin móvil · la gestiona un admin</Text>
                    )}
                    {p.id === owner ? (
                      <Text style={styles.admin}>Admin · creó el hogar</Text>
                    ) : me.id === owner && !isOffline(p) ? (
                      <View style={styles.adminRow}>
                        <Text style={styles.help}>Admin</Text>
                        <Switch
                          accessibilityLabel={`Admin: ${p.name}`}
                          value={chosenAdmins.includes(p.id)}
                          onValueChange={(v) => setAdmin(db, p.id, v, new Date())}
                        />
                      </View>
                    ) : chosenAdmins.includes(p.id) ? (
                      <Text style={styles.admin}>Admin</Text>
                    ) : null}
                  </View>
                </View>
                {canManageMember({ meId: me.id, targetId: p.id, ownerId: owner, admin }) && (
                  <View style={styles.personActions}>
                    {sync.configured && (
                      <Button
                        label={isOffline(p) ? 'Darle la app' : 'Nuevo móvil'}
                        variant="secondary"
                        style={{ flex: 1 }}
                        onPress={() =>
                          router.push({ pathname: '/invitar', params: { member: p.id } })
                        }
                      />
                    )}
                    <Button
                      label="Sacar"
                      variant="secondary"
                      style={{ flex: 1 }}
                      onPress={() =>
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
                        )
                      }
                    />
                  </View>
                )}
              </View>
            ))}
            {admin && people.length < MAX_MEMBERS && (
              <Button
                label="Añadir persona sin móvil"
                variant="secondary"
                onPress={() => router.push('/persona-sin-movil')}
              />
            )}
            {people.length > 1 && (
              <Button label="Reparto de la semana" onPress={() => router.push('/reparto')} />
            )}
            <Button
              label="Gastos del hogar"
              variant="secondary"
              onPress={() => router.push('/gastos')}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Resumen semanal"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => router.push('/resumen')}
              />
              <Button
                label="Resumen del mes"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => router.push('/resumen-mes')}
              />
            </View>
            <Button
              label="Estadísticas"
              variant="secondary"
              onPress={() => router.push('/estadisticas')}
            />
            <Text style={styles.help}>
              Las tareas que rotan van a quien menos carga lleva (minutos × intensidad, últimos 14
              días). Las conjuntas cuentan enteras para cada uno.
            </Text>
            {sync.configured && people.length < MAX_MEMBERS && (
              <Button label="Invitar a alguien" onPress={() => router.push('/invitar')} />
            )}
          </Card>
        </View>

        <SectionTitle>Logros del hogar</SectionTitle>
        <AchievementBadges today={today} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: 60, gap: spacing.lg },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  title: { fontSize: 26, lineHeight: 31, fontFamily: fonts.heading, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  person: { gap: spacing.sm },
  // Los botones van debajo del texto, alineados con él (insignia 32 + hueco).
  personActions: { flexDirection: 'row', gap: spacing.sm, marginLeft: 32 + spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  strong: { fontWeight: '700', color: colors.ink },
  admin: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2 },
  adminRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
