/**
 * Duración típica de una tarea sin mediciones (espec. §4, 0.35.0).
 * Promedios aproximados por tipo de tarea, a partir de su nombre: orientan el orden por tiempo,
 * el reparto y el plan de la semana hasta que el cronómetro mida la duración de verdad.
 * Si el nombre no se parece a nada conocido, se usa la intensidad (10 / 25 / 45 min).
 */
import { fold } from './quickAdd';
import { defaultMinutes } from './schedule';

type Rule = { minutes: number; match: RegExp };

/** De lo más concreto a lo más general: gana la primera regla que encaja. */
export const TYPICAL_RULES: Rule[] = [
  { minutes: 15, match: /\bsabanas?\b|\bcambiar (la )?cama\b/ },
  { minutes: 3, match: /\bhacer (la |las )?camas?\b/ },
  { minutes: 3, match: /\btoallas?\b/ },
  { minutes: 5, match: /\bbasura|\breciclaje|\bcontenedor/ },
  { minutes: 15, match: /\bplatos?\b|\bvajilla|\bfregadero/ },
  { minutes: 5, match: /\blavavajillas/ },
  { minutes: 5, match: /\b(poner|meter) (una |la )?lavadora|\blavadora\b/ },
  { minutes: 5, match: /\bsecadora/ },
  { minutes: 15, match: /\btender|\brecoger (la )?ropa|\bdoblar/ },
  { minutes: 45, match: /\bplanchar|\bplancha\b/ },
  { minutes: 40, match: /\bnevera|\bfrigorifico|\bcongelador/ },
  { minutes: 30, match: /\bhorno\b/ },
  { minutes: 10, match: /\bmicroondas/ },
  { minutes: 15, match: /\bvitro|\bfogones|\bextractor|\bcampana\b/ },
  { minutes: 10, match: /\bencimera|\bmesa\b/ },
  { minutes: 5, match: /\bespejos?\b/ },
  { minutes: 30, match: /\bventanas?\b|\bcristales|\bpersianas?/ },
  { minutes: 15, match: /\binodoro|\bvater|\bwc\b/ },
  { minutes: 15, match: /\bducha|\bbanera|\bmampara/ },
  { minutes: 30, match: /\bbano\b|\baseo\b/ },
  { minutes: 20, match: /\bfregar (el )?suelo|\bfregona|\bmopa/ },
  { minutes: 20, match: /\baspirar|\baspiradora/ },
  { minutes: 15, match: /\bbarrer/ },
  { minutes: 20, match: /\bpolvo\b/ },
  { minutes: 10, match: /\brecoger|\bordenar (el )?(salon|cuarto|habitacion)/ },
  { minutes: 15, match: /\bordenar|\bzapatero|\barmario/ },
  { minutes: 10, match: /\bregar|\bplantas/ },
  { minutes: 20, match: /\bmascota|\bperro|\bpasear|\barenero|\bgato/ },
  { minutes: 45, match: /\bhacer (la )?compra|\bsupermercado|\bmercado/ },
  { minutes: 45, match: /\bcocinar|\bcomida\b|\bcena\b/ },
  { minutes: 30, match: /\bcoche\b/ },
  { minutes: 30, match: /\bjardin|\bcesped|\bpodar/ },
];

/** Minutos típicos según el nombre; null si no encaja con ninguna regla. */
export function typicalMinutesFor(title: string): number | null {
  const text = fold(title);
  return TYPICAL_RULES.find((r) => r.match.test(text))?.minutes ?? null;
}

/** Duración estimada sin mediciones: la típica de su tipo o, si no, la de su intensidad. */
export function typicalMinutes(title: string, intensity: 1 | 2 | 3): number {
  return typicalMinutesFor(title) ?? defaultMinutes(intensity);
}

/** «~15 min, aproximado» hasta que se mida; luego, medido. */
export function estimateLabel(minutes: number, measured: number, manual = false): string {
  // Puesta a mano (0.93): vale hasta la próxima vez que se cronometre o se apunte el tiempo.
  if (manual) return `~${minutes} min, puesta a mano. Se ajusta la próxima vez que lo cronometres.`;
  if (measured === 0) return `~${minutes} min, aproximado. Se ajusta cuando lo cronometres.`;
  const veces = Math.min(measured, 5);
  return `~${minutes} min, medido (mediana de ${veces === 1 ? 'una vez' : `las últimas ${veces} veces`}).`;
}
