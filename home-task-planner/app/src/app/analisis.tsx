import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { healthAlerts, type ServerHealth } from '@/domain/serverHealth';
import { EVENT_LABELS, FUNNELS, type UsageEventName } from '@/domain/usage';
import { changeLabel, percentChange } from '@/domain/statsPanel';
import {
  isOperator,
  serverHealth,
  usageErrors,
  usageFunnel,
  usageJourneys,
  usageSummary,
  type UsageErrorGroup,
  type UsageJourneys,
  type UsageSummary,
} from '@/sync/supabase';
import { ChimneyLoader } from '@/ui/ChimneyLoader';
import { Card, Chip, EmptyState, SectionTitle } from '@/ui/components';
import { type SegmentOption } from '@/ui/Segmented';
import { colors, fonts, heading, radius, spacing } from '@/ui/theme';

type Tab = 'summary' | 'journeys' | 'funnels' | 'logs' | 'server';
const TABS: SegmentOption<Tab>[] = [
  { value: 'summary', label: 'Resumen' },
  { value: 'journeys', label: 'Journeys' },
  { value: 'funnels', label: 'Funnels' },
  { value: 'logs', label: 'Logs' },
  { value: 'server', label: 'Servidor' },
];
const RANGES = [7, 30, 90] as const;

type Data = {
  summary?: UsageSummary;
  journeys?: UsageJourneys;
  funnel?: { step: string; n: number }[];
  errors?: UsageErrorGroup[];
  health?: ServerHealth;
};

/**
 * Análisis de uso (0.70, aprobado en el lienzo, sección 9): solo para operadores (el servidor lo
 * comprueba en cada consulta). Todo agregado de las instalaciones que han dado permiso.
 */
