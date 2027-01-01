import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { streakMessage, type WidgetData } from '@/db/widgetData';
import type { Costume } from '@/domain/festive';
import { STRIP_HEIGHT } from '@/domain/festiveDecor';
import { mascotPeekSvg, PEEK_RATIO } from '@/domain/mascot';
import { durationLabel } from '@/domain/weekPlan';
import { WIDGET_DISPLAY } from './fonts';
import { EDGE_STRIP_TOP, EdgeStrip, THIN_STRIP, WidgetSvg } from './svg';
import { W } from './theme';

/**
 * Widgets pequeños (0.50): «Racha», con Hogarín grande, y «Tiempo de hoy», una cifra grande.
 * Desde la 0.54 se adaptan al tamaño real del widget: letras que caben sin solaparse.
 * Usan los mismos datos que el widget de Hoy. Desde la 0.67 siguen el tema (widget/theme.ts).
 * Tocarlos abre la app.
 */
export const STREAK_WIDGET = 'Racha';
export const TIME_WIDGET = 'Tiempo';

const FLAME = '#FF7A45';
/** Alto de la barra de progreso y su margen (dp). */
const BAR = 6;
const BAR_SPACE = BAR + 4;

/** Tamaño del widget en dp (Android lo da al dibujar). Por defecto, el de 2×1 / 3×1 típico. */
export type WidgetSize = { width: number; height: number };
const DEFAULT_SIZE: WidgetSize = { width: 150, height: 100 };

/**
 * Alto real de una línea de `font` sp en un TextView de Android: Roboto ocupa ≈1,32 veces su
 * tamaño contando el relleno de la fuente (0.54.1: con 1,2–1,25 la última línea se salía).
 */
export const LINE_FACTOR = 1.35;
export const line = (font: number) => Math.ceil(font * LINE_FACTOR);
/** Margen de seguridad (dp): algunos lanzadores dan un alto algo mayor que el que dibujan. */
const SAFETY = 4;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(n)));
/** Tamaño de letra para que `text` quepa en `width` dp (ancho medio de carácter ≈ 0,58 em). */
const fitWidth = (text: string, width: number) => width / (Math.max(text.length, 1) * 0.58);

/** Por debajo de este alto (2×1 muy bajo), la guirnalda va fina (THIN_STRIP) en vez de 14 dp. */
export const STAT_STRIP_FULL_HEIGHT = 80;
/**
 * En «Racha» la guirnalda va fina por debajo de 110 dp (0.105.3): con todo centrado, Hogarín
 * asoma debajo de la frase y necesita esos 6 dp.
 */
export const STREAK_STRIP_FULL_HEIGHT = 110;

/** Alto de la guirnalda según el alto del widget: siempre sale, fina si el widget es bajo. */
export const statStripHeight = (height: number, full = STAT_STRIP_FULL_HEIGHT) =>
  height >= full ? STRIP_HEIGHT : THIN_STRIP;

/** Lo que ocupa la guirnalda arriba: su margen, ella y su separación (dp). */
export const statStripExtra = (height: number, full = STAT_STRIP_FULL_HEIGHT) =>
  EDGE_STRIP_TOP + statStripHeight(height, full) + 2;

/** El disfraz si toca guirnalda (0.105.1, WG1 B en Racha y Tiempo, como el lienzo 44.5). */
export function statCostume(data: WidgetData): Costume | null {
  return data.kind === 'ready' && data.costume ? data.costume : null;
}

/** Radio de las esquinas de «Racha» y «Tiempo de hoy» (dp). */
const STAT_RADIUS = 24;

/** Una llama sencilla (el widget no puede usar la fuente de iconos ni emojis de color fiables). */
const flameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2 C13 6 18 8.5 18 14 A6 6 0 0 1 6 14 C6 11 7.5 9.5 9 8 C9 10 10 11 11 11 C11 8 10.5 5 12 2 Z" fill="${FLAME}"/><path d="M12 12 C13.5 13.5 15 14.5 15 16.5 A3 3 0 0 1 9 16.5 C9 15 10.5 14 12 12 Z" fill="#FFD23F"/></svg>`;

/** Separación entre el texto y Hogarín en «Tiempo de hoy» (dp). */
const GAP_X = 6;
/**
 * Margen extra a la derecha de Hogarín en «Tiempo de hoy» (dp): con el de los lados, el brazo
 * queda a ≥ 16 dp del borde y la esquina redondeada del widget no lo corta.
 */
