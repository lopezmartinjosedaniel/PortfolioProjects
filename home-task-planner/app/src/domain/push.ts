/** Es el aviso «sincroniza ya» que manda la función «avisar». */
export function isSyncPush(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const seen = new Set<unknown>();
  const visit = (v: unknown): boolean => {
    if (!v || typeof v !== 'object' || seen.has(v)) {
      if (typeof v === 'string' && v.includes('"hogarin":"sync"')) return true;
      return false;
    }
    seen.add(v);
    const o = v as Record<string, unknown>;
    if (o.hogarin === 'sync') return true;
    return Object.values(o).some(visit);
  };
  return visit(payload);
}