export default function Analisis() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('summary');
  const [days, setDays] = useState<number>(7);
  const [funnel, setFunnel] = useState(FUNNELS[0].key);
  const [result, setResult] = useState<{ key: string; data: Data; error: string | null }>({
    key: '',
    data: {},
    error: null,
  });
  const [open, setOpen] = useState<number | null>(null);
  const key = `${tab}-${days}-${funnel}`;
  const loading = !!allowed && result.key !== key;
  const data = result.key === key ? result.data : {};
  const error = result.key === key ? result.error : null;

  useEffect(() => {
    isOperator()
      .then(setAllowed)
      .catch(() => setAllowed(false));
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    const fetchData = async (): Promise<Data> => {
      if (tab === 'summary') return { summary: await usageSummary(days) };
      if (tab === 'journeys') return { journeys: await usageJourneys(days) };
      if (tab === 'funnels') {
        const f = FUNNELS.find((x) => x.key === funnel)!;
        return { funnel: await usageFunnel(f.steps, days) };
      }
      if (tab === 'server') return { health: await serverHealth(days) };
      return { errors: await usageErrors(days) };
    };
    fetchData()
      .then((d) => alive && setResult({ key, data: d, error: null }))
      .catch(
        (e: unknown) =>
          alive && setResult({ key, data: {}, error: e instanceof Error ? e.message : String(e) }),
      );
    return () => {
      alive = false;
    };
  }, [allowed, key, tab, days, funnel]);

  if (allowed === null) {
    return (
      <View style={styles.center}>
        <ChimneyLoader label="Cargando el análisis" />
      </View>
    );
  }
  if (!allowed) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <EmptyState
          title="Solo para operadores"
          body="Este panel es para quien mantiene Hogarín. Tu id de cuenta está en Ajustes › Sincronización."
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {/* Cinco vistas (0.105): en chips que bajan de línea, que en un móvil estrecho no caben en fila. */}
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Vista">
        {TABS.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            selected={tab === t.value}
            onPress={() => setTab(t.value)}
          />
        ))}
      </View>
      <View style={styles.chips}>
        {RANGES.map((d) => (
          <Chip key={d} label={`${d} días`} selected={days === d} onPress={() => setDays(d)} />
        ))}
      </View>
      {loading && <ChimneyLoader label="Cargando el análisis" />}
      {error && (
        <Card>
          <Text style={styles.warn}>No se pudo cargar: {error}</Text>
        </Card>
      )}

      {!loading && tab === 'summary' && data.summary && <Summary s={data.summary} />}

      {!loading && tab === 'server' && data.health && <Health h={data.health} />}

      {!loading && tab === 'journeys' && data.journeys && (
        <>
          <SectionTitle>Recorridos más frecuentes</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {data.journeys.paths.length === 0 && <Text style={styles.help}>Aún no hay datos.</Text>}
            {data.journeys.paths.map((p) => (
              <Bar
                key={p.path}
                label={p.path}
                value={`${pct(p.n, data.journeys!.sessions)} · ${p.n}`}
                share={p.n / Math.max(1, data.journeys!.paths[0].n)}
              />
            ))}
          </Card>
          <SectionTitle>Pantallas más vistas</SectionTitle>
          <Card style={{ gap: spacing.sm }}>
            {data.journeys.screens.map((sc) => (
              <Bar
                key={sc.screen}
                label={sc.screen}
                value={`${sc.n}`}
                share={sc.n / Math.max(1, data.journeys!.screens[0].n)}
              />
            ))}
          </Card>
        </>
      )}

      {tab === 'funnels' && (
        <>
          <View style={styles.chips}>
            {FUNNELS.map((f) => (
              <Chip
                key={f.key}
                label={f.label}
                selected={funnel === f.key}
                onPress={() => setFunnel(f.key)}
              />
            ))}
          </View>
          {!loading && data.funnel && (
            <Card style={{ gap: spacing.sm }}>
              {data.funnel.map((st, i) => {
                const first = data.funnel![0].n;
                const prev = i > 0 ? data.funnel![i - 1].n : null;
                return (
                  <Bar
                    key={st.step}
                    label={EVENT_LABELS[st.step as UsageEventName] ?? st.step}
                    value={`${st.n} · ${pct(st.n, first)}${prev !== null && prev > st.n ? ` (−${prev - st.n})` : ''}`}
                    share={first > 0 ? st.n / first : 0}
                  />
                );
              })}
              <Text style={styles.help}>
                Instalaciones que hacen cada paso después del anterior, dentro del periodo.
              </Text>
            </Card>
          )}
        </>
      )}

      {!loading && tab === 'logs' && data.errors && (
        <>
          <SectionTitle>Errores agrupados</SectionTitle>
          {data.errors.length === 0 && (
            <Card>
              <Text style={styles.help}>Sin errores en este periodo. 🎉</Text>
            </Card>
          )}
          {data.errors.map((g, i) => (
            <Pressable
              key={`${g.message}-${g.version}-${g.screen}`}
              accessibilityRole="button"
              accessibilityState={{ expanded: open === i }}
              onPress={() => setOpen(open === i ? null : i)}
              style={styles.errorRow}
            >
              <Text style={styles.label} numberOfLines={open === i ? undefined : 2}>
                {g.message}
              </Text>
              <Text style={styles.help}>
                {g.version} · {g.screen} · {g.n} {g.n === 1 ? 'vez' : 'veces'} · {g.installs}{' '}
                {g.installs === 1 ? 'instalación' : 'instalaciones'}
              </Text>
              {open === i && g.sample && <Text style={styles.trace}>{g.sample}</Text>}
            </Pressable>
          ))}
          <Pressable accessibilityRole="link" onPress={() => router.push('/diagnostico')}>
            <Text style={styles.link}>Registro completo de este móvil</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

function Summary({ s }: { s: UsageSummary }) {
  const tiles: [string, string, string | null][] = [
    [`${s.active}`, 'instalaciones activas', changeLabel(percentChange(s.active, s.active_prev))],
    [`${s.sessions}`, 'sesiones', null],
    [
      `${s.tasks_done}`,
      'tareas marcadas',
      changeLabel(percentChange(s.tasks_done, s.tasks_done_prev)),
    ],
    [`${s.events}`, 'eventos', null],
  ];
  const retention: [string, number | null | undefined][] = [
    ['D1', s.retention.d1],
    ['D7', s.retention.d7],
    ['D30', s.retention.d30],
  ];
  return (
    <>
      <View style={styles.tiles}>
        {tiles.map(([v, l, c]) => (
          <View key={l} style={styles.tile}>
            <Text style={styles.tileValue}>{v}</Text>
            <Text style={styles.help}>{l}</Text>
            {c && <Text style={styles.change}>{c}</Text>}
          </View>
        ))}
      </View>
      <SectionTitle>Retención (vuelven N días después)</SectionTitle>
      <Card style={{ gap: spacing.sm }}>
        {retention.map(([l, v]) => (
          <Bar key={l} label={l} value={v == null ? '—' : `${v} %`} share={(v ?? 0) / 100} />
        ))}
      </Card>
      <SectionTitle>Versiones en uso</SectionTitle>
      <Card style={{ gap: spacing.sm }}>
        {s.versions.map((v) => (
          <Bar
            key={v.v}
            label={v.v}
            value={pct(v.n, s.installs)}
            share={v.n / Math.max(1, s.installs)}
          />
        ))}
      </Card>
      <SectionTitle>Ajustes de la gente</SectionTitle>
      <Card style={{ gap: spacing.sm }}>
        <Bar
          label="Tema oscuro"
          value={pct(s.dark, s.installs)}
          share={s.dark / Math.max(1, s.installs)}
        />
        <Bar
          label="Letra grande"
          value={pct(s.big_font, s.installs)}
          share={s.big_font / Math.max(1, s.installs)}
        />
        <Bar
          label="Hogar compartido"
          value={pct(s.shared, s.installs)}
          share={s.shared / Math.max(1, s.installs)}
        />
      </Card>
    </>
  );
}

/** Salud del servidor (0.105, MO2): hogares, avisos, sugerencias y errores, solo cifras. */
function Health({ h }: { h: ServerHealth }) {
  const tiles: [string, string, string | null][] = [
    [`${h.households_active}`, `hogares activos de ${h.households}`, null],
    [`${h.households_new}`, 'hogares nuevos', null],
    [`${h.people_seen}`, 'personas conectadas', null],
    [`${h.pushes}`, 'avisos enviados', null],
    [`${h.errors}`, 'errores de la app', changeLabel(percentChange(h.errors, h.errors_prev))],
    [`${h.sync_errors}`, 'errores al sincronizar', null],
  ];
  return (
    <>
      <Card style={{ gap: spacing.sm }}>
        {healthAlerts(h).map((a) => (
          <Text key={a.text} style={a.level === 'warn' ? styles.warn : styles.label}>
            {a.level === 'warn' ? '⚠ ' : '✓ '}
            {a.text}
          </Text>
        ))}
      </Card>
      <View style={styles.tiles}>
        {tiles.map(([v, l, c]) => (
          <View key={l} style={styles.tile}>
            <Text style={styles.tileValue}>{v}</Text>
            <Text style={styles.help}>{l}</Text>
            {c && <Text style={styles.change}>{c}</Text>}
          </View>
        ))}
      </View>
      <SectionTitle>Detalle</SectionTitle>
      <Card style={{ gap: spacing.sm }}>
        <Bar
          label="Instalaciones con errores"
          value={`${h.error_installs} · ${pct(h.error_installs, h.installs)}`}
          share={h.error_installs / Math.max(1, h.installs)}
        />
        <Bar
          label="Instalaciones con errores al sincronizar"
          value={`${h.sync_error_installs} · ${pct(h.sync_error_installs, h.installs)}`}
          share={h.sync_error_installs / Math.max(1, h.installs)}
        />
        <Bar
          label="Sugerencias sin salir por correo"
          value={`${h.feedback_unsent} de ${h.feedback}`}
          share={h.feedback_unsent / Math.max(1, h.feedback)}
        />
        <Bar label="Espacio de la base" value={`${h.db_mb} MB`} share={h.db_mb / 500} />
      </Card>
      <Text style={styles.help}>
        {h.push_devices} móviles con avisos. Solo cifras: nada de lo que hay dentro de los hogares.
        Los errores son de las instalaciones que han dado permiso al análisis de uso. La vigilancia
        diaria avisa por correo con los mismos umbrales.
      </Text>
    </>
  );
}

function Bar({ label, value, share }: { label: string; value: string; share: number }) {
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.barHead}>
        <Text style={[styles.label, { flex: 1 }]} numberOfLines={2}>
          {label}
        </Text>
        <Text style={styles.value}>{value}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, share)) * 100}%` }]} />
      </View>
    </View>
  );
}

const pct = (n: number, total: number) => `${total > 0 ? Math.round((n / total) * 100) : 0} %`;

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 2,
  },
  tileValue: { fontSize: heading(24), fontFamily: fonts.heading, color: colors.ink },
  change: { fontSize: 12, fontWeight: '700', color: colors.primary },
  help: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
  label: { fontSize: 13, fontWeight: '600', color: colors.ink },
  value: { fontSize: 13, fontWeight: '700', color: colors.ink },
  warn: { fontSize: 14, color: colors.warningText },
  barHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
  errorRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 4,
    borderLeftWidth: 4,
    borderLeftColor: colors.warningText,
  },
  trace: { fontFamily: 'monospace', fontSize: 11, color: colors.textSecondary },
  link: { fontSize: 14, fontWeight: '700', color: colors.primary, paddingVertical: spacing.sm },
});
