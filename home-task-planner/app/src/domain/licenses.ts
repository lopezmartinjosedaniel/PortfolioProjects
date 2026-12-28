import { fold } from './quickAdd';

/** Inventario de licencias de terceros (0.91, LC1): lo genera `scripts/licencias.mjs` al compilar. */
export type LicensePackage = {
  name: string;
  version: string;
  license?: string;
  /** Clave del texto en `texts`; null si el paquete no trae archivo de licencia. */
  text: string | null;
};
export type LicenseInventory = { packages: LicensePackage[]; texts: Record<string, string> };

/** Por nombre (sin tildes ni mayúsculas) o por licencia («mit», «apache»). */
export function searchLicenses(list: LicensePackage[], query: string): LicensePackage[] {
  const q = fold(query.trim());
  if (!q) return list;
  return list.filter((p) => fold(p.name).includes(q) || fold(p.license ?? '').includes(q));
}

/** El texto de la licencia, o uno que lo explica si el paquete no trae archivo. */
export function licenseText(inv: LicenseInventory, p: LicensePackage): string {
  const text = p.text ? inv.texts[p.text] : undefined;
  if (text) return text;
  return `Este paquete se distribuye con la licencia ${p.license ?? 'indicada por su autor'}, pero no incluye el texto en un archivo aparte. El texto oficial de esa licencia se puede consultar en spdx.org/licenses.`;
}
