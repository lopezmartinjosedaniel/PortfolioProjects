import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { streakMessage, type WidgetData } from '@/db/widgetData';
import { mascotSvg } from '@/domain/mascot';
import { durationLabel } from '@/domain/weekPlan';

/**
 * Widgets pequeños (0.50): «Racha», con Hogarín grande, y «Tiempo de hoy», una cifra grande.
 * Usan los mismos datos que el widget de Hoy. Colores fijos: se ven sobre cualquier fondo de
 * pantalla, en tema claro u oscuro. Tocarlos abre la app.
 */
export const STREAK_WIDGET = 'Racha';
export const TIME_WIDGET = 'Tiempo';

const FLAME = '#FF7A45';
const ON_GREEN = '#FFFFFF';
const ON_GREEN_MUTED = '#D7F0E3';
const DARK = '#1C2220';
const ON_DARK = '#F4F1EA';
const ON_DARK_MUTED = '#B9C2BD';

/** Una llama sencilla (el widget no puede usar la fuente de iconos ni emojis de color fiables). */
const flameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2 C13 6 18 8.5 18 14 A6 6 0 0 1 6 14 C6 11 7.5 9.5 9 8 C9 10 10 11 11 11 C11 8 10.5 5 12 2 Z" fill="${FLAME}"/><path d="M12 12 C13.5 13.5 15 14.5 15 16.5 A3 3 0 0 1 9 16.5 C9 15 10.5 14 12 12 Z" fill="#FFD23F"/></svg>`;

export function StreakWidget({ data }: { data: WidgetData }) {
  const streak = data.kind === 'ready' ? data.streak : 0;
  // 2×1 como los de otras apps de rachas (0.53): racha y frase a la izquierda, Hogarín a la derecha.
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`Racha de ${streak} días. ${streakMessage(data)}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 24,
        backgroundGradient: { from: '#3A9A6F', to: '#1F5A41', orientation: 'TL_BR' },
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 8,
      }}
    >
      <FlexWidget style={{ flex: 1, alignItems: 'center', justifyContent: 'center', flexGap: 2 }}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}>
          <SvgWidget svg={flameSvg} style={{ width: 24, height: 24 }} />
          <TextWidget
            text={String(streak)}
            style={{ fontSize: 26, fontWeight: '700', color: ON_GREEN }}
          />
        </FlexWidget>
        <TextWidget
          text={streakMessage(data)}
          maxLines={2}
          style={{ fontSize: 12, color: ON_GREEN_MUTED, textAlign: 'center' }}
        />
      </FlexWidget>
      {/* Con Hogarín oculta en Ajustes, solo la racha y la frase. */}
      {data.mascot && (
        <FlexWidget
          style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: '#F4F1EA',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SvgWidget
            svg={mascotSvg(data.mascot, false, true, data.costume ?? null)}
            style={{ width: 56, height: 56 }}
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

export function TimeWidget({ data }: { data: WidgetData }) {
  const { title, big, sub } = timeWidgetText(data);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${title}: ${big}. ${sub}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 24,
        backgroundColor: DARK,
        // 3×1 y poco margen (0.53): el contenido ocupa el widget, sin franjas vacías.
        paddingHorizontal: 14,
        paddingVertical: 6,
        justifyContent: 'center',
        flexGap: 0,
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <TextWidget text={title} style={{ fontSize: 14, color: ON_DARK }} />
        <FlexWidget style={{ flex: 1 }} />
        {data.mascot && (
          <SvgWidget
            svg={mascotSvg(data.mascot, false, false, data.costume ?? null)}
            style={{ width: 22, height: 22 }}
          />
        )}
      </FlexWidget>
      <TextWidget
        text={big}
        maxLines={1}
        style={{ fontSize: 34, fontWeight: '700', color: ON_DARK }}
      />
      <TextWidget text={sub} maxLines={1} style={{ fontSize: 12, color: ON_DARK_MUTED }} />
    </FlexWidget>
  );
}
