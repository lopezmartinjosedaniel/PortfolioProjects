import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { mascotSvg, type Expression } from '@/domain/mascot';

import { useCostume } from './costume';

export { EXPRESSIONS, type Expression } from '@/domain/mascot';

/**
 * Hogarín, la mascota (HU14.2): la casa del logo con ojos, cejas y el ✓ como boca. Parpadea de
 * vez en cuando. Es decorativa: el texto de al lado dice lo importante. El dibujo es el mismo
 * SVG que usa el widget (`domain/mascot`).
 */
export function Mascot({
  expression = 'happy',
  size = 72,
  blinks = true,
  framed = false,
}: {
  expression?: Expression;
  size?: number;
  /** Dentro de un círculo (botón de Hoy): centrada en su centro visual y con margen. */
  framed?: boolean;
  /** Parpadeo (desactivar en pruebas o cuando hay muchas en pantalla). */
  blinks?: boolean;
}) {
  const [blink, setBlink] = useState(false);
  const costume = useCostume();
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
      <SvgXml xml={mascotSvg(expression, blink, framed, costume)} width={size} height={size} />
    </View>
  );
}
