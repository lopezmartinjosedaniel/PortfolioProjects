import Ionicons from '@expo/vector-icons/Ionicons';
import { track } from '@/lib/usage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { db } from '@/db/client';
import { setLocal, setStrictness } from '@/db/personalRepo';
import { createHousehold } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import {
  clampPeople,
  DEFAULT_COUNTS,
  DEFAULT_PEOPLE,
  EXTRAS,
  HOUSEHOLD_KINDS,
  MAX_PEOPLE,
  MAX_PER_ROOM,
  MIN_PEOPLE,
  PETS,
  planPreview,
  planRooms,
  type Extra,
  type HouseholdKind,
  type RoomCounts,
} from '@/domain/onboarding';
import { STRICTNESS_LABEL, type Strictness } from '@/domain/suggestions';
import { roomTemplate } from '@/domain/templates';
import { TOUR_KEY } from '@/domain/tour';
import { DropInMascot } from '@/ui/DropInMascot';
import { Toggle } from '@/ui/Toggle';
import { FIRST_STEPS_KEY } from '@/ui/FirstStepsCard';
import { Button, Chip, FieldLabel, TextField } from '@/ui/components';
import { Logo } from '@/ui/Logo';
import { colors, fonts, heading, radius, spacing } from '@/ui/theme';

const STEPS = [
  {
    title: '¿Cómo se llama tu hogar?',
    say: '¡Hola! Soy Hogarín. Cuatro preguntas rápidas y te preparo las tareas.',
  },
  {
    title: '¿Qué habitaciones hay?',
    say: 'Cuenta cada baño y dormitorio: cada uno lleva sus tareas.',
  },
  { title: '¿Algo más que cuidar?', say: 'Así añado las tareas que suelen olvidarse.' },
  {
    title: '¿Cómo de exigentes sois?',
    say: 'Puedes cambiarlo cuando quieras en Hogar, tocando tu nombre.',
  },
];

const LEVELS: { value: Strictness; help: string }[] = [
  { value: 'relaxed', help: 'Lo justo: frecuencias más largas' },
  { value: 'normal', help: 'Lo habitual en la mayoría de casas' },
  { value: 'demanding', help: 'Todo más a menudo' },
];

const ROOM_ICONS: Record<keyof RoomCounts, keyof typeof Ionicons.glyphMap> = {
  cocina: 'restaurant-outline',
  bano: 'water-outline',
  salon: 'tv-outline',
  dormitorio: 'bed-outline',
  lavadero: 'shirt-outline',
  terraza: 'leaf-outline',
  entrada: 'enter-outline',
};

/**
 * Bienvenida en 4 pasos (0.69, aprobada en el lienzo, tablero 21). Todo viene relleno: «Crear ya
 * con lo sugerido» se salta lo que quede. Unirse y recuperar siguen en el primer paso.
 */
