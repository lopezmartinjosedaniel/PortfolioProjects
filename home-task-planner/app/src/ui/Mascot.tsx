import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { mascotSvg, outlineFor, type Expression, type MascotProp } from '@/domain/mascot';

import { useAccessory, useCostume, useMascotColor } from './costume';

export { EXPRESSIONS, type Expression, type MascotProp } from '@/domain/mascot';

/**
 * Hogarín, la mascota (HU14.2; desde la 0.74, estilo «híbrido» con brazos): una casa con ojos y
 * el ✓ como boca. Parpadea de vez en cuando. Es decorativa: el texto de al lado dice lo
 * importante. El dibujo es el mismo SVG que usa el widget (`domain/mascot`). Con `prop`, sujeta
 * el objeto de la última tarea (al celebrar).
 */
export function Mascot({
  expression = 'happy',
  size = 72,
  blinks = true,
  framed = false,
  prop = null,
  extras = true,
}: {
  expression?: Expression;
  size?: number;
  /** Dentro de un círculo (botón de Hoy): centrada en su centro visual y con margen. */
  framed?: boolean;
  /** Parpadeo (desactivar en pruebas o cuando hay muchas en pantalla). */
  blinks?: boolean;
  prop?: MascotProp | null;
  /** Sin zetas, burbujas ni confeti dibujados (los anima `AliveMascot`, 0.76). */
  extras?: boolean;
}) {
  const [blink, setBlink] = useState(false);
  const costume = useCostume();
  const color = useMascotColor();
  const accessory = useAccessory();
  useEffect(() => {
    if (!blinks) return;
    let close: ReturnType<typeof setTimeout> | null = null;
    const timer = setInterval(
      () => {
        setBlink(true);
        close = setTimeout(() => setBlink(false), 140);
      },
      3800 + Math.round(Math.random() * 1500),
    );
    return () => {
      clearInterval(timer);
      if (close) clearTimeout(close);
    };
  }, [blinks]);

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <SvgXml
        xml={mascotSvg(expression, blink, framed, costume, {
          color,
          prop,
          outline: outlineFor(size),
          extras,
          accessory,
        })}
        width={size}
        height={size}
      />
    </View>
  );
}
