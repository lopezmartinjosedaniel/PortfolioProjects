/**
 * El logo de Hogarín (0.74, «L3»): la casa con chimenea y el ✓ de la boca dibujados con una sola
 * línea de esquinas redondeadas, y dos ojos. Como SVG en texto, para la app (`ui/Logo`) y para
 * generar el icono y la pantalla de arranque (`design/icono/generar.js`).
 */

/** El trazo único, en un lienzo de 200 × 200. */
export const LOGO_PATH =
  'M60 182 L42 182 Q30 182 30 170 L30 98 Q30 92 35 88 L95 35 Q100 30 105 35 L146 70 L146 48 Q146 42 152 42 L156 42 Q162 42 162 48 L162 84 L167 89 Q172 94 172 100 L172 170 Q172 182 160 182 L124 182 C 104 182 74 168 84 150 L97 162 L124 134';

/** Centro de la caja del dibujo (de x 30 a 172 y de y 30 a 182). */
export const LOGO_CENTER = { x: 101, y: 106 } as const;
/** Medio lado del cuadrado que contiene el dibujo con un trazo de hasta 18. */
export const LOGO_HALF = 86;

export type LogoOptions = {
  color?: string;
  /** Grosor del trazo en el lienzo de 200 (más grueso cuanto más pequeño se dibuja). */
  stroke?: number;
  /** Sin ojos para los avisos y la ficha de Ajustes rápidos (LG5). */
  eyes?: boolean;
};

/** Solo el dibujo (sin `<svg>`), para meterlo en otro lienzo. */
export function logoMarkup({
  color = '#2E7D5B',
  stroke = 10,
  eyes = true,
}: LogoOptions = {}): string {
  const eye = Math.max(7, stroke);
  return (
    `<path d="${LOGO_PATH}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>` +
    (eyes
      ? `<circle cx="76" cy="112" r="${eye}" fill="${color}"/><circle cx="124" cy="112" r="${eye}" fill="${color}"/>`
      : '')
  );
}

/** Tamaño recomendado del trazo según los píxeles a los que se dibuja (LG: 13 en pequeño). */
export function logoStrokeFor(size: number): number {
  if (size <= 24) return 18;
  if (size <= 40) return 14;
  if (size <= 64) return 12;
  return 10;
}

export function logoSvg(options: LogoOptions = {}): string {
  const { x, y } = LOGO_CENTER;
  const h = LOGO_HALF;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - h} ${y - h} ${h * 2} ${h * 2}">${logoMarkup(options)}</svg>`;
}
