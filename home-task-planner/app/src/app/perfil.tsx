import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { db } from '@/db/client';
import { useMe, useStrictness, useTaskViews } from '@/db/hooks';
import { EMPTY_PROFILE, getProfile, saveProfile, setStrictness } from '@/db/personalRepo';
import type { Preferences } from '@/domain/profile';
import { STRICTNESS_LABEL, type Strictness } from '@/domain/suggestions';
import { formatTime, WEEKDAYS_MASK, type DayMinutes } from '@/domain/time';
import { useToday } from '@/lib/useToday';
import { Button, Card, Chip, FieldLabel, SectionTitle } from '@/ui/components';
import { DaysPicker } from '@/ui/DaysPicker';
import { pickTime } from '@/ui/pickTime';
import { colors, spacing } from '@/ui/theme';

const STRICTNESS_HELP: Record<Strictness, string> = {
  relaxed: 'Las tareas se espacian más.',
  normal: 'Las frecuencias habituales.',
  demanding: 'Las tareas vuelven antes.',
};

function TimeRow({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: DayMinutes | null;
  fallback: DayMinutes;
  onChange: (v: DayMinutes | null) => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.body, { flex: 1 }]}>{label}</Text>
      <Button
        label={value === null ? 'Elegir' : formatTime(value)}
        variant="secondary"
        onPress={() => pickTime(value ?? fallback, onChange)}
      />
    </View>
  );
}

/**
 * Formulario de rutina diaria y preferencias (espec. HU2.1). Opcional: con
 * `inicial=1` se muestra tras crear o unirse a un hogar y se puede saltar.
 */
export default function Perfil() {
  const me = useMe();
  // El formulario se monta cuando ya se sabe quién soy, para cargar mi perfil guardado.
  return me ? <PerfilForm memberId={me.id} /> : null;
}

