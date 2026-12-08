import { FlexWidget, ListWidget, TextWidget } from 'react-native-android-widget';

import type { WidgetData, WidgetItem } from '@/db/widgetData';
import { colors } from '@/ui/theme';

export const WIDGET_NAME = 'Hoy';
export const ACTION_DONE = 'DONE';

function lateText(days: number): string {
  if (days <= 0) return 'hoy';
  if (days === 1) return 'vencida ayer';
  return `vencida hace ${days} días`;
}

function Row({ item }: { item: WidgetItem }) {
  const late = item.overdueDays > 0;
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        flexGap: 10,
      }}
    >
      <FlexWidget
        clickAction={ACTION_DONE}
        clickActionData={{ taskId: item.id }}
        accessibilityLabel={`Marcar «${item.title}» como hecha`}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          borderWidth: 2,
          borderColor: late ? colors.urgencyHigh : colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TextWidget
          text="✓"
          style={{ fontSize: 16, color: late ? colors.urgencyHigh : colors.primary }}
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
          style={{ fontSize: 12, color: late ? colors.danger : colors.textSecondary }}
        />
      </FlexWidget>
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

/** Widget de la pantalla de inicio (espec. HU5.1): lo pendiente hoy y «Hecha» en un toque. */
export function TodayWidget({ data }: { data: WidgetData }) {
  const header =
    data.kind === 'ready' && data.pending.length > 0
      ? `${data.pending.length} ${data.pending.length === 1 ? 'pendiente' : 'pendientes'}`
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
      ) : data.pending.length === 0 ? (
        <Message
          title={data.vacation ? 'De vacaciones' : 'Todo al día'}
          body={
            data.vacation
              ? 'Las tareas esperan a que volváis.'
              : data.doneToday > 0
                ? `${data.doneToday} hechas hoy.`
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