export const MASCOT_EDGE = 4;
/** Hogarín más pequeña que esto no se distingue: mejor no ponerla (dp de alto). */
const MIN_MASCOT = 12;

/**
 * Cómo se reparte «Racha» (0.105.3, lienzo 50.2, como Duolingo): todo centrado; arriba la llama
 * con la cifra en una línea, debajo la frase en otra y, en el hueco que queda, Hogarín asomando
 * por el borde de abajo, en el centro. `top` es lo que ocupa arriba la guirnalda (o el margen).
 */
export function streakLayout(
  size: WidgetSize,
  hasMascot: boolean,
  message: string,
  digits = 2,
  top = 8,
) {
  const padX = 12;
  const inner = size.width - padX * 2;
  // En 2×1 la cifra mide un cuarto del alto (de 20 a 30 sp): en el mínimo (80 dp) deja sitio
  // a Hogarín.
  let number = clamp(
    Math.min(size.height * 0.25, 30, inner / (1.15 + Math.max(digits, 1) * 0.62)),
    18,
    34,
  );
  const text = clamp(
    Math.min(size.height < STREAK_STRIP_FULL_HEIGHT ? 11 : 13, fitWidth(message, inner)),
    10,
    13,
  );
  // Muy bajo (algunos lanzadores dan ~40–60 dp a una fila): la cifra se encoge para que la frase
  // quepa entera debajo; Hogarín solo sale si sobra sitio.
  const room = Math.floor((size.height - top - line(text) - 2) / LINE_FACTOR);
  if (room < number) number = Math.max(12, room);
  const left = size.height - top - line(number) - line(text) - 2;
  const fit = hasMascot ? Math.max(0, Math.min(left, (inner * 0.75) / PEEK_RATIO, 140)) : 0;
  const mascotHeight = fit >= MIN_MASCOT ? Math.floor(fit) : 0;
  return {
    padX,
    number,
    text,
    inner,
    mascotWidth: Math.floor(mascotHeight * PEEK_RATIO),
    mascotHeight,
  };
}

