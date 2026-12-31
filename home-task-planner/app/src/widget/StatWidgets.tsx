import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { streakMessage, type WidgetData } from '@/db/widgetData';
import type { Costume } from '@/domain/festive';
import { STRIP_HEIGHT, widgetStripSvg } from '@/domain/festiveDecor';
import { mascotPeekSvg, mascotSvg, PEEK_RATIO } from '@/domain/mascot';
import { durationLabel } from '@/domain/weekPlan';
import { WIDGET_DISPLAY } from './fonts';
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

/** Lo que ocupa la guirnalda de fiesta arriba: ella y su separación (dp). */
export const STAT_STRIP_EXTRA = STRIP_HEIGHT + 2;
/** Por debajo de este alto (2×1 muy bajo), los widgets pequeños no llevan guirnalda. */
export const STAT_STRIP_MIN_HEIGHT = 80;

/** El disfraz si toca guirnalda (0.105.1, WG1 B en Racha y Tiempo, como el lienzo 44.5). */
export function statCostume(data: WidgetData, size: WidgetSize): Costume | null {
  return data.kind === 'ready' && data.costume && size.height >= STAT_STRIP_MIN_HEIGHT
    ? data.costume
    : null;
}

/**
 * Guirnalda de fiesta a lo ancho, arriba del todo (0.105.1). Sin saludo: en los widgets pequeños
 * no cabe sin apretar la cifra; el saludo va en el de Hoy.
 */
function StatStrip({
  costume,
  width,
  ink,
  background,
}: {
  costume: Costume;
  width: number;
  ink: string;
  background: string;
}) {
  const w = Math.max(40, Math.floor(width));
  return (
    <SvgWidget
      svg={widgetStripSvg(costume, w, ink, background)}
      style={{ width: w, height: STRIP_HEIGHT, marginBottom: 2 }}
    />
  );
}

/** Una llama sencilla (el widget no puede usar la fuente de iconos ni emojis de color fiables). */
const flameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2 C13 6 18 8.5 18 14 A6 6 0 0 1 6 14 C6 11 7.5 9.5 9 8 C9 10 10 11 11 11 C11 8 10.5 5 12 2 Z" fill="${FLAME}"/><path d="M12 12 C13.5 13.5 15 14.5 15 16.5 A3 3 0 0 1 9 16.5 C9 15 10.5 14 12 12 Z" fill="#FFD23F"/></svg>`;

/**
 * Cómo se reparte el widget «Racha» según su tamaño (0.54): arriba la llama y la cifra, debajo la
 * frase y, abajo del todo, Hogarín asomando por el borde (sin círculo: el fondo es un degradado
 * crema en el que la casa verde destaca). Si no cabe, Hogarín se esconde antes que el texto.
 */
export function streakLayout(size: WidgetSize, hasMascot: boolean, message: string) {
  const padX = 10;
  const padTop = size.height < 90 ? 4 : 8;
  const inner = size.width - padX * 2;
  const number = clamp(size.height * 0.26, 18, 34);
  const text = clamp(Math.min(13, fitWidth(message, inner)), 10, 13);
  const lines = size.height >= 130 ? 2 : 1;
  const used = padTop + line(number) + line(text) * lines + SAFETY;
  const free = size.height - used;
  // Ni más alta que el hueco ni más ancha que el widget.
  const mascotHeight = hasMascot && free >= 26 ? Math.min(free, 110, (inner * 1) / PEEK_RATIO) : 0;
  return {
    padX,
    padTop,
    number,
    text,
    lines,
    mascotWidth: Math.floor(mascotHeight * PEEK_RATIO),
    mascotHeight: Math.floor(mascotHeight),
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
  const costume = statCostume(data, size);
  const room = costume ? { ...size, height: size.height - STAT_STRIP_EXTRA } : size;
  const l = streakLayout(room, data.mascot !== null, message);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`Racha de ${streak} días. ${streakMessage(data)}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 24,
        backgroundGradient: { from: W.streakFrom, to: W.streakTo, orientation: 'TOP_BOTTOM' },
        paddingHorizontal: l.padX,
        paddingTop: costume ? 4 : l.padTop,
        alignItems: 'center',
        justifyContent: l.mascotHeight || costume ? 'flex-start' : 'center',
      }}
    >
      {costume && (
        <StatStrip
          costume={costume}
          width={size.width - l.padX * 2}
          ink={W.streakSoft}
          background={W.streakFrom}
        />
      )}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
        <SvgWidget svg={flameSvg} style={{ width: l.number, height: l.number }} />
        <TextWidget
          text={String(streak)}
          style={{ fontSize: l.number, fontFamily: WIDGET_DISPLAY, color: W.streakInk }}
        />
      </FlexWidget>
      <TextWidget
        text={message}
        maxLines={l.lines}
        truncate="END"
        style={{ fontSize: l.text, color: W.streakSoft, textAlign: 'center' }}
      />
      {/* Con Hogarín oculta en Ajustes, solo la racha y la frase. Abajo, pegada al borde. */}
      {data.mascot && l.mascotHeight > 0 && (
        <FlexWidget
          style={{
            width: 'match_parent',
            flex: 1,
            alignItems: 'center',
            justifyContent: 'flex-end',
          }}
        >
          <SvgWidget
            svg={mascotPeekSvg(data.mascot, data.costume ?? null, { color: data.color })}
            style={{ width: l.mascotWidth, height: l.mascotHeight }}
          />
        </FlexWidget>
      )}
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

export function TimeWidget({ data, size = DEFAULT_SIZE }: { data: WidgetData; size?: WidgetSize }) {
  const { title, big, sub: full } = timeWidgetText(data);
  // Estrecho (2×1): solo «4 tareas», sin «· llevas …», para que no se corte (0.54).
  const sub = size.width < 200 ? full.split(' · ')[0] : full;
  const costume = statCostume(data, size);
  const l = timeLayout(
    costume ? { ...size, height: size.height - STAT_STRIP_EXTRA } : size,
    big,
    sub,
  );
  const progress = timeProgress(data);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${title}: ${big}. ${sub}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 24,
        backgroundColor: W.timeBg,
        paddingHorizontal: l.padX,
        paddingTop: costume ? 4 : l.padY,
        paddingBottom: l.padY,
        justifyContent: costume ? 'flex-start' : 'center',
      }}
    >
      {costume && (
        <StatStrip costume={costume} width={l.inner} ink={W.timeSoft} background={W.timeBg} />
      )}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <TextWidget text={title} maxLines={1} style={{ fontSize: l.title, color: W.timeInk }} />
        <FlexWidget style={{ flex: 1 }} />
        {data.mascot && (
          <SvgWidget
            svg={mascotSvg(data.mascot, false, false, data.costume ?? null, { color: data.color })}
            style={{ width: l.icon, height: l.icon }}
          />
        )}
      </FlexWidget>
      <TextWidget
        text={big}
        maxLines={1}
        style={{ fontSize: l.big, fontFamily: WIDGET_DISPLAY, color: W.timeInk }}
      />
      {l.bar && (
        <FlexWidget
          style={{
            width: 'match_parent',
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
      )}
      <TextWidget
        text={sub}
        maxLines={1}
        truncate="END"
        style={{ fontSize: l.small, color: W.timeSoft }}
      />
    </FlexWidget>
  );
}
