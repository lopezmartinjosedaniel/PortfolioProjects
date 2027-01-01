import type { Accessory } from '@/domain/accessories';
import { FlexWidget, ListWidget, TextWidget } from 'react-native-android-widget';

import type { WidgetData, WidgetItem } from '@/db/widgetData';
import type { Costume } from '@/domain/festive';
import { STRIP_HEIGHT } from '@/domain/festiveDecor';
import { durationLabel } from '@/domain/weekPlan';
import { mascotSvg, outlineFor, type Expression, type MascotColor } from '@/domain/mascot';

import { calendarIcon, cartIcon, stopwatchIcon } from './icons';
import { line, type WidgetSize } from './StatWidgets';
import { WIDGET_HEADING } from './fonts';
import { EDGE_STRIP_TOP, EdgeStrip, THIN_STRIP, WidgetSvg } from './svg';
import { W } from './theme';

/** Color de cada estado en la paleta del widget. */
const STATUS_KEY = { overdue: 'overdue', pending: 'pending', done: 'done' } as const;

export const WIDGET_NAME = 'Hoy';
export const ACTION_DONE = 'DONE';
/** Lo usaban versiones anteriores para deshacer desde el widget; se sigue atendiendo. */
export const ACTION_UNDO = 'UNDO';

/** Enlace que abre la app para hacer algo con una tarea (ver `app/widget.tsx`). */
export function widgetLink(
  action: 'timer' | 'postpone' | 'bring' | 'cost' | 'chain',
  taskId: string,
) {
  return `hogarin://widget?action=${action}&task=${encodeURIComponent(taskId)}`;
}

/** «Tengo 15 minutos» desde el widget (0.63). */
export const BUDGET_LINK = 'hogarin://tanda?min=15';
const BUDGET_W = 48;

function lateText(days: number, calm = false): string {
  if (days <= 0) return 'hoy';
  // Modo calma (0.99, QE2).
  if (calm) return days === 1 ? 'toca desde ayer' : `toca desde hace ${days} días`;
  if (days === 1) return 'vencida ayer';
  return `vencida hace ${days} días`;
}

/**
 * Punto de estado con forma además de color (0.67, WCAG 1.4.1): «!» vencida, «✓» hecha y punto
 * liso pendiente.
 */
function StatusDot({ status, size }: { status: keyof typeof STATUS_KEY; size: number }) {
  const mark = status === 'overdue' ? '!' : status === 'done' ? '✓' : '';
  return (
    <FlexWidget
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: W[STATUS_KEY[status]],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {mark ? (
        <TextWidget
          text={mark}
          style={{ fontSize: Math.round(size * 0.7), fontWeight: '900', color: W.onStatus }}
        />
      ) : null}
    </FlexWidget>
  );
}

function ActionButton({ svg, uri, label }: { svg: string; uri: string; label: string }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      accessibilityLabel={label}
      style={{
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: W.button,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <WidgetSvg svg={svg} style={{ width: 20, height: 20 }} />
    </FlexWidget>
  );
}

/**
 * Marcar como hecha: una compra se marca en la app, que pide antes lo que costó; una encadenada
 * que espera, también, para preguntar si falta la anterior (0.82).
 */
function doneClick(item: WidgetItem) {
  if (item.waiting)
    return {
      clickAction: 'OPEN_URI',
      clickActionData: { uri: widgetLink('chain', item.id) },
    } as const;
  return item.purchase
    ? ({ clickAction: 'OPEN_URI', clickActionData: { uri: widgetLink('cost', item.id) } } as const)
    : ({ clickAction: ACTION_DONE, clickActionData: { taskId: item.id } } as const);
}

const subtitle = (item: WidgetItem) =>
  `${item.roomName} · ${lateText(item.overdueDays, item.calm)}`;

function Row({ item }: { item: WidgetItem }) {
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 5,
        flexGap: 8,
      }}
    >
      <FlexWidget
        {...doneClick(item)}
        accessibilityLabel={`Marcar «${item.title}» como hecha`}
        style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
      >
        <StatusDot status={item.status} size={16} />
      </FlexWidget>
      <FlexWidget clickAction="OPEN_APP" style={{ flex: 1, flexDirection: 'column' }}>
        <TextWidget
          text={item.title}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 15, fontWeight: '600', color: W.ink }}
        />
        <TextWidget
          text={subtitle(item)}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: 12,
            color: item.status === 'overdue' ? W.danger : W.soft,
          }}
        />
      </FlexWidget>
      {item.shopping && (
        <ActionButton
          svg={cartIcon(W.ink)}
          uri={widgetLink('bring', item.id)}
          label="Abrir la lista de la compra"
        />
      )}
      <ActionButton
        svg={stopwatchIcon(W.ink)}
        uri={widgetLink('timer', item.id)}
        label={`Cronometrar ${item.title}`}
      />
      <ActionButton
        svg={calendarIcon(W.ink)}
        uri={widgetLink('postpone', item.id)}
        label={`Aplazar ${item.title}`}
      />
    </FlexWidget>
  );
}

