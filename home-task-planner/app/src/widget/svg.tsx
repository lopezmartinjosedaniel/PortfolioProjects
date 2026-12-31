import { SvgWidget } from 'react-native-android-widget';

import type { Costume } from '@/domain/festive';
import { STRIP_HEIGHT, widgetStripSvg } from '@/domain/festiveDecor';

/**
 * Tamaño propio de un SVG para el widget (0.105.2). Sin `width` ni `height`, AndroidSVG dibuja el
 * SVG en un cuadrado de 512 × 512 y el widget lo encoge entero dentro de su caja: la guirnalda
 * (larga y fina) salía diminuta y Hogarín asomando, más pequeña y sin llegar al borde de abajo.
 * Con el tamaño de la caja, el dibujo la llena con su proporción.
 */
export function sizedSvg(svg: string, width: number, height: number): string {
  const head = svg.match(/^<svg\b[^>]*>/)?.[0];
  if (!head || /\swidth=/.test(head)) return svg;
  return svg.replace(/^<svg\b/, `<svg width="${width}" height="${height}"`);
}

/** `SvgWidget` con el SVG ya ajustado al tamaño de su caja. */
export function WidgetSvg({
  svg,
  style,
}: {
  svg: string;
  style: { width: number; height: number; marginBottom?: number };
}) {
  return <SvgWidget svg={sizedSvg(svg, style.width, style.height)} style={style} />;
}

/** Alto de la guirnalda fina, en widgets bajos (dp). */
export const THIN_STRIP = 8;

/**
 * Guirnalda de fiesta de `width` × `height` dp (0.105.2): la de siempre (14 dp) o, en un widget
 * bajo, más fina. Se dibuja más larga en proporción y se encoge entera, así sigue ocupando todo
 * el ancho y se ven todos los adornos.
 */
export function stripSvg(
  costume: Costume,
  width: number,
  height: number,
  ink: string,
  background: string,
): string {
  const w = Math.max(40, Math.floor(width));
  return sizedSvg(widgetStripSvg(costume, (w * STRIP_HEIGHT) / height, ink, background), w, height);
}
