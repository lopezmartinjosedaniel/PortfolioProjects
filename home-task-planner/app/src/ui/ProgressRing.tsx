import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from './theme';

/**
 * Anillo de progreso con el porcentaje dentro (0.57): Habitaciones. Decorativo: quien lo usa
 * dice el porcentaje en su etiqueta de accesibilidad.
 */
export function ProgressRing({
  value,
  color,
  size = 56,
  stroke = 7,
}: {
  value: number;
  color: string;
  size?: number;
  stroke?: number;
}) {
  const v = Math.min(Math.max(value, 0), 1);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} accessible={false}>
      <Circle cx={mid} cy={mid} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
      {v > 0 && (
        <Circle
          cx={mid}
          cy={mid}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c * v} ${c}`}
          transform={`rotate(-90 ${mid} ${mid})`}
        />
      )}
      <SvgText
        x={mid}
        y={mid + size * 0.09}
        textAnchor="middle"
        fontSize={size * 0.25}
        fontFamily={fonts.display}
        fill={colors.ink}
      >
        {`${Math.round(v * 100)}%`}
      </SvgText>
    </Svg>
  );
}
