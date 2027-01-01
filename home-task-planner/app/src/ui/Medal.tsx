import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Tier } from '@/domain/challenges';

import { ACHIEVEMENT_ICONS } from './achievementIcons';
import { TIER_COLOR, TIER_DEEP } from './trophies';
import { colors } from './theme';

/**
 * Medalla de un logro (0.107, lienzo de UX 52.1): de platino con brillo cuando hay algún nivel,
 * gris si aún no. Alrededor, un anillo con lo que falta para el siguiente nivel. Decorativa:
 * quien la usa dice el nivel en su etiqueta de accesibilidad.
 */
export function Medal({
  familyId,
  on,
  progress,
  size = 64,
  tier = 'platino',
}: {
  familyId: string;
  on: boolean;
  /** 0–1 hacia el siguiente nivel; null si están todos. */
  progress: number | null;
  size?: number;
  tier?: Tier;
}) {
  const stroke = Math.max(3, size * 0.07);
  const mid = size / 2;
  const ringR = mid - stroke / 2;
  const c = 2 * Math.PI * ringR;
  const inner = progress === null ? mid - 2 : ringR - stroke - 2;
  const fill = on ? TIER_COLOR[tier] : colors.track;
  const deep = on ? TIER_DEEP[tier] : colors.control;
  const icon = ACHIEVEMENT_ICONS[familyId] ?? 'star';
  const p = progress === null ? 1 : Math.min(Math.max(progress, 0), 1);
  return (
    <View style={{ width: size, height: size }} accessible={false}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {progress !== null && (
          <>
            <Circle
              cx={mid}
              cy={mid}
              r={ringR}
              stroke={colors.track}
              strokeWidth={stroke}
              fill="none"
            />
            {p > 0 && (
              <Circle
                cx={mid}
                cy={mid}
                r={ringR}
                stroke={TIER_COLOR[tier]}
                strokeWidth={stroke}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${c * p} ${c}`}
                transform={`rotate(-90 ${mid} ${mid})`}
              />
            )}
          </>
        )}
        <Circle cx={mid} cy={mid} r={inner} fill={fill} stroke={deep} strokeWidth={2} />
        {on && (
          // Brillo del metal, arriba a la izquierda.
          <Path
            d={`M ${mid - inner * 0.62} ${mid - inner * 0.1} A ${inner * 0.66} ${inner * 0.66} 0 0 1 ${mid - inner * 0.05} ${mid - inner * 0.66}`}
            stroke="#FFFFFF"
            strokeOpacity={0.7}
            strokeWidth={Math.max(2, inner * 0.14)}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={inner * 0.95} color={deep} />
      </View>
    </View>
  );
}

/** Trofeo de la vitrina: copa en su metal con contorno. */
export function TrophyCup({ tier, size = 34, dim }: { tier: Tier; size?: number; dim?: boolean }) {
  const fill = dim ? colors.track : TIER_COLOR[tier];
  const deep = dim ? colors.control : TIER_DEEP[tier];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d="M7 5 H4 C4 8 5.2 9.6 7.3 10 M17 5 H20 C20 8 18.8 9.6 16.7 10 M12 14 V18"
        fill="none"
        stroke={deep}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Path
        d="M7 3 H17 V9 C17 12 14.8 14 12 14 C9.2 14 7 12 7 9 Z M8 21 H16 L15 18 H9 Z"
        fill={fill}
        stroke={deep}
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {!dim && (
        <Path
          d="M9.3 5.2 V8.6"
          stroke="#FFFFFF"
          strokeOpacity={0.75}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
}
