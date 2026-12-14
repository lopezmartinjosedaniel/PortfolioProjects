import { FlexWidget, ListWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import type { WidgetData, WidgetItem } from '@/db/widgetData';
import { colors } from '@/ui/theme';

import { calendarIcon, cartIcon, stopwatchIcon } from './icons';

export const WIDGET_NAME = 'Hoy';
export const ACTION_DONE = 'DONE';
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
  const done = item.status === 'done';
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
        clickAction={done ? ACTION_UNDO : item.purchase ? 'OPEN_URI' : ACTION_DONE}
        clickActionData={
          done
            ? { completionId: item.completionId ?? '' }
            : item.purchase
              ? { uri: widgetLink('cost', item.id) }
              : { taskId: item.id }
        }
        accessibilityLabel={done ? `Deshacer «${item.title}»` : `Marcar «${item.title}» como hecha`}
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
          style={{
            fontSize: 15,
            fontWeight: '600',
            color: done ? colors.textSecondary : colors.ink,
          }}
        />
        <TextWidget
          text={`${item.roomName} · ${done ? 'hecha hoy' : lateText(item.overdueDays)}`}
          maxLines={1}
          truncate="END"
          style={{
            fontSize: 12,
            color: item.status === 'overdue' ? colors.danger : colors.textSecondary,
          }}
        />
      </FlexWidget>
      {!done && item.shopping && (
        <ActionButton
          svg={cartIcon(colors.ink)}
          uri={widgetLink('bring', item.id)}
          label="Abrir la lista de la compra"
        />
      )}
      {!done && (
        <ActionButton
          svg={stopwatchIcon(colors.ink)}
          uri={widgetLink('timer', item.id)}
          label={`Cronometrar ${item.title}`}
        />
      )}
      {!done && (
        <ActionButton
          svg={calendarIcon(colors.ink)}
          uri={widgetLink('postpone', item.id)}
          label={`Aplazar ${item.title}`}
        />
      )}
    </FlexWidget>
  );
}

function Message({ title, body }: { title: string; body: string }) {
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
 * Widget de la pantalla de inicio (espec. HU5.1): lo pendiente hoy y lo hecho hoy, con las
 * mismas acciones que una fila de Hoy (hecha, temporizador, Bring! y aplazar).
 */
export function TodayWidget({ data }: { data: WidgetData }) {
  const header =
    data.kind === 'ready' && data.pending.length > 0
      ? `${data.pending.length} ${data.pending.length === 1 ? 'pendiente' : 'pendientes'}`
      : data.kind === 'ready' && data.done.length > 0
        ? 'Todo al día'
        : '';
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
        <TextWidget
          text="Hoy"
          style={{ fontSize: 18, fontWeight: '700', color: colors.primaryDark }}
        />
        <FlexWidget style={{ flex: 1 }} />
        <TextWidget text={header} style={{ fontSize: 13, color: colors.textSecondary }} />
      </FlexWidget>
      {data.kind === 'no-home' ? (
        <Message title="Sin hogar" body="Abre Hogarín para prepararlo." />
      ) : data.pending.length === 0 && (data.vacation || data.done.length === 0) ? (
        <Message
          title={data.vacation ? 'De vacaciones' : 'Todo al día'}
          body={data.vacation ? 'Las tareas esperan a que volváis.' : 'Nada pendiente para hoy.'}
        />
      ) : (
        <ListWidget style={{ width: 'match_parent', height: 'match_parent' }}>
          {[...data.pending, ...data.done].map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ListWidget>
      )}
    </FlexWidget>
  );
}