export default function Bienvenida() {
  const [step, setStep] = useState(0);
  const [home, setHome] = useState('Nuestra casa');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<HouseholdKind | null>(null);
  const [people, setPeople] = useState(DEFAULT_PEOPLE);
  const [counts, setCounts] = useState<RoomCounts>(DEFAULT_COUNTS);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [strictness, setLevel] = useState<Strictness>('normal');

  const plan = planRooms(counts, extras, strictness, people);
  const preview = planPreview(plan, people);
  const named = home.trim().length > 0 && name.trim().length > 0;
  const canCreate = named && plan.length > 0;

  const bump = (type: keyof RoomCounts, delta: number) =>
    setCounts((c) => ({
      ...c,
      [type]: Math.max(0, Math.min(MAX_PER_ROOM, (c[type] ?? 0) + delta)),
    }));
  const pickKind = (k: (typeof HOUSEHOLD_KINDS)[number]) => {
    const next = kind === k.value ? null : k.value;
    setKind(next);
    if (next && k.people) setPeople(k.people);
  };
  const toggleExtra = (e: Extra) =>
    setExtras((x) => (x.includes(e) ? x.filter((v) => v !== e) : [...x, e]));

  const create = (quick = false) => {
    if (quick) track('bienvenida.rapido');
    const now = new Date();
    createHousehold(db, {
      name: home,
      myName: name,
      roomTypes: [],
      plan,
      today: toISODate(now),
      now,
    });
    if (strictness !== 'normal') setStrictness(db, strictness, now);
    track('hogar.creado');
    // Tutorial corto y «Primeros pasos» en Hoy (0.69).
    setLocal(db, TOUR_KEY, null);
    setLocal(db, FIRST_STEPS_KEY, 'nuevo');
    router.replace({ pathname: '/', params: { tour: 'nuevo' } });
  };

  // Análisis de uso (0.70): cada paso, para el funnel de la bienvenida.
  useEffect(() => {
    track(`bienvenida.paso${step + 1}` as 'bienvenida.paso1');
  }, [step]);
  const last = step === STEPS.length - 1;
  const next = () => (last ? create() : setStep(step + 1));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        {step === 0 && <Logo size={24} />}
        <View
          style={styles.dots}
          accessibilityLabel={`Paso ${step + 1} de ${STEPS.length}`}
          accessible
        >
          {STEPS.map((s, i) => (
            <View
              key={s.title}
              style={[styles.dot, { backgroundColor: i <= step ? colors.primary : colors.track }]}
            />
          ))}
        </View>
        <View style={styles.say}>
          <DropInMascot size={40} expression="happy" stars={4} replayKey={step} />
          <Text style={styles.sayText}>{STEPS[step].say}</Text>
        </View>
        <Text style={styles.kicker} numberOfLines={1}>
          Paso {step + 1} de {STEPS.length}
        </Text>
        <Text
          accessibilityRole="header"
          style={styles.title}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {STEPS[step].title}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <TextField label="Nombre del hogar" value={home} onChangeText={setHome} />
            <TextField
              label="Tu nombre"
              value={name}
              onChangeText={setName}
              placeholder="Por ejemplo, Ana"
            />
            <View style={styles.counter}>
              <Ionicons name="people-outline" size={22} color={colors.textSecondary} />
              <Text style={styles.counterName}>¿Cuántas personas vivís?</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Una persona menos"
                accessibilityState={{ disabled: people <= MIN_PEOPLE }}
                disabled={people <= MIN_PEOPLE}
                onPress={() => setPeople(clampPeople(people - 1))}
                hitSlop={4}
                style={[styles.round, people <= MIN_PEOPLE && styles.roundOff]}
              >
                <Ionicons
                  name="remove"
                  size={20}
                  color={people <= MIN_PEOPLE ? colors.disabledText : colors.ink}
                />
              </Pressable>
              <Text
                style={styles.count}
                accessibilityLabel={`${people} ${people === 1 ? 'persona' : 'personas'}`}
              >
                {people}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Una persona más"
                accessibilityState={{ disabled: people >= MAX_PEOPLE }}
                disabled={people >= MAX_PEOPLE}
                onPress={() => setPeople(clampPeople(people + 1))}
                hitSlop={4}
                style={[styles.round, people >= MAX_PEOPLE && styles.roundOff]}
              >
                <Ionicons
                  name="add"
                  size={20}
                  color={people >= MAX_PEOPLE ? colors.disabledText : colors.ink}
                />
              </Pressable>
            </View>
            <View style={{ gap: spacing.sm }}>
              <FieldLabel>¿Cómo vivís? (opcional)</FieldLabel>
              <View style={styles.chips}>
                {HOUSEHOLD_KINDS.map((k) => (
                  <Chip
                    key={k.value}
                    label={k.label}
                    selected={kind === k.value}
                    onPress={() => pickKind(k)}
                  />
                ))}
              </View>
            </View>
            <View style={{ gap: spacing.sm }}>
              <FieldLabel>¿Hay mascotas? (opcional)</FieldLabel>
              <View style={styles.chips}>
                {EXTRAS.filter((e) => PETS.includes(e.value)).map((e) => (
                  <Chip
                    key={e.value}
                    label={`${e.icon} ${e.label}`}
                    selected={extras.includes(e.value)}
                    onPress={() => toggleExtra(e.value)}
                  />
                ))}
              </View>
              <Text style={styles.hint}>
                Para sugerir: con 3 o más personas, cocina y baño van más a menudo; con mascotas,
                sus tareas.
              </Text>
            </View>
          </>
        )}

        {step === 1 &&
          (Object.keys(DEFAULT_COUNTS) as (keyof RoomCounts)[]).map((type) => {
            const n = counts[type] ?? 0;
            const label = roomTemplate(type).name;
            return (
              <View key={type} style={styles.counter}>
                <Ionicons name={ROOM_ICONS[type]} size={22} color={colors.textSecondary} />
                <Text
                  style={[styles.counterName, n === 0 && { color: colors.textSecondary }]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar ${label}`}
                  accessibilityState={{ disabled: n === 0 }}
                  disabled={n === 0}
                  onPress={() => bump(type, -1)}
                  hitSlop={4}
                  style={[styles.round, n === 0 && styles.roundOff]}
                >
                  <Ionicons
                    name="remove"
                    size={20}
                    color={n === 0 ? colors.disabledText : colors.ink}
                  />
                </Pressable>
                <Text style={styles.count} accessibilityLabel={`${n} ${label}`}>
                  {n}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Añadir ${label}`}
                  accessibilityState={{ disabled: n >= MAX_PER_ROOM }}
                  disabled={n >= MAX_PER_ROOM}
                  onPress={() => bump(type, 1)}
                  hitSlop={4}
                  style={styles.round}
                >
                  <Ionicons name="add" size={20} color={colors.ink} />
                </Pressable>
              </View>
            );
          })}

        {step === 2 &&
          EXTRAS.filter((e) => !PETS.includes(e.value)).map((e) => {
            const on = extras.includes(e.value);
            return (
              <Pressable
                key={e.value}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${e.label}: ${e.adds}`}
                onPress={() => toggleExtra(e.value)}
                style={[styles.option, on && styles.optionOn]}
              >
                <Text style={styles.optionIcon}>{e.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>{e.label}</Text>
                  <Text style={styles.hint}>{e.adds}</Text>
                </View>
                <Toggle
                  value={on}
                  onValueChange={() => toggleExtra(e.value)}
                  importantForAccessibility="no"
                />
              </Pressable>
            );
          })}

        {step === 3 && (
          <>
            <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
              {LEVELS.map((l) => (
                <Pressable
                  key={l.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: strictness === l.value }}
                  onPress={() => setLevel(l.value)}
                  style={[styles.option, strictness === l.value && styles.optionOn]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionTitle}>{STRICTNESS_LABEL[l.value]}</Text>
                    <Text style={styles.hint}>{l.help}</Text>
                  </View>
                  {strictness === l.value && (
                    <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                  )}
                </Pressable>
              ))}
            </View>
          </>
        )}

        {step > 0 && (
          <View
            style={styles.plan}
            accessible
            accessibilityLabel={`Tu plan: ${preview.tasks} tareas, unos ${preview.perDay} minutos al día`}
          >
            <Text style={styles.planKicker}>TU PLAN</Text>
            <Text style={styles.planBig}>
              {preview.tasks} tareas · ~{preview.perDay} min al día
            </Text>
            <Text style={styles.planText}>
              {preview.people > 1
                ? `Entre ${preview.people}, unos ${preview.perPerson} min por persona. Hogarín reparte por turnos.`
                : 'Todo para ti; si luego invitas a alguien, se reparte.'}
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.row}>
          {step > 0 && (
            <View style={{ minWidth: 110 }}>
              <Button label="Atrás" variant="secondary" onPress={() => setStep(step - 1)} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Button
              label={last ? 'Crear mi hogar' : 'Siguiente'}
              onPress={next}
              disabled={last ? !canCreate : step === 0 && !named}
            />
          </View>
        </View>
        {step === 0 ? (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Button
                label="Me han invitado"
                variant="secondary"
                onPress={() => router.push('/unirse')}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Recuperar mi hogar"
                variant="secondary"
                onPress={() => router.push('/recuperar')}
              />
            </View>
          </View>
        ) : (
          !last && (
            <Button
              label="Crear ya con lo sugerido"
              variant="secondary"
              onPress={() => create(true)}
              disabled={!canCreate}
            />
          )
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 4, borderRadius: 2 },
  say: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sayText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.inkMuted,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: { fontSize: heading(24), fontFamily: fonts.heading, color: colors.ink },
  content: { padding: spacing.lg, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 13, color: colors.textSecondary },
  counter: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  counterName: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundOff: { borderColor: colors.disabledBg, backgroundColor: colors.disabledBg },
  count: { width: 24, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.ink },
  option: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.control,
    backgroundColor: colors.surface,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionIcon: { fontSize: 24 },
  optionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  plan: { backgroundColor: colors.heroBg, borderRadius: radius.lg, padding: spacing.md, gap: 2 },
  planKicker: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, color: colors.heroText },
  planBig: { fontSize: heading(20), fontFamily: fonts.heading, color: colors.heroText },
  planText: { fontSize: 13, lineHeight: 18, color: colors.heroText },
  footer: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
});
