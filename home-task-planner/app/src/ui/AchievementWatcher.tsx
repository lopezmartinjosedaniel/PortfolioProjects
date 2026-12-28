import { useEffect, useMemo } from 'react';

import {
  ACHIEVEMENTS_DEMO_KEY,
  ACHIEVEMENTS_SEEN_KEY,
  achievementsData,
} from '@/db/achievementsData';
import { challengesData } from '@/db/challengesData';
import { db } from '@/db/client';
import { useLocalSetting, useMe, useTaskViews } from '@/db/hooks';
import { getLocal, setLocal } from '@/db/personalRepo';
import { todayLists } from '@/db/views';
import { describeId, unlockedIds } from '@/domain/achievements';
import { challengeUnlockId, pruneSeen } from '@/domain/challenges';
import { log } from '@/lib/log';
import { useToday } from '@/lib/useToday';

import { pushTrophies, type Trophy } from './trophies';

export const CHALLENGES_SEEN_KEY = 'retos.vistos';

const split = (v: string | null) => (v ? v.split(',').filter((x) => x && x !== '-') : []);

/**
 * Vigila logros y retos: cuando se consigue uno nuevo, saca el aviso emergente de trofeo
 * una vez en este móvil. La primera vez se dan por vistos los que ya había.
 */
export function AchievementWatcher() {
  const today = useToday();
  const me = useMe();
  const { views } = useTaskViews(today);
  const demo = useLocalSetting(ACHIEVEMENTS_DEMO_KEY);

  const lists = todayLists(views);
  const todayClear = lists.overdue.length + lists.today.length === 0;
  const unlocked = useMemo(
    () => (me ? unlockedIds(achievementsData(db, today).list) : null),
    // Se recalcula cuando cambian las tareas o el modo de prueba.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me?.id, today, views, demo],
  );
  const challenges = useMemo(
    () => (me ? challengesData(db, today, todayClear) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me?.id, today, views, todayClear],
  );

  useEffect(() => {
    if (!unlocked || !challenges) return;
    const fresh: Trophy[] = [];

    const seenRaw = getLocal(db, ACHIEVEMENTS_SEEN_KEY);
    if (seenRaw === null) {
      setLocal(db, ACHIEVEMENTS_SEEN_KEY, unlocked.join(',') || '-');
    } else {
      const seen = new Set(split(seenRaw));
      const newOnes = unlocked.filter((id) => !seen.has(id));
      if (newOnes.length) {
        setLocal(db, ACHIEVEMENTS_SEEN_KEY, [...seen, ...newOnes].join(','));
        for (const id of newOnes) {
          fresh.push({
            key: id,
            tier: 'platino',
            title: describeId(id),
            description: demo ? 'Logro del hogar (modo de prueba)' : 'Logro del hogar',
          });
        }
      }
    }

    const done = challenges.filter((c) => c.done).map(challengeUnlockId);
    const challengesRaw = getLocal(db, CHALLENGES_SEEN_KEY);
    if (challengesRaw === null) {
      setLocal(db, CHALLENGES_SEEN_KEY, done.join(',') || '-');
    } else {
      const seen = pruneSeen(split(challengesRaw), today);
      const newOnes = challenges.filter((c) => c.done && !seen.includes(challengeUnlockId(c)));
      const next = [...seen, ...newOnes.map(challengeUnlockId)].join(',') || '-';
      if (next !== challengesRaw) setLocal(db, CHALLENGES_SEEN_KEY, next);
      for (const c of newOnes) {
        fresh.push({
          key: challengeUnlockId(c),
          tier: c.tier,
          title: c.title,
          description: c.description,
        });
      }
    }

    if (fresh.length) {
      log.info('logros', `Trofeos: ${fresh.map((t) => `${t.title} (${t.tier})`).join(', ')}`);
      pushTrophies(fresh);
    }
  }, [unlocked, challenges, today, demo]);

  return null;
}
