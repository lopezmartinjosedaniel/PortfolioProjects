import { FlexWidget, ListWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import type { WidgetData, WidgetItem } from '@/db/widgetData';
import type { Costume } from '@/domain/festive';
import { mascotSvg, type Expression } from '@/domain/mascot';
import { colors } from '@/ui/theme';

import { calendarIcon, cartIcon, stopwatchIcon } from './icons';

export const WIDGET_NAME = 'Hoy';
export const ACTION_DONE = 'DONE';
/** Lo usaban versiones anteriores para deshacer desde el widget; se sigue atendiendo. */
export const ACTION_UNDO = 'UNDO';

/** Enlace que abre la app para hacer algo con una tarea (ver `app/widget.tsx`). */
export function widgetLink(action: 'timer' | 'postpone' | 'bring' | 'cost', taskId: string) {
  return `hogarin://widget?action=${action}&task=${encodeURIComponent(taskId)}`;
}

function lateText(days: number): string {
  if (days <= 0) return 'hoy';
  if (days === 1) return 'vencida ayer';
  return `vencida hace ${days} días`;
}

const STATUS_COLOR = {
  overdue: colors.statusOverdue,
  pending: colors.statusPending,
  done: colors.statusDone,
} as const;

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
        backgroundColor: colors.track,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <SvgWidget svg={svg} style={{ width: 20, height: 20 }} />
    </FlexWidget>
  );
}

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
        // Una compra se marca en la app, que pide antes lo que costó.
        clickAction={item.purchase ? 'OPEN_URI' : ACTION_DONE}
        clickActionData={item.purchase ? { uri: widgetLink('cost', item.id) } : { taskId: item.id }}
        accessibilityLabel={`Marcar «${item.title}» como hecha`}
        style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
      >
        <FlexWidget
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: STATUS_COLOR[item.status],
          }}
        />
      </FlexWidget>
      <FlexWidget clickAction="OPEN_APP" style={{ flex: 1, flexDirection: 'column' }}>
        <TextWidget
          text={item.title}
          maxLines={1}
          truncate="END"
          style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}
        />
        <TextWidget
          text={`${item.roomName} · ${lateText(item.overdueDays)}`}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: 12,
            color: item.status === 'overdue' ? colors.danger : colors.textSecondary,
          }}
        />
      </FlexWidget>
      {item.shopping && (
        <ActionButton
          svg={cartIcon(colors.ink)}
          uri={widgetLink('bring', item.id)}
          label="Abrir la lista de la compra"
        />
      )}
      <ActionButton
        svg={stopwatchIcon(colors.ink)}
        uri={widgetLink('timer', item.id)}
        label={`Cronometrar ${item.title}`}
      />
      <ActionButton
        svg={calendarIcon(colors.ink)}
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
}: {
  expression: Expression;
  size: number;
  costume?: Costume | null;
}) {
  return (
    <SvgWidget
      svg={mascotSvg(expression, false, false, costume)}
      style={{ width: size, height: size }}
    />
  );
}

function Message({
  title,
  body,
  mascot,
  costume = null,
}: {
  title: string;
  body: string;
  mascot: Expression | null;
  costume?: Costume | null;
}) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 2,
      }}
    >
      {mascot && <MascotWidget expression={mascot} size={52} costume={costume} />}
      <TextWidget
        text={title}
        style={{ fontSize: 16, fontWeight: '700', color: colors.ink, textAlign: 'center' }}
      />
      <TextWidget
        text={body}
        style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}
      />
    </FlexWidget>
  );
}

/**
 * Widget de la pantalla de inicio (espec. HU5.1): solo lo vencido y lo pendiente de hoy, con
 * las mismas acciones que una fila de Hoy (hecha, temporizador, Bring! y aplazar). Lo hecho
 * deja de salir; cuando no queda nada, dice cuántas se han hecho hoy. Desde la 0.38 lleva a
 * Hogarín con la cara del día (salvo que esté oculta en Ajustes).
 */
export function TodayWidget({ data }: { data: WidgetData }) {
  const header =
    data.kind === 'ready' && data.pending.length > 0
      ? `${data.pending.length} ${data.pending.length === 1 ? 'pendiente' : 'pendientes'}`
      : '';
  const doneCount = data.kind === 'ready' ? data.done.length : 0;
  const message = data.kind === 'no-home' || data.pending.length === 0;
  return (
    <FlexWidget
      accessibilityLabel="Hogarín, tareas de hoy"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'column',
        backgroundColor: colors.surface,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 6,
      }}
    >
      <FlexWidget
        clickAction="OPEN_APP"
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
          paddingBottom: 4,
        }}
      >
        {/* Con mensaje, Hogarín sale grande en el centro; si no, pequeña junto a «Hoy». */}
        {data.mascot && !message && (
          <MascotWidget expression={data.mascot} size={26} costume={data.costume} />
        )}
        <TextWidget
          text="Hoy"
          style={{
            fontSize: 18,
            fontWeight: '700',
            color: colors.primaryDark,
            marginLeft: data.mascot && !message ? 6 : 0,
          }}
        />
        <FlexWidget style={{ flex: 1 }} />
        <TextWidget text={header} style={{ fontSize: 13, color: colors.textSecondary }} />
      </FlexWidget>
      {data.kind === 'no-home' ? (
        <Message
          title="Sin hogar"
          body="Abre Hogarín para prepararlo."
          mascot={data.mascot}
          costume={data.costume}
        />
      ) : data.pending.length === 0 ? (
        <Message
          mascot={data.mascot}
          costume={data.costume}
          title={data.vacation ? 'De vacaciones' : 'Todo al día'}
          body={
            data.vacation
              ? 'Las tareas esperan a que volváis.'
              : doneCount > 0
                ? `Hoy ${doneCount === 1 ? 'se ha hecho 1 tarea' : `se han hecho ${doneCount} tareas`}.`
                : 'Nada pendiente para hoy.'
          }
        />
      ) : (
        <ListWidget style={{ width: 'match_parent', height: 'match_parent' }}>
          {data.pending.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ListWidget>
      )}
    </FlexWidget>
  );
}