export function StreakWidget({
  data,
  size = DEFAULT_SIZE,
}: {
  data: WidgetData;
  size?: WidgetSize;
}) {
  const streak = data.kind === 'ready' ? data.streak : 0;
  const narrow = size.width < 200;
  const message = streakMessage(data, narrow);
  const costume = statCostume(data);
  const stripH = statStripHeight(size.height, STREAK_STRIP_FULL_HEIGHT);
  const top = costume ? statStripExtra(size.height, STREAK_STRIP_FULL_HEIGHT) : 8;
  const l = streakLayout(size, data.mascot !== null, message, String(streak).length, top);
  const showMascot = !!data.mascot && l.mascotHeight > 0;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`Racha de ${streak} días. ${streakMessage(data)}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: STAT_RADIUS,
        backgroundGradient: { from: W.streakFrom, to: W.streakTo, orientation: 'TOP_BOTTOM' },
        paddingTop: costume ? EDGE_STRIP_TOP : top,
        paddingBottom: showMascot ? 0 : 8,
      }}
    >
      {costume && (
        <EdgeStrip
          costume={costume}
          width={size.width}
          radius={STAT_RADIUS}
          height={stripH}
          ink={W.streakSoft}
          background={W.streakFrom}
        />
      )}
      {costume && <FlexWidget style={{ height: 2 }} />}
      <FlexWidget
        style={{
          width: 'match_parent',
          flex: 1,
          alignItems: 'center',
          justifyContent: showMascot ? 'flex-start' : 'center',
          paddingHorizontal: l.padX,
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
          <WidgetSvg svg={flameSvg} style={{ width: l.number, height: l.number }} />
          <TextWidget
            text={String(streak)}
            style={{ fontSize: l.number, fontFamily: WIDGET_DISPLAY, color: W.streakInk }}
          />
        </FlexWidget>
        <TextWidget
          text={message}
          maxLines={1}
          truncate="END"
          style={{ fontSize: l.text, color: W.streakSoft, textAlign: 'center' }}
        />
        {/* Con Hogarín oculta en Ajustes, solo la racha y la frase. Pegada al borde de abajo. */}
        {showMascot && data.mascot && (
          <FlexWidget
            style={{
              width: 'match_parent',
              flex: 1,
              alignItems: 'center',
              justifyContent: 'flex-end',
            }}
          >
            <WidgetSvg
              svg={mascotPeekSvg(data.mascot, data.costume ?? null, {
                color: data.color,
                accessory: data.kind === 'ready' ? (data.accessory ?? null) : null,
              })}
              style={{ width: l.mascotWidth, height: l.mascotHeight }}
            />
          </FlexWidget>
        )}
      </FlexWidget>
    </FlexWidget>
  );
}

/** Título, cifra grande y una línea debajo, según cómo va el día. */
export function timeWidgetText(data: WidgetData): { title: string; big: string; sub: string } {
  if (data.kind === 'no-home') return { title: 'Hoy en casa', big: '—', sub: 'Abre Hogarín' };
  if (data.vacation) return { title: 'Hoy en casa', big: 'Vacaciones', sub: 'Nada que hacer' };
  if (data.pending.length > 0) {
    const n = data.pending.length;
    return {
      title: 'Te queda hoy',
      big: durationLabel(data.pendingMinutes),
      sub:
        `${n === 1 ? '1 tarea' : `${n} tareas`}` +
        (data.doneMinutes > 0 ? ` · llevas ${durationLabel(data.doneMinutes)}` : ''),
    };
  }
  return {
    title: 'Hecho hoy',
    big: durationLabel(data.doneMinutes),
    sub: data.done.length > 0 ? '¡Todo al día!' : 'Hoy no toca nada',
  };
}

/** Lo hecho hoy frente a lo de hoy (hecho + pendiente), de 0 a 1, para la barra (0.54). */
export function timeProgress(data: WidgetData): number {
  if (data.kind !== 'ready') return 0;
  const total = data.doneMinutes + data.pendingMinutes;
  return total > 0 ? data.doneMinutes / total : 0;
}

/** Letras del widget «Tiempo de hoy» para que las tres líneas quepan sin solaparse (0.54). */
export function timeLayout(size: WidgetSize, big: string, sub: string) {
  const padX = 12;
  const padY = size.height < 90 ? 4 : 6;
  const inner = size.width - padX * 2;
  const title = clamp(size.height * 0.14, 11, 16);
  const small = clamp(Math.min(title - 1, fitWidth(sub, inner)), 10, 15);
  // La barra de lo hecho solo si hay alto para ella sin achicar la cifra de más.
  const base = size.height - padY * 2 - line(title) - line(small) - SAFETY;
  // La barra solo si, con ella, la cifra aún puede ser grande (≥ 24 sp).
  const bar = size.height >= 90 && (base - BAR_SPACE) / LINE_FACTOR >= 24;
  const room = base - (bar ? BAR_SPACE : 0);
  const bigFont = clamp(Math.min(room / LINE_FACTOR, fitWidth(big, inner), 60), 18, 60);
  return { padX, padY, title, small, big: bigFont, icon: line(title), bar, inner };
}

/** «Tiempo de hoy» más alto que ancho (2×2): todo centrado y Hogarín debajo, como «Racha». */
export const timeIsTall = (size: WidgetSize) => size.height >= 150 && size.width < 300;

/**
 * Hogarín en «Tiempo de hoy» (0.105.3, lienzo 50.1 WG2 A): asomando abajo a la derecha, como en
 * «Racha» (hasta un 36 % del ancho), y la cifra a la izquierda. Más alto que ancho, debajo y en el
 * centro. Da el tamaño de Hogarín y el ancho que queda para el texto.
 */
export function timeMascot(size: WidgetSize, top: number, textHeight = 0) {
  const inner = size.width - 24;
  if (timeIsTall(size)) {
    const fit = Math.min(size.height - top - textHeight, (inner * 0.75) / PEEK_RATIO, 140);
    const h = fit >= MIN_MASCOT ? Math.floor(fit) : 0;
    return { height: h, width: Math.floor(h * PEEK_RATIO), textWidth: inner };
  }
  const fit = Math.min(size.height - top, ((inner - MASCOT_EDGE) * 0.36) / PEEK_RATIO, 140);
  const h = fit >= MIN_MASCOT ? Math.floor(fit) : 0;
  const w = Math.floor(h * PEEK_RATIO);
  return { height: h, width: w, textWidth: inner - (w ? w + GAP_X + MASCOT_EDGE : 0) };
}

export function TimeWidget({ data, size = DEFAULT_SIZE }: { data: WidgetData; size?: WidgetSize }) {
  const { title, big, sub: full } = timeWidgetText(data);
  // Estrecho (2×1): solo «4 tareas», sin «· llevas …», para que no se corte (0.54).
  const sub = size.width < 200 ? full.split(' · ')[0] : full;
  const costume = statCostume(data);
  const stripH = statStripHeight(size.height);
  const extra = costume ? statStripExtra(size.height) : 0;
  const tall = timeIsTall(size);
  // El texto, en un bloque de como mucho 110 dp si es alto (el resto, para Hogarín).
  const textSize = { width: size.width, height: Math.min(size.height - extra, tall ? 110 : 999) };
  const first = timeMascot(size, extra || 6);
  const l = timeLayout(
    {
      width: (data.mascot && !tall ? first.textWidth : size.width - 24) + 24,
      height: textSize.height,
    },
    big,
    sub,
  );
  const textHeight = line(l.title) + line(l.big) + line(l.small) + (l.bar ? BAR_SPACE : 0) + l.padY;
  const m = data.mascot ? timeMascot(size, extra || l.padY, tall ? textHeight : 0) : null;
  const showMascot = !!m && m.height > 0;
  const progress = timeProgress(data);
  const center = tall || !showMascot;
  // El árbol del widget no admite fragmentos: una lista con claves.
  const texts = [
    <TextWidget
      key="title"
      text={title}
      maxLines={1}
      style={{ fontSize: l.title, color: W.timeInk, textAlign: center ? 'center' : 'left' }}
    />,
    <TextWidget
      key="big"
      text={big}
      maxLines={1}
      style={{ fontSize: l.big, fontFamily: WIDGET_DISPLAY, color: W.timeInk }}
    />,
    l.bar ? (
      <FlexWidget
        key="bar"
        style={{
          width: l.inner,
          height: BAR,
          borderRadius: BAR / 2,
          backgroundColor: W.timeTrack,
          marginVertical: 2,
          flexDirection: 'row',
        }}
      >
        {progress > 0 && (
          <FlexWidget
            style={{
              width: Math.max(BAR, Math.round(l.inner * progress)),
              height: BAR,
              borderRadius: BAR / 2,
              backgroundColor: W.timeFill,
            }}
          />
        )}
      </FlexWidget>
    ) : null,
    <TextWidget
      key="sub"
      text={sub}
      maxLines={1}
      truncate="END"
      style={{ fontSize: l.small, color: W.timeSoft, textAlign: center ? 'center' : 'left' }}
    />,
  ];
  const peek =
    showMascot && data.mascot ? (
      <WidgetSvg
        svg={mascotPeekSvg(data.mascot, data.costume ?? null, {
          color: data.color,
          accessory: data.kind === 'ready' ? (data.accessory ?? null) : null,
        })}
        style={{ width: m.width, height: m.height }}
      />
    ) : null;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${title}: ${big}. ${sub}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: STAT_RADIUS,
        backgroundColor: W.timeBg,
        paddingTop: costume ? EDGE_STRIP_TOP : l.padY,
        paddingBottom: showMascot ? 0 : l.padY,
      }}
    >
      {costume && (
        <EdgeStrip
          costume={costume}
          width={size.width}
          radius={STAT_RADIUS}
          height={stripH}
          ink={W.timeSoft}
          background={W.timeBg}
        />
      )}
      {costume && <FlexWidget style={{ height: 2 }} />}
      {tall || !showMascot ? (
        <FlexWidget
          style={{
            width: 'match_parent',
            flex: 1,
            alignItems: 'center',
            justifyContent: showMascot ? 'flex-start' : 'center',
            paddingHorizontal: l.padX,
          }}
        >
          {texts}
          {peek && (
            <FlexWidget
              style={{
                width: 'match_parent',
                flex: 1,
                alignItems: 'center',
                justifyContent: 'flex-end',
              }}
            >
              {peek}
            </FlexWidget>
          )}
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            width: 'match_parent',
            flex: 1,
            flexDirection: 'row',
            flexGap: GAP_X,
            paddingLeft: l.padX,
            paddingRight: l.padX + MASCOT_EDGE,
          }}
        >
          <FlexWidget
            style={{
              flex: 1,
              height: 'match_parent',
              justifyContent: 'center',
              paddingBottom: l.padY,
            }}
          >
            {texts}
          </FlexWidget>
          <FlexWidget style={{ height: 'match_parent', justifyContent: 'flex-end' }}>
            {peek}
          </FlexWidget>
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
