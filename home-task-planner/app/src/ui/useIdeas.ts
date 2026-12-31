import { useMemo } from 'react';

import { useAppliances, useLocalSetting, useRooms, useTaskViews } from '@/db/hooks';
import type { ISODate } from '@/domain/dates';
import { ideasFor, IDEAS_DISMISSED_KEY, IDEAS_SEEN_KEY, newIdeas, parseIds } from '@/domain/ideas';

/** Ideas para tu casa (0.105, lienzo 46.1): las que encajan, descartadas y cuántas son nuevas. */
export function useIdeas(today: ISODate) {
  const rooms = useRooms();
  const appliances = useAppliances();
  const { views } = useTaskViews(today);
  const dismissedRaw = useLocalSetting(IDEAS_DISMISSED_KEY);
  const seenRaw = useLocalSetting(IDEAS_SEEN_KEY);
  return useMemo(() => {
    const available = ideasFor({
      roomTypes: new Set(rooms.map((r) => r.type)),
      applianceKinds: new Set(appliances.map((a) => a.kind)),
      taskTitles: views.map((v) => v.title),
      month: Number(today.slice(5, 7)),
    });
    const dismissed = parseIds(dismissedRaw);
    const seen = parseIds(seenRaw);
    return {
      available,
      dismissed,
      seenRaw,
      dismissedRaw,
      fresh: newIdeas(available, dismissed, seen),
    };
  }, [rooms, appliances, views, today, dismissedRaw, seenRaw]);
}
