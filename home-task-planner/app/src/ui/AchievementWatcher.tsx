import { useEffect, useMemo } from 'react';

import {
  ACHIEVEMENTS_DEMO_KEY,
  ACHIEVEMENTS_SEEN_KEY,
  noteAchievementDates,
} from '@/db/achievementsData';
import { challengesData } from '@/db/challengesData';
import { db } from '@/db/client';
import { houseChallengeState } from '@/db/houseChallenge';
import { useLocalSetting, useMe, useTaskViews } from '@/db/hooks';
import { getLocal, setLocal } from '@/db/personalRepo';
import { todayLists } from '@/db/views';
import { describeId, unlockedIds } from '@/domain/achievements';
import { challengeUnlockId, pruneSeen, type Tier } from '@/domain/challenges';
import { addTrophies, parseTrophyCase, TROPHY_CASE_KEY } from '@/domain/trophyCase';
import { log } from '@/lib/log';
import { useToday } from '@/lib/useToday';

import { pushTrophies, type Trophy } from './trophies';
import { useAchievements } from './useAchievements';

export const CHALLENGES_SEEN_KEY = 'retos.vistos';
/** Reto del hogar ya celebrado en este móvil (0.107, GM3 B). */
export const HOUSE_CHALLENGE_SEEN_KEY = 'reto.hogar.visto';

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
  // Tras la animación del check (RN3 A): el aviso del trofeo llega un instante después.
  const achievements = useAchievements(today, [views, demo]);
  const unlocked = useMemo(() => (me ? unlockedIds(achievements.list) : null), [me, achievements]);
  const challenges = useMemo(
    () => (me ? challengesData(db, today, todayClear) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me?.id, today, views, todayClear],
  );
  const house = useMemo(
    () => (me ? houseChallengeState(db, today) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [me?.id, today, views],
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
        if (!demo) noteAchievementDates(db, newOnes, today);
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

    // Reto del hogar conseguido: trofeo de oro, una vez por reto en este móvil.
    if (house?.done && getLocal(db, HOUSE_CHALLENGE_SEEN_KEY) !== house.unlockId) {
      setLocal(db, HOUSE_CHALLENGE_SEEN_KEY, house.unlockId);
      fresh.push({
        key: house.unlockId,
        tier: 'oro',
        title: house.def.title,
        description: 'Reto del hogar conseguido entre todos',
      });
    }

    if (fresh.length) {
      log.info('logros', `Trofeos: ${fresh.map((t) => `${t.title} (${t.tier})`).join(', ')}`);
      // Vitrina (0.107): bronce, plata y oro se cuentan aquí; el platino sale de los logros.
      if (!demo) {
        const tiers: Tier[] = fresh.map((t) => t.tier);
        const next = addTrophies(parseTrophyCase(getLocal(db, TROPHY_CASE_KEY)), tiers, today);
        setLocal(db, TROPHY_CASE_KEY, JSON.stringify(next));
      }
      pushTrophies(fresh);
    }
  }, [unlocked, challenges, house, today, demo]);

  return null;
}
