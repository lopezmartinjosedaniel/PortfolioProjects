import { useState } from 'react';
import { MONTH_SHORT, parseSeason, seasonLabel } from '@/domain/season';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { addDays, formatRelativeDay, type ISODate } from '@/domain/dates';
import { DAY_PARTS, type DayPart } from '@/domain/dayPart';
import { formatRecurrence, parseRecurrence, type Recurrence } from '@/domain/recurrence';
import { frequencyLabel } from '@/domain/schedule';
import { typicalMinutes, typicalMinutesFor } from '@/domain/typicalMinutes';
import { MAX_STEPS, type StepDraft } from '@/domain/steps';
import type { Intensity } from '@/domain/templates';
import { useToday } from '@/lib/useToday';

import { Button, Chip, FieldLabel, Footer, TextField } from './components';
import { DuplicateNotice } from './DuplicateNotice';
import { pickDate } from './pickDate';
import { RecurrencePicker } from './RecurrencePicker';
import { StepsEditor } from './StepsEditor';
import { colors, radius, spacing } from './theme';

export type TaskFormValues = {
  title: string;
  roomId: string;
  /** Con `multiRoom`: todas las habitaciones elegidas (la tarea se crea en cada una). */
  roomIds?: string[];
  frequencyDays: number;
  intensity: Intensity;
  /** Una sola vez (pendientes F3). */
  oneOff: boolean;
  /** Fecha de la puntual; null = sin fecha. */
  date: ISODate | null;
  /** Encadenada: toca `afterDays` días después de hacer esta otra tarea. */
  afterTaskId: string | null;
  afterDays: number;
  /** Días concretos (HU4.5): patrón de domain/recurrence.ts; null = cada N días. */
  recurrence: string | null;
  /** Pasos (HU4.6), en orden. */
  steps: StepDraft[];
  /** Momento del día (0.46); null = cuando sea. */
  dayPart: DayPart | null;
  /** Toda la casa (0.48): una sola tarea que cuenta en cada habitación. */
  wholeHouse?: boolean;
  /**
   * Duración estimada (0.93, al editar): la de la tarea entera (en las de toda la casa, el
   * total). Sin ella, el formulario no la enseña.
   */
  minutes?: number;
  /** Temporada (0.94, QC1): meses en que toca; null = todo el año. Sin ella, no se enseña. */
  season?: number[] | null;
};

/** Una tarea que puede ir antes (sin ciclos: no incluye esta ni las que van detrás de ella). */
export type ChainOption = { id: string; title: string; roomName: string };

const AFTER_PRESETS = [0, 1, 2, 3, 7];
const afterDaysLabel = (d: number) =>
  d === 0 ? 'El mismo día' : d === 1 ? '1 día después' : `${d} días después`;

const PRESETS = [1, 2, 3, 7, 14, 30];
const INTENSITIES: { value: Intensity; label: string }[] = [
  { value: 1, label: 'Baja' },
  { value: 2, label: 'Media' },
  { value: 3, label: 'Alta' },
];

type Props = {
  initial: TaskFormValues;
  rooms: { id: string; name: string }[];
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => void;
  extra?: React.ReactNode;
  /** Elegir varias habitaciones a la vez (al crear). */
  multiRoom?: boolean;
  /** Tareas que puede tener delante (para «Después de otra tarea»). */
  chainOptions?: ChainOption[];
  /** Tarea parecida ya existente en esas habitaciones (aviso de duplicado, 0.37). */
  duplicateOf?: (
    title: string,
    roomIds: string[],
  ) => { id: string; title: string; roomName: string } | null;
  onOpenTask?: (id: string) => void;
};

