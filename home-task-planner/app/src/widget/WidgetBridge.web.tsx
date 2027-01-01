import type { ISODate } from '@/domain/dates';

/** En el navegador no hay widgets de la pantalla de inicio (versión web, 0.112). */
export function refreshWidget(_today: ISODate) {}

export function WidgetBridge() {
  return null;
}