/** Hogarín (0.38): decorativa, el texto de al lado dice lo importante. */
function MascotWidget({
  expression,
  size,
  costume = null,
  color = 'verde',
  accessory = null,
}: {
  expression: Expression;
  size: number;
  costume?: Costume | null;
  color?: MascotColor;
  accessory?: Accessory | null;
}) {
  return (
    <WidgetSvg
      svg={mascotSvg(expression, false, false, costume, {
        color,
        outline: outlineFor(size),
        accessory,
      })}
      style={{ width: size, height: size }}
    />
  );
}

/** Botón «Hecha» en píldora (0.56). */
function DoneButton({
  item,
  font,
  height = 36,
}: {
  item: WidgetItem;
  font: number;
  height?: number;
}) {
  return (
    <FlexWidget
      {...doneClick(item)}
      accessibilityLabel={`Marcar «${item.title}» como hecha`}
      style={{
        backgroundColor: W.green,
        borderRadius: height / 2,
        paddingHorizontal: 14,
        height,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text="Hecha"
        style={{ fontSize: font, fontFamily: WIDGET_HEADING, color: W.onGreen }}
      />
    </FlexWidget>
  );
}

/** Tamaño de cada parte del widget, para elegir qué cabe (0.56). */
const PAD = 10;
/** Hogarín junto a «Hoy» (0.105.3, lienzo 50.2 WG4 B: de 28 a 40 dp, como el lienzo 44.5). */
const HEADER_MASCOT = 40;
const HEADER = Math.max(HEADER_MASCOT, line(16) + 4 + 6);
const FEATURED = 8 * 2 + line(15) + line(12);
const EXTRA = line(14) + 2;
/** Separación entre las filas de una línea (dp). */
const EXTRA_GAP = 6;
/** Radio de las esquinas del widget (dp). */
const RADIUS = 22;
const GAP = 8;
const DEFAULT_SIZE: WidgetSize = { width: 260, height: 180 };

/**
 * Qué enseña según el alto (0.56): en 4×1 solo la siguiente tarea con «Hecha»; con más sitio,
 * la cabecera con la barra del día y la siguiente destacada; si cabe, una línea más con
 * «+N más», y desde ~4×3, la lista con todas sus acciones.
 */
/** Saludo de la fiesta, debajo de la guirnalda (0.105.3, lienzo 50.3 WG7 A). */
const GREETING = line(11);
/**
 * Alto que añade la franja de fiesta (0.105.3): su margen de arriba, la guirnalda de borde a borde,
 * el saludo en su línea y la separación, menos el margen de arriba que ya no hace falta.
 */
export const STRIP_EXTRA = EDGE_STRIP_TOP + STRIP_HEIGHT + GREETING + GAP - PAD;
/** Por debajo de este alto (4×1), la guirnalda va fina y sin saludo. */
const STRIP_MIN_HEIGHT = PAD * 2 + 22 + GAP + 52 + 4 + STRIP_EXTRA;

export function todayLayout(size: WidgetSize): {
  mode: 'compact' | 'summary' | 'list';
  extraLine: boolean;
  /** Filas de una línea bajo la destacada (0.105.3, lienzo 50.2 WG5 A: llenan el hueco). */
  extraLines: number;
} {
  const h = size.height;
  const withHeader = PAD * 2 + HEADER + GAP + FEATURED;
  if (h < withHeader + 4) return { mode: 'compact', extraLine: false, extraLines: 0 };
  const listRoom = h - withHeader - GAP;
  // La lista necesita sitio para dos filas (46 dp cada una); si no, filas de una línea, tantas
  // como quepan, y la última con «+N más».
  if (listRoom >= 46 * 2) return { mode: 'list', extraLine: false, extraLines: 0 };
  const extraLines = Math.max(0, Math.floor((listRoom - 4 + EXTRA_GAP) / (EXTRA + EXTRA_GAP)));
  return { mode: 'summary', extraLine: extraLines > 0, extraLines };
}

/** Margen arriba y abajo en 4×1: de 2 a 10 dp, lo que deje libre el botón de 36. */
export const compactPad = (height: number) =>
  Math.max(2, Math.min(PAD, Math.floor((height - 36) / 2)));

/** «3 de 8 · quedan 45 min». */
export function todayHeader(data: WidgetData): { text: string; progress: number } {
  if (data.kind !== 'ready') return { text: '', progress: 0 };
  const total = data.pending.length + data.done.length;
  const left = data.pendingMinutes > 0 ? ` · quedan ${durationLabel(data.pendingMinutes)}` : '';
  return {
    text: `${data.done.length} de ${total}${left}`,
    progress: total > 0 ? data.done.length / total : 0,
  };
}

function Message({
  title,
  body,
  mascot,
  costume = null,
  color,
  accessory = null,
  compact,
  mascotSize = compact ? 44 : 52,
}: {
  mascotSize?: number;
  title: string;
  body: string;
  mascot: Expression | null;
  costume?: Costume | null;
  color?: MascotColor;
  accessory?: Accessory | null;
  compact: boolean;
}) {
  const texts = (
    <FlexWidget style={{ flexDirection: 'column', flex: compact ? 1 : 0, flexGap: 2 }}>
      <TextWidget
        text={title}
        maxLines={1}
        truncate="END"
        style={{
          fontSize: compact ? 17 : 16,
          fontFamily: WIDGET_HEADING,
          color: W.title,
          textAlign: compact ? 'left' : 'center',
        }}
      />
      <TextWidget
        text={body}
        maxLines={compact ? 1 : 2}
        truncate="END"
        style={{ fontSize: 13, color: W.soft, textAlign: compact ? 'left' : 'center' }}
      />
    </FlexWidget>
  );
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: compact ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: compact ? 12 : 2,
      }}
    >
      {mascot && (
        <MascotWidget
          expression={mascot}
          size={mascotSize}
          costume={costume}
          color={color}
          accessory={accessory}
        />
      )}
      {texts}
    </FlexWidget>
  );
}