/** Formulario de tarea (crear y editar). */
export function TaskForm({
  initial,
  rooms,
  submitLabel,
  onSubmit,
  extra,
  multiRoom,
  chainOptions = [],
  duplicateOf,
  onOpenTask,
}: Props) {
  const [title, setTitle] = useState(initial.title);
  const [roomIds, setRoomIds] = useState<string[]>(
    initial.roomIds ?? (initial.roomId ? [initial.roomId] : []),
  );
  const roomId = roomIds[0] ?? '';
  const pickRoom = (id: string) => {
    if (!multiRoom) return setRoomIds([id]);
    setRoomIds((cur) => (cur.includes(id) ? cur.filter((r) => r !== id) : [...cur, id]));
  };
  const allRooms = rooms.length > 1 && roomIds.length === rooms.length;
  const [frequencyDays, setFrequencyDays] = useState(initial.frequencyDays);
  const [custom, setCustom] = useState(!PRESETS.includes(initial.frequencyDays));
  const [customText, setCustomText] = useState(String(initial.frequencyDays));
  const [intensity, setIntensity] = useState<Intensity>(initial.intensity);
  const [minutes, setMinutes] = useState(initial.minutes);
  const [season, setSeason] = useState<number[]>(initial.season ?? []);
  const toggleMonth = (m: number) =>
    setSeason((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m].sort((a, b) => a - b)));
  const stepMinutes = (d: number) =>
    setMinutes((m) => (m === undefined ? m : Math.min(1440, Math.max(1, m + d))));
  const [oneOff, setOneOff] = useState(initial.oneOff);
  const [date, setDate] = useState<ISODate | null>(initial.date);
  const [steps, setSteps] = useState<StepDraft[]>(initial.steps);
  const [dayPart, setDayPart] = useState<DayPart | null>(initial.dayPart);
  const [wholeHouse, setWholeHouse] = useState(initial.wholeHouse === true);
  const [stepText, setStepText] = useState('');
  const [chained, setChained] = useState(initial.afterTaskId !== null);
  const initialPattern = parseRecurrence(initial.recurrence);
  const [byDays, setByDays] = useState(initialPattern !== null);
  const [pattern, setPattern] = useState<Recurrence>(
    initialPattern ?? { kind: 'weekdays', days: [] },
  );
  const [dayText, setDayText] = useState(
    initialPattern?.kind === 'monthDay' ? String(initialPattern.day) : '1',
  );
  const [afterTaskId, setAfterTaskId] = useState<string | null>(initial.afterTaskId);
  const [afterCustom, setAfterCustom] = useState(!AFTER_PRESETS.includes(initial.afterDays));
  const [afterDays, setAfterDays] = useState(initial.afterDays);
  const [afterText, setAfterText] = useState(String(initial.afterDays));
  const [search, setSearch] = useState('');
  // Sin «Más opciones» (0.101, lienzo de UX 37, MO1–MO4 A): todo a la vista en su sitio; la
  // temporada y los pasos, en filas que se abren (abiertas si la tarea ya los tiene).
  const [seasonOpen, setSeasonOpen] = useState((initial.season ?? []).length > 0);
  const [stepsOpen, setStepsOpen] = useState(initial.steps.length > 0);
  const today = useToday();
  const previous = chainOptions.find((o) => o.id === afterTaskId) ?? null;
  const wait = afterCustom ? parseInt(afterText, 10) : afterDays;
  const query = search.trim().toLowerCase();
  const matches = chainOptions
    .filter((o) => o.id !== afterTaskId)
    .filter((o) => !query || `${o.title} ${o.roomName}`.toLowerCase().includes(query))
    .slice(0, 12);
  const choose = (next: 'oneOff' | 'periodic' | 'after' | 'days') => {
    setOneOff(next === 'oneOff');
    setChained(next === 'after');
    setByDays(next === 'days');
  };
  const patternValid = pattern.kind !== 'weekdays' || pattern.days.length > 0;

  const dup = duplicateOf?.(title, roomIds) ?? null;

  const days = custom ? parseInt(customText, 10) : frequencyDays;
  const valid =
    title.trim().length > 0 &&
    (roomId !== '' || (wholeHouse && rooms.length > 0)) &&
    (oneOff ||
      (chained
        ? previous !== null && Number.isInteger(wait) && wait >= 0 && wait <= 60
        : byDays
          ? patternValid
          : Number.isInteger(days) && days >= 1 && days <= 365));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextField
          label="¿Qué hay que hacer?"
          value={title}
          onChangeText={setTitle}
          placeholder="Limpiar el horno"
        />
        {dup && (
          <DuplicateNotice
            title={dup.title}
            roomName={dup.roomName}
            onOpen={onOpenTask ? () => onOpenTask(dup.id) : undefined}
          />
        )}

        <View style={styles.block}>
          <FieldLabel>{multiRoom ? 'Habitaciones' : 'Habitación'}</FieldLabel>
          <View style={styles.chips}>
            {rooms.length > 1 && (
              <Chip
                label="Toda la casa"
                selected={wholeHouse}
                onPress={() => setWholeHouse((w) => !w)}
              />
            )}
            {!wholeHouse &&
              rooms.map((r) => (
                <Chip
                  key={r.id}
                  label={r.name}
                  selected={roomIds.includes(r.id)}
                  onPress={() => pickRoom(r.id)}
                />
              ))}
            {multiRoom && !wholeHouse && rooms.length > 1 && (
              <Chip
                label={allRooms ? 'Ninguna' : 'Todas'}
                selected={false}
                onPress={() => setRoomIds(allRooms ? [] : rooms.map((r) => r.id))}
              />
            )}
          </View>
          {wholeHouse ? (
            <Text style={styles.hint}>
              {`Una sola tarea que cuenta en las ${rooms.length} habitaciones. Lleva lo de una habitación por ${rooms.length}: ~${typicalMinutes(title, intensity)} min × ${rooms.length} = ~${typicalMinutes(title, intensity) * rooms.length} min.`}
            </Text>
          ) : (
            multiRoom && (
              <Text style={styles.hint}>
                {roomIds.length > 1
                  ? `Se creará en ${roomIds.length} habitaciones: una tarea en cada una, con su propio seguimiento.`
                  : 'Puedes elegir varias: se crea una tarea en cada una.'}
              </Text>
            )
          )}
        </View>

        <View style={styles.block}>
          <FieldLabel>Frecuencia</FieldLabel>
          <View style={styles.chips}>
            <Chip label="Una vez" selected={oneOff} onPress={() => choose('oneOff')} />
            {PRESETS.map((d) => (
              <Chip
                key={d}
                label={frequencyLabel(d)}
                selected={!oneOff && !chained && !byDays && !custom && frequencyDays === d}
                onPress={() => {
                  choose('periodic');
                  setCustom(false);
                  setFrequencyDays(d);
                }}
              />
            ))}
            <Chip
              label="Otra…"
              selected={!oneOff && !chained && !byDays && custom}
              onPress={() => {
                choose('periodic');
                setCustom(true);
              }}
            />
            <Chip label="Días concretos" selected={byDays} onPress={() => choose('days')} />
            {chainOptions.length > 0 && (
              <Chip
                label="Después de otra tarea"
                selected={chained}
                onPress={() => choose('after')}
              />
            )}
          </View>
          {oneOff && (
            <View style={{ gap: spacing.sm }}>
              <View style={styles.chips}>
                <Chip label="Sin fecha" selected={date === null} onPress={() => setDate(null)} />
                <Chip
                  label={date ? `Para ${formatRelativeDay(date, today)}` : 'Elegir fecha…'}
                  selected={date !== null}
                  onPress={() => pickDate(date ?? addDays(today, 1), setDate, today)}
                />
              </View>
              <Text style={styles.hint}>
                {date
                  ? 'Aparecerá ese día y, si no se hace, quedará vencida. Al hacerla, desaparece.'
                  : 'Aparece en Hoy cada día hasta que alguien la haga; entonces desaparece.'}
              </Text>
            </View>
          )}
          {chained && (
            <View style={{ gap: spacing.sm }}>
              <Text style={styles.subLabel}>
                {previous
                  ? `Después de «${previous.title}» · ${previous.roomName}`
                  : '¿Después de qué tarea?'}
              </Text>
              {chainOptions.length > 8 && (
                <TextField
                  label="Buscar tarea"
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Lavadora"
                />
              )}
              <View style={styles.chips}>
                {previous && (
                  <Chip label={previous.title} selected onPress={() => setAfterTaskId(null)} />
                )}
                {matches.map((o) => (
                  <Chip
                    key={o.id}
                    label={`${o.title} · ${o.roomName}`}
                    selected={false}
                    onPress={() => setAfterTaskId(o.id)}
                  />
                ))}
              </View>
              <Text style={styles.subLabel}>¿Cuándo?</Text>
              <View style={styles.chips}>
                {AFTER_PRESETS.map((d) => (
                  <Chip
                    key={d}
                    label={afterDaysLabel(d)}
                    selected={!afterCustom && afterDays === d}
                    onPress={() => {
                      setAfterCustom(false);
                      setAfterDays(d);
                    }}
                  />
                ))}
                <Chip label="Otro…" selected={afterCustom} onPress={() => setAfterCustom(true)} />
              </View>
              {afterCustom && (
                <TextField
                  label="Días después"
                  value={afterText}
                  onChangeText={setAfterText}
                  keyboardType="number-pad"
                />
              )}
              <Text style={styles.hint}>
                {previous
                  ? `Cada vez que alguien haga «${previous.title}», esta tocará ${
                      Number.isInteger(wait) && wait >= 0
                        ? afterDaysLabel(wait).toLowerCase()
                        : 'unos días después'
                    }. Hasta entonces, espera.`
                  : 'Por ejemplo: «Recoger el tendedero» 2 días después de «Poner la lavadora».'}
              </Text>
            </View>
          )}
          {byDays && (
            <RecurrencePicker
              value={pattern}
              onChange={setPattern}
              dayText={dayText}
              onDayText={setDayText}
              today={today}
            />
          )}
          {!oneOff && !chained && !byDays && custom && (
            <TextField
              label="Cada cuántos días"
              value={customText}
              onChangeText={setCustomText}
              keyboardType="number-pad"
            />
          )}
          {initial.season !== undefined &&
            !oneOff &&
            (seasonOpen ? (
              <>
                <FieldLabel>Temporada</FieldLabel>
                <View style={styles.chips}>
                  {MONTH_SHORT.map((label, i) => (
                    <Chip
                      key={label}
                      label={label}
                      selected={season.includes(i + 1)}
                      onPress={() => toggleMonth(i + 1)}
                    />
                  ))}
                </View>
                <Text style={styles.hint}>
                  {parseSeason(season.join(','))
                    ? `Solo toca ${seasonLabel(parseSeason(season.join(',')))}; el resto del año no sale ni cuenta en el reparto.`
                    : 'Todo el año. Elige meses si solo toca en una temporada (p. ej. regar la terraza).'}
                </Text>
              </>
            ) : (
              <OpenRow label="Temporada" value="Todo el año" onPress={() => setSeasonOpen(true)} />
            ))}
        </View>

        <View style={styles.block}>
          <FieldLabel>Momento del día</FieldLabel>
          <View style={styles.chips}>
            <Chip label="Cuando sea" selected={dayPart === null} onPress={() => setDayPart(null)} />
            {DAY_PARTS.map((p) => (
              <Chip
                key={p.value}
                label={p.label}
                selected={dayPart === p.value}
                onPress={() => setDayPart(p.value)}
              />
            ))}
          </View>
          <Text style={styles.hint}>
            Para agrupar Hoy por mañana, tarde y noche (Hoy › Ordenar › Momento del día).
          </Text>
        </View>

        <View style={styles.block}>
          <FieldLabel>Esfuerzo</FieldLabel>
          <Text style={styles.subLabel}>Intensidad</Text>
          <View style={styles.chips}>
            {INTENSITIES.map((i) => (
              <Chip
                key={i.value}
                label={i.label}
                selected={intensity === i.value}
                onPress={() => setIntensity(i.value)}
              />
            ))}
          </View>
          <Text style={styles.hint}>
            {typicalMinutesFor(title) !== null
              ? `Cuánto cansa. Por su nombre, suele llevar ~${typicalMinutes(title, intensity)} min; se ajusta cuando lo cronometres.`
              : `Cuánto cansa. Sin otra pista, se estima ~${typicalMinutes(title, intensity)} min hasta que lo cronometres.`}
          </Text>
          {minutes !== undefined && (
            <>
              <Text style={styles.subLabel}>Duración estimada</Text>
              <View style={styles.minutesRow}>
                {[-5, -1].map((d) => (
                  <Chip key={d} label={String(d)} selected={false} onPress={() => stepMinutes(d)} />
                ))}
                <Text
                  style={styles.minutes}
                  accessibilityLabel={`Duración estimada: ${minutes} minutos`}
                  accessibilityLiveRegion="polite"
                >
                  {minutes} min
                </Text>
                {[1, 5].map((d) => (
                  <Chip key={d} label={`+${d}`} selected={false} onPress={() => stepMinutes(d)} />
                ))}
              </View>
              <Text style={styles.hint}>
                {wholeHouse
                  ? 'La de toda la casa, para todo el hogar. Vale hasta que la cronometres.'
                  : 'Para todo el hogar. Vale hasta la próxima vez que la cronometres.'}
              </Text>
            </>
          )}
        </View>

        {stepsOpen ? (
          <StepsEditor steps={steps} onChange={setSteps} text={stepText} onText={setStepText} />
        ) : (
          <View style={styles.block}>
            <FieldLabel>Pasos (opcional)</FieldLabel>
            <OpenRow label="+ Añadir pasos" onPress={() => setStepsOpen(true)} />
          </View>
        )}
        {extra}
      </ScrollView>
      <Footer>
        <Button
          label={submitLabel}
          disabled={!valid}
          onPress={() =>
            onSubmit({
              title,
              roomId: roomId || rooms[0].id,
              roomIds: wholeHouse && roomIds.length === 0 ? [rooms[0].id] : roomIds,
              frequencyDays: oneOff || chained || byDays ? 1 : days,
              intensity,
              ...(minutes !== undefined ? { minutes } : {}),
              ...(initial.season !== undefined
                ? { season: oneOff ? null : parseSeason(season.join(',')) }
                : {}),
              oneOff,
              date: oneOff ? date : null,
              afterTaskId: !oneOff && chained ? afterTaskId : null,
              afterDays: !oneOff && chained ? wait : 0,
              recurrence: byDays && patternValid ? formatRecurrence(pattern) : null,
              dayPart,
              wholeHouse,
              // Lo escrito en «Nuevo paso» cuenta aunque no se haya pulsado «+».
              steps:
                stepText.trim() && steps.length < MAX_STEPS
                  ? [...steps, { id: null, title: stepText }]
                  : steps,
            })
          }
        />
      </Footer>
    </View>
  );
}

/** Fila que se abre (Temporada, Pasos): el valor actual y «›» (0.101, MO3–MO4). */
function OpenRow({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}. Cambiar` : label}
      onPress={onPress}
      style={styles.openRow}
    >
      <Text style={[styles.openLabel, !value && { color: colors.primary }]}>{label}</Text>
      {value && <Text style={styles.openValue}>{value} ›</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  block: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { fontSize: 12, color: colors.textSecondary },
  minutesRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  minutes: {
    minWidth: 72,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  subLabel: { fontSize: 13, color: colors.ink, fontWeight: '600' },
  openRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  openLabel: { fontSize: 15, fontWeight: '700', color: colors.ink },
  openValue: { fontSize: 14, fontWeight: '700', color: colors.primary },
});
