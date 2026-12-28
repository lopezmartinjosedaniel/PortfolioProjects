/** Colores para las personas (el verde es de quien crea el hogar; el ámbar, de «Ambos»). */
export const MEMBER_COLORS = ['#3B5BA9', '#C2410C', '#B8318A', '#0E7490', '#7C3AED'];

/** Colores antiguos que se cambian al pintarlos (0.42: el rosa no se leía con la inicial en blanco). */
const OLD_COLORS: Record<string, string> = { '#D946A8': '#B8318A' };

/** El color de una persona tal y como se pinta. */
export function memberColor(color: string): string {
  return OLD_COLORS[color.toUpperCase()] ?? color;
}