function messageFor(data: WidgetData): { title: string; body: string } {
  if (data.kind === 'no-home') return { title: 'Sin hogar', body: 'Abre Hogarín para prepararlo.' };
  if (data.vacation) return { title: 'De vacaciones', body: 'Las tareas esperan a que volváis.' };
  const n = data.done.length;
  if (n === 0) return { title: 'Todo al día', body: 'Nada pendiente para hoy.' };
  const time = data.doneMinutes > 0 ? ` · ${durationLabel(data.doneMinutes)}` : '';
  return {
    title: '¡Todo al día!',
    body: `Hoy ${n === 1 ? 'se ha hecho 1 tarea' : `se han hecho ${n} tareas`}${time}.`,
  };
}

/** La siguiente tarea, destacada, con «Hecha» a mano (0.56). */
function Featured({ item, flat }: { item: WidgetItem; flat: boolean }) {
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 10,
        backgroundColor: flat ? W.bg : W.card,
        borderRadius: 16,
        padding: flat ? 0 : 8,
        paddingLeft: flat ? 0 : 12,
      }}
    >
      <StatusDot status={item.status} size={14} />
      <FlexWidget clickAction="OPEN_APP" style={{ flex: 1, flexDirection: 'column' }}>
        <TextWidget
          text={item.title}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 15, fontWeight: '600', color: W.ink }}
        />
        <TextWidget
          text={subtitle(item)}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 12, color: item.status === 'overdue' ? W.danger : W.soft }}
        />
      </FlexWidget>
      <DoneButton item={item} font={14} />
    </FlexWidget>
  );
}

