import { Text, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { logoStrokeFor, logoSvg } from '@/domain/logo';

import { colors, fonts } from './theme';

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
 * El nombre con el ✓ como tilde de la í (0.74, LG3 «W4»): «Hogar» + una ı sin punto con el ✓
 * encima + «n». Se lee «Hogarín» con el lector de pantalla.
 */
export function Wordmark({ size = 28, color = colors.ink }: { size?: number; color?: string }) {
  const tick = size * 0.5;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel="Hogarín"
      style={{ flexDirection: 'row', alignItems: 'flex-end' }}
    >
      <Text style={{ fontFamily: fonts.display, fontSize: size, color, includeFontPadding: false }}>
        Hogar
      </Text>
      <View>
        <Text
          style={{ fontFamily: fonts.display, fontSize: size, color, includeFontPadding: false }}
        >
          ı
        </Text>
        <Svg
          width={tick}
          height={tick * 0.6}
          viewBox="0 0 20 12"
          style={{ position: 'absolute', top: size * 0.02, left: '50%', marginLeft: -tick / 2 }}
        >
          <Path
            d="M3 7 L8 11 L18 1"
            stroke={color}
            strokeWidth={3.6}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <Text style={{ fontFamily: fonts.display, fontSize: size, color, includeFontPadding: false }}>
        n
      </Text>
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
