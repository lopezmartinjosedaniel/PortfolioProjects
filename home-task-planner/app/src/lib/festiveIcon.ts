import type { Costume } from '@/domain/festive';

import { canSetLauncherIcon, setLauncherIcon } from './androidExtras';

/** ¿Se ofrece disfrazar el icono? Solo en Android con el módulo nativo (0.101, IC1–IC2). */
export function canSwitchIcon(): boolean {
  return canSetLauncherIcon();
}

let last: string | null = null;

/** Pide el icono de hoy: el del disfraz o el de siempre. Solo avisa al módulo si cambia. */
export function applyFestiveIcon(costume: Costume | null) {
  const name = costume ?? 'default';
  if (name === last) return;
  last = name;
  setLauncherIcon(name);
}
