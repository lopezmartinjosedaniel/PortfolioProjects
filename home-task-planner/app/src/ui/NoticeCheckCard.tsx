import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { db } from '@/db/client';
import { useLocalSetting, useMe } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { blockingProblems, CHECK_SHOWN_KEY } from '@/domain/noticeCheck';
import { gatherNoticeCheck } from '@/notifications/noticeCheck';

import { TipCard } from './TipCard';

/**
 * Tarjeta de Hoy (0.89, QA2.2): si algo impide que lleguen los avisos (sin permiso o con ahorro
 * de batería), lo dice una vez. Vuelve a salir solo si cambia el problema.
 */
export function NoticeCheckCard({
  mascot,
  onVisible,
}: {
  mascot: boolean;
  /** Si se enseña o no: Hoy deja «Primeros pasos» para después (0.108, tablero 54, RV2 A). */
  onVisible?: (visible: boolean) => void;
}) {
  const me = useMe();
  const shown = useLocalSetting(CHECK_SHOWN_KEY);
  const remindersOn = me?.defaultReminderMinutes != null;
  const [problems, setProblems] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    gatherNoticeCheck(remindersOn)
      .then((items) => alive && setProblems(blockingProblems(items).sort().join(',')))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [remindersOn]);
  const visible = !!problems && problems !== shown;
  useEffect(() => {
    onVisible?.(visible);
    return () => onVisible?.(false);
  }, [visible, onVisible]);
  if (!visible || !problems) return null;
  const permission = problems.includes('permission');
  return (
    <TipCard
      mascot={mascot}
      expression="thinking"
      title="Puede que no te lleguen los avisos"
      body={
        permission
          ? 'Hogarín no tiene permiso para enseñar notificaciones.'
          : 'El ahorro de batería puede cerrar Hogarín y los avisos no saldrían con la app cerrada.'
      }
      action={{
        label: 'Comprobar',
        onPress: () => {
          setLocal(db, CHECK_SHOWN_KEY, problems);
          router.push('/comprobar-avisos');
        },
      }}
      onDismiss={() => setLocal(db, CHECK_SHOWN_KEY, problems)}
    />
  );
}