function PerfilForm({ memberId }: { memberId: string }) {
  const { inicial } = useLocalSearchParams<{ inicial?: string }>();
  const first = inicial === '1';
  const today = useToday();
  const { views } = useTaskViews(today);
  const currentStrictness = useStrictness();
  const [profile, setProfile] = useState(() => getProfile(db, memberId) ?? EMPTY_PROFILE);
  const [strictness, setLocalStrictness] = useState<Strictness | null>(null);
  const [away, setAway] = useState(profile.awayMask !== 0);

  const set = <K extends keyof typeof profile>(key: K, value: (typeof profile)[K]) =>
    setProfile((p) => ({ ...p, [key]: value }));
  const titles = [...new Set(views.map((v) => v.title))].sort((a, b) => a.localeCompare(b, 'es'));
  const prefer = (title: string, value: 'like' | 'avoid') => {
    const next: Preferences = { ...profile.preferences };
    if (next[title] === value) delete next[title];
    else next[title] = value;
    set('preferences', next);
  };
  const shownStrictness = strictness ?? currentStrictness;

  const save = () => {
    const now = new Date();
    const saved = away ? profile : { ...profile, awayMask: 0, awayFrom: null, awayTo: null };
    saveProfile(db, memberId, saved, now);
    if (strictness && strictness !== currentStrictness) setStrictness(db, strictness, now);
    if (first) router.replace({ pathname: '/sugerencias', params: { inicial: '1' } });
    else router.back();
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.body}>
          {first
            ? 'Unas preguntas para ajustar avisos y repartos. Es opcional: puedes saltarlo y rellenarlo más tarde en Hogar.'
            : 'Con esto Hogarín no te avisa mientras duermes o estás fuera, y reparte teniendo en cuenta lo que prefieres.'}
        </Text>

        <SectionTitle>Tu día</SectionTitle>
        <Card style={{ gap: spacing.md }}>
          <TimeRow
            label="Me levanto"
            value={profile.wakeMinutes}
            fallback={7 * 60 + 30}
            onChange={(v) => set('wakeMinutes', v)}
          />
          <TimeRow
            label="Me acuesto"
            value={profile.sleepMinutes}
            fallback={23 * 60}
            onChange={(v) => set('sleepMinutes', v)}
          />
          <View style={styles.row}>
            <Text style={[styles.body, { flex: 1 }]}>
              Paso horas fuera de casa (trabajo, clase)
            </Text>
            <Switch
              accessibilityLabel="Horas fuera de casa"
              value={away}
              onValueChange={(on) => {
                setAway(on);
                if (on && profile.awayMask === 0) {
                  setProfile((p) => ({
                    ...p,
                    awayMask: WEEKDAYS_MASK,
                    awayFrom: 9 * 60,
                    awayTo: 18 * 60,
                  }));
                }
              }}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor={colors.surface}
            />
          </View>
          {away && (
            <>
              <FieldLabel>Días fuera</FieldLabel>
              <DaysPicker
                value={profile.awayMask}
                onChange={(m) => set('awayMask', m)}
                label="Fuera el"
              />
              <TimeRow
                label="Salgo"
                value={profile.awayFrom}
                fallback={9 * 60}
                onChange={(v) => set('awayFrom', v)}
              />
              <TimeRow
                label="Vuelvo"
                value={profile.awayTo}
                fallback={18 * 60}
                onChange={(v) => set('awayTo', v)}
              />
              <FieldLabel>Días de teletrabajo (estás en casa)</FieldLabel>
              <DaysPicker
                value={profile.teleworkMask}
                onChange={(m) => set('teleworkMask', m)}
                label="Teletrabajo el"
              />
            </>
          )}
        </Card>

        <SectionTitle>Exigencia del hogar</SectionTitle>
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.wrap}>
            {(Object.keys(STRICTNESS_LABEL) as Strictness[]).map((s) => (
              <Chip
                key={s}
                label={STRICTNESS_LABEL[s]}
                selected={shownStrictness === s}
                onPress={() => setLocalStrictness(s)}
              />
            ))}
          </View>
          <Text style={styles.help}>
            {STRICTNESS_HELP[shownStrictness]} Es la misma para todo el hogar; las sugerencias
            proponen frecuencias según ella.
          </Text>
        </Card>

        {titles.length > 0 && (
          <>
            <SectionTitle>Lo que prefieres</SectionTitle>
            <Text style={styles.help}>
              Cuando el reparto esté igualado, te tocará antes lo que te gusta y después lo que
              prefieres evitar. No cambia quién lleva más carga.
            </Text>
            <Card style={{ gap: spacing.xs }}>
              {titles.map((title) => {
                const pref = profile.preferences[title];
                return (
                  <View key={title} style={styles.prefRow}>
                    <Text style={[styles.body, { flex: 1 }]}>{title}</Text>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: pref === 'like' }}
                      accessibilityLabel={`Me gusta ${title}`}
                      hitSlop={6}
                      onPress={() => prefer(title, 'like')}
                      style={styles.prefButton}
                    >
                      <Ionicons
                        name={pref === 'like' ? 'thumbs-up' : 'thumbs-up-outline'}
                        size={22}
                        color={pref === 'like' ? colors.primary : colors.textSecondary}
                      />
                    </Pressable>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: pref === 'avoid' }}
                      accessibilityLabel={`Prefiero evitar ${title}`}
                      hitSlop={6}
                      onPress={() => prefer(title, 'avoid')}
                      style={styles.prefButton}
                    >
                      <Ionicons
                        name={pref === 'avoid' ? 'thumbs-down' : 'thumbs-down-outline'}
                        size={22}
                        color={pref === 'avoid' ? colors.urgencyHigh : colors.textSecondary}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </Card>
          </>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button label={first ? 'Guardar y ver sugerencias' : 'Guardar'} onPress={save} />
        {first && (
          <Button
            label="Saltar por ahora"
            variant="secondary"
            onPress={() => router.replace('/')}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.lg, paddingBottom: 40 },
  body: { fontSize: 15, lineHeight: 21, color: colors.ink },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  prefRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  prefButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  footer: {
    padding: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.background,
  },
});