/**
 * Widget de la pantalla de inicio (espec. HU5.1): solo lo vencido y lo pendiente de hoy. Desde la
 * 0.56 se adapta al tamaño (ver {@link todayLayout}): la siguiente tarea va destacada con
 * «Hecha»; la cabecera lleva el progreso del día; en grande, la lista con las mismas acciones
 * que una fila de Hoy (hecha, temporizador, Bring! y aplazar). Lleva a Hogarín con la cara del
 * día (0.38), salvo que esté oculta en Ajustes.
 */
export function TodayWidget({
  data,
  size = DEFAULT_SIZE,
}: {
  data: WidgetData;
  size?: WidgetSize;
}) {
  // Franja de fiesta (0.105, WG1 B y D; 0.105.3, lienzo 50.3): la guirnalda de borde a borde y,
  // si sobra sitio, el saludo en su línea debajo; si no (0.105.2), una guirnalda fina sin saludo,
  // para que los dibujos salgan con cualquier tamaño.
  const costume = data.kind === 'ready' ? (data.costume ?? null) : null;
  const greeting = data.kind === 'ready' ? (data.greeting ?? null) : null;
  const festive = !!costume && size.height >= STRIP_MIN_HEIGHT;
  const thin = !!costume && !festive;
  const festiveExtra = STRIP_EXTRA - (greeting ? 0 : GREETING);
  const layout = todayLayout(
    festive
      ? { ...size, height: size.height - festiveExtra }
      : thin
        ? { ...size, height: size.height - (EDGE_STRIP_TOP + THIN_STRIP + GAP - PAD) }
        : size,
  );
  const compact = layout.mode === 'compact';
  // En 4×1, la guirnalda fina va pegada: solo 2 dp de separación.
  const gap = thin && compact ? 2 : GAP;
  const usable = size.height - (thin ? EDGE_STRIP_TOP + THIN_STRIP + gap : 0);
  const pending = data.kind === 'ready' ? data.pending : [];
  const message = pending.length === 0;
  const header = todayHeader(data);
  const [first, ...others] = pending;
  const inner = Math.max(0, size.width - PAD * 2);
  // En 4×1 muy bajo, menos margen para que «Hecha» quepa entero.
  const padY = compact ? compactPad(usable) : PAD;
  const button = compact ? Math.min(36, usable - padY * (thin ? 1 : 2)) : 36;

  const body = message ? (
    <Message
      mascot={data.mascot}
      costume={data.costume}
      color={data.color}
      accessory={data.kind === 'ready' ? data.accessory : null}
      compact={compact}
      mascotSize={compact ? Math.max(20, Math.min(44, usable - padY * (thin ? 1 : 2))) : 52}
      {...messageFor(data)}
    />
  ) : compact ? (
    <FlexWidget
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 10,
      }}
    >
      {data.mascot && (
        <MascotWidget
          expression={data.mascot}
          size={Math.max(20, Math.min(44, usable - padY * (thin ? 1 : 2)))}
          costume={data.costume}
          color={data.color}
          accessory={data.kind === 'ready' ? data.accessory : null}
        />
      )}
      <FlexWidget clickAction="OPEN_APP" style={{ flex: 1, flexDirection: 'column' }}>
        <TextWidget
          text={first.title}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 15, fontWeight: '600', color: W.ink }}
        />
        <TextWidget
          text={`Siguiente · ${pending.length} ${pending.length === 1 ? 'pendiente' : 'pendientes'}`}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 12, color: first.status === 'overdue' ? W.danger : W.soft }}
        />
      </FlexWidget>
      <DoneButton item={first} font={14} height={button} />
    </FlexWidget>
  ) : (
    <FlexWidget
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'column',
        flexGap: GAP,
      }}
    >
      <Featured item={first} flat={false} />
      {layout.mode === 'list' && others.length > 0 ? (
        <ListWidget style={{ width: 'match_parent', height: 'match_parent' }}>
          {others.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ListWidget>
      ) : layout.extraLines > 0 && others.length > 0 ? (
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'column', flexGap: EXTRA_GAP }}>
          {others.slice(0, layout.extraLines).map((o, i, shown) => (
            <FlexWidget
              key={o.id}
              clickAction="OPEN_APP"
              style={{
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                flexGap: 10,
                paddingLeft: 12,
                paddingRight: 4,
              }}
            >
              <StatusDot status={o.status} size={14} />
              <FlexWidget style={{ flex: 1 }}>
                <TextWidget
                  text={o.title}
                  maxLines={1}
                  truncate="END"
                  style={{ fontSize: 14, fontWeight: '600', color: W.ink }}
                />
              </FlexWidget>
              {i === shown.length - 1 && others.length > shown.length && (
                <TextWidget
                  text={`+${others.length - shown.length} más`}
                  style={{ fontSize: 13, color: W.soft }}
                />
              )}
            </FlexWidget>
          ))}
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );

  return (
    <FlexWidget
      accessibilityLabel="Hogarín, tareas de hoy"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'column',
        backgroundColor: W.bg,
        borderRadius: RADIUS,
        paddingTop: costume ? EDGE_STRIP_TOP : padY,
        paddingBottom: padY,
      }}
    >
      {costume && (
        <EdgeStrip
          costume={costume}
          width={size.width}
          radius={RADIUS}
          height={festive ? STRIP_HEIGHT : THIN_STRIP}
          ink={W.soft}
          background={W.bg}
          label={greeting ?? 'Hogarín está de fiesta'}
        />
      )}
      {festive && greeting && (
        <TextWidget
          text={greeting}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 11, fontWeight: '600', color: W.soft, paddingHorizontal: 14 }}
        />
      )}
      {costume && <FlexWidget style={{ height: gap }} />}
      <FlexWidget
        style={{
          width: 'match_parent',
          flex: 1,
          flexDirection: 'column',
          justifyContent: compact ? 'center' : 'flex-start',
          paddingHorizontal: 14,
          flexGap: GAP,
        }}
      >
        {!compact && (
          <FlexWidget
            clickAction="OPEN_APP"
            style={{
              width: 'match_parent',
              flexDirection: 'row',
              alignItems: 'center',
              flexGap: 8,
            }}
          >
            {/* Con mensaje, Hogarín sale grande en el centro; si no, junto a «Hoy». */}
            {data.mascot && !message && (
              <MascotWidget
                expression={data.mascot}
                size={HEADER_MASCOT}
                costume={data.costume}
                color={data.color}
                accessory={data.kind === 'ready' ? data.accessory : null}
              />
            )}
            <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 4 }}>
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
                <TextWidget
                  text="Hoy"
                  style={{ fontSize: 17, fontFamily: WIDGET_HEADING, color: W.title }}
                />
                {header.text !== '' && (
                  <TextWidget
                    text={header.text}
                    maxLines={1}
                    truncate="END"
                    style={{ fontSize: 13, color: W.soft }}
                  />
                )}
              </FlexWidget>
              {data.kind === 'ready' && (
                <FlexWidget
                  style={{
                    width: 'match_parent',
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: W.track,
                  }}
                >
                  <FlexWidget
                    style={{
                      width: Math.max(
                        6,
                        Math.round(
                          (inner -
                            (data.mascot && !message ? HEADER_MASCOT + 8 : 0) -
                            (message ? 0 : BUDGET_W + 8)) *
                            header.progress,
                        ),
                      ),
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: W.green,
                    }}
                  />
                </FlexWidget>
              )}
            </FlexWidget>
            {/* «Tengo 15 minutos» (0.63): abre la tanda con lo más urgente que cabe. */}
            {!message && (
              <FlexWidget
                clickAction="OPEN_URI"
                clickActionData={{ uri: BUDGET_LINK }}
                accessibilityLabel="Tengo 15 minutos: hacer una tanda"
                style={{
                  width: BUDGET_W,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: W.button,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TextWidget text="15′" style={{ fontSize: 14, fontWeight: '700', color: W.ink }} />
              </FlexWidget>
            )}
          </FlexWidget>
        )}
        {body}
      </FlexWidget>
    </FlexWidget>
  );
}
