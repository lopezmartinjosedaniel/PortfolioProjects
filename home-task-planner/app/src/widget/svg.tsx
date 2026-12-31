import { SvgWidget } from 'react-native-android-widget';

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
