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

/** Margen de arriba de la guirnalda de borde a borde (dp). */
export const EDGE_STRIP_TOP = 6;

/**
 * Guirnalda de borde a borde (0.105.3, lienzo 50.3): el hilo nace y acaba justo donde la esquina
 * redondeada del widget lo toca, así parece colgada del marco y no se sale de la esquina. Da el
 * margen a cada lado y el ancho para un widget de `width` dp con esquinas de `radius` dp y la
 * guirnalda de `height` dp a `top` dp del borde de arriba.
 */
export function edgeStrip(width: number, radius: number, height: number, top = EDGE_STRIP_TOP) {
  // El hilo empieza a 2/14 del alto de la guirnalda (ver widgetStripSvg).
  const y = top + (2 * height) / STRIP_HEIGHT;
  const dy = Math.max(0, radius - y);
  const inset = radius - Math.sqrt(Math.max(0, radius * radius - dy * dy));
  const margin = Math.ceil(inset) + 1;
  return { margin, width: Math.max(40, Math.floor(width - margin * 2)) };
}

/** La guirnalda de borde a borde, lista para ponerla arriba del widget. */
export function EdgeStrip({
  costume,
  width,
  radius,
  height,
  ink,
  background,
  label,
}: {
  costume: Costume;
  width: number;
  radius: number;
  height: number;
  ink: string;
  background: string;
  label?: string;
}) {
  const e = edgeStrip(width, radius, height);
  return (
    <SvgWidget
      accessibilityLabel={label}
      svg={stripSvg(costume, e.width, height, ink, background)}
      style={{ width: e.width, height, marginLeft: e.margin }}
    />
  );
}
