import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  ACHIEVEMENTS_DEMO_KEY,
  ACHIEVEMENTS_SEEN_KEY,
  startAchievementsDemo,
  stopAchievementsDemo,
} from '@/db/achievementsData';
import { isAdmin } from '@/db/admin';
import { db } from '@/db/client';
import { useLocalSetting, useTaskViews } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { todayLists } from '@/db/views';
import { appUpdateError, missingMigrationsError } from '@/sync/serverSchema';
import { syncNow, useSyncStatus } from '@/sync/manager';
import { installedVersion } from '@/lib/appUpdate';
import {
  allLocalSettings,
  deleteLocalSetting,
  replayReleaseNotes,
  sendTestNotice,
  setTestMode,
  simulateUpdate,
  tableCounts,
} from '@/lib/testMode';
import { useToday } from '@/lib/useToday';
import { ensureNotificationPermission } from '@/notifications/setup';
import { CHALLENGES_SEEN_KEY } from '@/ui/AchievementWatcher';
import { Button, Card, EmptyState, SectionTitle } from '@/ui/components';
import { ErrorCard } from '@/ui/ErrorCard';
import { colors, spacing } from '@/ui/theme';
import { pushTrophies } from '@/ui/trophies';
import { refreshWidget } from '@/widget/WidgetBridge';

const SAMPLE_ERRORS = [
  new Error('Network request failed'),
  appUpdateError('0.9.0', '9.9.9'),
  missingMigrationsError(['20990101000000_ejemplo.sql']),
  new Error('JWT expired'),
];

/** Modo de prueba (solo admin): simular y comprobar partes de la app sin tocar datos reales. */
export default function PruebasScreen() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const sync = useSyncStatus();
  const demo = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);
  const [done, setDone] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  if (!isAdmin(db)) {
    return (
      <EmptyState
        title="Solo para el admin"
        body="El modo de prueba es para quien creó el hogar y los admins que elija."
      />
    );
  }

  const say = (text: string) => {
    setDone(text);
    setTimeout(() => setDone(null), 3000);
  };
  const lists = todayLists(views);
  const someTask = [...lists.overdue, ...lists.today, ...views][0];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.help}>
        Hogarín {installedVersion()}. Nada de aquí cambia las tareas ni se sincroniza: solo ajustes
        y avisos de este móvil.
      </Text>
      {done && <Text style={styles.done}>✓ {done}</Text>}

      <SectionTitle>Registro</SectionTitle>
      <Card style={styles.card}>
        <Text style={styles.help}>Errores y eventos de este móvil, para detectar fallos.</Text>
        <Button label="Ver el registro" onPress={() => router.push('/diagnostico')} />
      </Card>

      <SectionTitle>Trofeos y logros</SectionTitle>
      <Card style={styles.card}>
        <View style={styles.row}>
          {(['bronce', 'plata', 'oro', 'platino'] as const).map((tier) => (
            <Button
              key={tier}
              label={tier[0].toUpperCase() + tier.slice(1)}
              variant="secondary"
              style={styles.grow}
              onPress={() =>
                pushTrophies([
                  {
                    key: `prueba-${tier}-${Date.now()}`,
                    tier,
                    title: `Trofeo de prueba`,
                    description: `Así se ve un trofeo de ${tier}.`,
                  },
                ])
              }
            />
          ))}
        </View>
        <Button
          label={demo ? 'Salir del modo de prueba de logros' : 'Simular valores de logros'}
          variant="secondary"
          onPress={() => {
            if (demo) stopAchievementsDemo(db);
            else startAchievementsDemo(db, today);
            say(demo ? 'Logros reales' : 'Valores simulados en Progreso › Logros del hogar');
          }}
        />
        <Button
          label="Volver a celebrar lo conseguido"
          variant="secondary"
          onPress={() => {
            setLocal(db, ACHIEVEMENTS_SEEN_KEY, '-');
            setLocal(db, CHALLENGES_SEEN_KEY, '-');
            say('Saldrán los trofeos de lo ya conseguido');
          }}
        />
      </Card>

      <SectionTitle>Avisos (llegan en 5 s)</SectionTitle>
      <Card style={styles.card}>
        <Button
          label={`Aviso de tarea${someTask ? `: ${someTask.title}` : ''}`}
          variant="secondary"
          onPress={async () => {
            await ensureNotificationPermission();
            await sendTestNotice('task', someTask);
            say('Aviso de tarea programado');
          }}
        />
        <Button
          label="Aviso de petición"
          variant="secondary"
          onPress={async () => {
            await ensureNotificationPermission();
            await sendTestNotice('request');
            say('Aviso de petición programado');
          }}
        />
        <Button
          label="Aviso del resumen semanal"
          variant="secondary"
          onPress={async () => {
            await ensureNotificationPermission();
            await sendTestNotice('weekly');
            say('Aviso del resumen programado');
          }}
        />
      </Card>

      <SectionTitle>Actualizaciones</SectionTitle>
      <Card style={styles.card}>
        <Button
          label="Simular que hay versión nueva"
          variant="secondary"
          onPress={() => {
            simulateUpdate();
            say('Mira Hoy: aparece el aviso');
          }}
        />
        <Button
          label="Volver a ver las novedades"
          variant="secondary"
          onPress={() => {
            replayReleaseNotes();
            say('Mira Hoy: aparecen las novedades');
          }}
        />
      </Card>

      <SectionTitle>Sincronización</SectionTitle>
      <Card style={styles.card}>
        <Text style={styles.mono}>
          Estado: {sync.phase} · por subir: {sync.pending}
          {'\n'}Última: {sync.lastSyncAt ?? '—'}
          {sync.error ? `\nError: ${sync.error}` : ''}
        </Text>
        <Button label="Sincronizar ahora" variant="secondary" onPress={() => void syncNow()} />
        <Button
          label={showErrors ? 'Ocultar ejemplos de errores' : 'Ver cómo se explican los errores'}
          variant="secondary"
          onPress={() => setShowErrors(!showErrors)}
        />
        {showErrors && SAMPLE_ERRORS.map((e) => <ErrorCard key={e.message} error={e} />)}
      </Card>

      <SectionTitle>Widget</SectionTitle>
      <Card style={styles.card}>
        <Button
          label="Redibujar el widget"
          variant="secondary"
          onPress={() => {
            refreshWidget(today);
            say('Widget redibujado');
          }}
        />
      </Card>

      <SectionTitle>Datos de este móvil</SectionTitle>
      <Card style={styles.card}>
        <Text style={styles.mono}>
          {tableCounts()
            .map((t) => `${t.table}: ${t.rows}`)
            .join('\n')}
        </Text>
      </Card>

      <SectionTitle>Ajustes de este móvil</SectionTitle>
      <Card style={styles.card}>
        <Text style={styles.help}>Borrar uno vuelve a su valor por defecto.</Text>
        {allLocalSettings().map((s) => (
          <View key={s.key} style={styles.setting}>
            <Text style={[styles.mono, styles.grow]} numberOfLines={3}>
              {s.key} = {s.value}
            </Text>
            <Button
              label="Borrar"
              variant="secondary"
              onPress={() => {
                deleteLocalSetting(s.key);
                refresh();
              }}
            />
          </View>
        ))}
      </Card>

      <Button
        label="Salir del modo de prueba"
        onPress={() => {
          if (demo) stopAchievementsDemo(db);
          setTestMode(false);
          router.back();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60, gap: spacing.md },
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grow: { flex: 1 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  help: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  done: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  mono: { fontSize: 12, lineHeight: 18, color: colors.ink, fontFamily: 'monospace' },
});
