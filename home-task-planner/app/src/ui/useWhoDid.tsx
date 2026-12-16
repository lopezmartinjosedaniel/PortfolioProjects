import { useState } from 'react';

import { db } from '@/db/client';
import { changeDoneBy } from '@/db/history';
import { toISODate } from '@/domain/dates';
import { whoIds, whoOptions, whoValue, type Person } from '@/domain/whoDid';

import { OptionSheet } from './OptionSheet';

type Target = {
  completionId: string;
  title: string;
  current: string[];
  onDone?: (completionId: string, memberIds: string[]) => void;
};

/**
 * Hoja «¿Quién hizo …?» (0.37.0, HU6.x): cambia las personas de un registro, aparte de a
 * quién le tocaba. La carga, las estadísticas y los logros se van con el registro.
 */
export function useWhoDid(people: Person[], meId: string | null) {
  const [target, setTarget] = useState<Target | null>(null);
  const sheet = (
    <OptionSheet
      visible={target !== null}
      title={target ? `¿Quién hizo «${target.title}»?` : ''}
      options={whoOptions(people, meId)}
      value={target ? whoValue(target.current, people) : ''}
      onPick={(value) => {
        if (!target) return;
        const ids = whoIds(value, people);
        const now = new Date();
        const id = changeDoneBy(db, target.completionId, ids, toISODate(now), now);
        setTarget(null);
        target.onDone?.(id, ids);
      }}
      onClose={() => setTarget(null)}
    />
  );
  return { open: setTarget, sheet };
}
