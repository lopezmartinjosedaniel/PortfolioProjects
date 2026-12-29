import { isNull } from 'drizzle-orm';

import type { Db } from './types';
import { getLocal } from './personalRepo';
import { households } from './schema';
import {
  FESTIVALS_KEY,
  HOLIDAYS_KEY,
  HOLIDAY_SOURCE_KEY,
  parseFestivals,
  parseHolidayCache,
  parseHolidaySource,
  regionOf,
  type FestiveSettings,
} from '@/domain/festive';

/** País del móvil por su configuración regional («es-ES» → «ES»). */
export function deviceCountry(): string | null {
  try {
    return regionOf(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return null;
  }
}

/**
 * Lo que decide el disfraz del día (0.101, SB5): de dónde salen los festivos, los leídos del
 * calendario del móvil, el país, las fiestas elegidas y el día en que se creó el hogar.
 */
export function readFestiveSettings(db: Db, country = deviceCountry()): FestiveSettings {
  const home = db.select().from(households).where(isNull(households.deletedAt)).get();
  return {
    source: parseHolidaySource(getLocal(db, HOLIDAY_SOURCE_KEY)),
    holidays: parseHolidayCache(getLocal(db, HOLIDAYS_KEY))?.items ?? [],
    country,
    festivals: parseFestivals(getLocal(db, FESTIVALS_KEY)),
    context: { anniversary: home ? home.createdAt.slice(5, 10) : null },
  };
}
