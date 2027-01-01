import { formatRelativeDay, type ISODate } from './dates';

/** Un dispositivo de «Tus dispositivos» (0.111, lienzo de UX 35, MD1 A). */
export type DeviceView = {
  label: string | null;
  seen_on: string | null;
  main: boolean;
  this: boolean;
};

/** Título y línea de debajo de un dispositivo: «Pixel 8» · «Este · principal · hoy». */
export function deviceLine(d: DeviceView, today: ISODate): { title: string; sub: string } {
  const title = d.label?.trim() || (d.main ? 'Dispositivo principal' : 'Otro dispositivo');
  const parts: string[] = [];
  if (d.this) parts.push('Este');
  if (d.main) parts.push('principal, con el código de recuperación');
  if (d.this) parts.push('conectado ahora');
  else if (d.seen_on && /^\d{4}-\d{2}-\d{2}$/.test(d.seen_on))
    parts.push(`se conectó ${formatRelativeDay(d.seen_on, today)}`);
  const sub = parts.join(' · ');
  return { title, sub: sub.charAt(0).toUpperCase() + sub.slice(1) };
}

/** Qué se puede hacer con un dispositivo desde este: nada (es este) o quitarlo. */
export function canRemove(d: DeviceView, thisIsMain: boolean): boolean {
  if (d.this) return false;
  // El principal solo se quita desde otro, que pasa a serlo; desde el principal, los demás.
  return d.main ? !thisIsMain : true;
}

/** Como mucho 5 dispositivos además del principal (lo mismo que el servidor). */
export const MAX_EXTRA_DEVICES = 5;
