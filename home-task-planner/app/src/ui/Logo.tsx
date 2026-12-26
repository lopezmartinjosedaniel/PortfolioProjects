import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { logoStrokeFor, logoSvg } from '@/domain/logo';
import { WORDMARK_HEIGHT_PER_EM, WORDMARK_RATIO, wordmarkSvg } from '@/domain/wordmark';

import { colors } from './theme';

/** El símbolo de una línea (0.74, logo L3). Decorativo: al lado va el nombre. */
export function LogoMark({
  size = 40,
  color = colors.primary,
  eyes = true,
}: {
  size?: number;
  color?: string;
  eyes?: boolean;
}) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants">
      <SvgXml
        xml={logoSvg({ color, stroke: logoStrokeFor(size), eyes })}
        width={size}
        height={size}
      />
    </View>
  );
}

/**
 * El nombre con el ✓ como tilde de la í (0.74, LG3 «W4»). Desde la 0.74.1 es un dibujo
 * (`domain/wordmark`): el ✓ queda centrado sobre la ı y separado de ella en cualquier móvil.
 * `size` es el tamaño de letra equivalente. Se lee «Hogarín» con el lector de pantalla.
 */
export function Wordmark({ size = 28, color = colors.ink }: { size?: number; color?: string }) {
  const height = size * WORDMARK_HEIGHT_PER_EM;
  return (
    <View accessible accessibilityRole="text" accessibilityLabel="Hogarín">
      <SvgXml xml={wordmarkSvg(color)} width={height * WORDMARK_RATIO} height={height} />
    </View>
  );
}

/** Logo completo en horizontal: símbolo y nombre. */
export function Logo({ size = 28, color }: { size?: number; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }}>
      <LogoMark size={size * 1.4} color={color ?? colors.primary} />
      <Wordmark size={size} color={color ?? colors.ink} />
    </View>
  );
}
