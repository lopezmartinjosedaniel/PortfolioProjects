/**
 * iPhone con la web (0.113, tablero 53, PL5 B): Safari borra los datos de una web que no se abre
 * en 7 días, salvo si está en la pantalla de inicio. Por eso, en Safari de iPhone o iPad sin
 * instalar, Hoy pide añadirla.
 */
export function isAppleMobile(ua: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  // iPadOS se presenta como un Mac, pero con pantalla táctil.
  return /Macintosh/.test(ua) && maxTouchPoints > 1;
}

export function needsInstallHint(opts: {
  ua: string;
  maxTouchPoints: number;
  /** Abierta desde la pantalla de inicio (navigator.standalone o display-mode). */
  standalone: boolean;
}): boolean {
  return !opts.standalone && isAppleMobile(opts.ua, opts.maxTouchPoints);
}
