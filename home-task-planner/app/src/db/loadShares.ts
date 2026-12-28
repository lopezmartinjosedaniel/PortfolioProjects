import { eq, isNull } from 'drizzle-orm';

import { parseLoadShares, shareWeights, type LoadShares } from '@/domain/loadShares';

import { getHousehold } from './repo';
import { householdSettings, localSettings, members } from './schema';
import type { Db } from './types';

/**
 * Cómo repartimos (0.99, QE3 A, QE4 B): el porcentaje acordado se guarda en
 * household_settings.load_shares como {id de persona: porcentaje, "_by": quién lo cambió}.
 * Sin porcentajes (null o solo "_by") = a partes iguales.
 */

/** Lo último que este móvil ha visto o guardado, para avisar si lo cambia otra persona. */
export const LOAD_SHARES_SEEN_KEY = 'reparto.porcentaje.visto';

export function loadSharesRaw(db: Db): string | null {
  const household = getHousehold(db);
  if (!household) return null;
  const row = db
    .select({ loadShares: householdSettings.loadShares })
    .from(householdSettings)
    .where(eq(householdSettings.householdId, household.id))
    .get();
  return row?.loadShares ?? null;
}

export function loadShares(db: Db): LoadShares | null {
  return parseLoadShares(loadSharesRaw(db));
}

/** Quién cambió el reparto por última vez (o null). */
export function sharesAuthor(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const by = (value as Record<string, unknown>)._by;
      return typeof by === 'string' ? by : null;
    }
  } catch {
    // Ilegible: como si no hubiera autor.
  }
  return null;
}

/** Peso de cada persona del hogar en el reparto, o null si es a partes iguales. */
export function loadWeights(db: Db, memberIds?: string[]): Map<string, number> | null {
  const shares = loadShares(db);
  if (!shares) return null;
  return shareWeights(
    memberIds ??
      db
        .select({ id: members.id })
        .from(members)
        .where(isNull(members.deletedAt))
        .orderBy(members.createdAt, members.id)
        .all()
        .map((m) => m.id),
    shares,
  );
}

/**
 * Guarda el reparto (`json` de `serializeShares`, null = a partes iguales) con quién lo cambia.
 * Este móvil lo da por visto; los demás lo verán en Hoy.
 */
export function saveLoadShares(db: Db, json: string | null, byMemberId: string, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const base = json ? (JSON.parse(json) as Record<string, number>) : {};
  const loadShares = JSON.stringify({ ...base, _by: byMemberId });
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      loadShares,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({ target: householdSettings.id, set: { loadShares, updatedAt: iso } })
    .run();
  setLocal(db, LOAD_SHARES_SEEN_KEY, loadShares);
}

/** Da por visto el reparto actual (botón «Vale» del aviso). */
export function markSharesSeen(db: Db) {
  setLocal(db, LOAD_SHARES_SEEN_KEY, loadSharesRaw(db) ?? '');
}

/**
 * Si hay que avisar en este móvil: el reparto lo cambió otra persona y aún no se ha visto.
 * Devuelve quién lo cambió.
 */
export function sharesNotice(
  raw: string | null,
  seen: string | null,
  meId: string | null,
): string | null {
  if (!raw || raw === seen) return null;
  const by = sharesAuthor(raw);
  if (!by || by === meId) return null;
  return by;
}

function setLocal(db: Db, key: string, value: string) {
  db.insert(localSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: localSettings.key, set: { value } })
    .run();
}
