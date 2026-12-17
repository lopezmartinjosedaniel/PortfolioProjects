import { compareVersions } from '@/sync/serverSchema';

/** Una entrada de `novedades.json` (la misma lista que la página de descarga). */
export type ReleaseNotes = { version: string; cambios: string[] };

const VERSION = /^\d+\.\d+\.\d+$/;

/** Lee el `version.json` de la página de descarga; null si no tiene la forma esperada. */
export function parseLatest(json: unknown): string | null {
  const v = (json as { version?: unknown } | null)?.version;
  return typeof v === 'string' && VERSION.test(v) ? v : null;
}

/** La versión que conviene instalar, o null si ya está instalada o se dijo «Ahora no» a esa. */
export function pendingUpdate(
  latest: string | null,
  installed: string,
  dismissed: string | null,
): string | null {
  if (!latest || compareVersions(latest, installed) <= 0) return null;
  if (dismissed && compareVersions(latest, dismissed) <= 0) return null;
  return latest;
}

/** Se vuelve a mirar como mucho cada 6 h (al abrir la app o volver a ella). */
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

export function shouldCheck(checkedAt: string | null, now: Date): boolean {
  if (!checkedAt) return true;
  const last = Date.parse(checkedAt);
  return Number.isNaN(last) || now.getTime() - last >= CHECK_EVERY_MS;
}

/** Las novedades de las versiones posteriores a `seen` hasta la instalada, la más nueva primero. */
export function notesSince(
  notes: ReleaseNotes[],
  seen: string | null,
  installed: string,
): ReleaseNotes[] {
  if (!seen || compareVersions(installed, seen) <= 0) return [];
  return notes
    .filter(
      (n) => compareVersions(n.version, seen) > 0 && compareVersions(n.version, installed) <= 0,
    )
    .sort((a, b) => compareVersions(b.version, a.version));
}
