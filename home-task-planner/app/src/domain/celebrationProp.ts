import type { MascotProp } from './mascot';

/**
 * Pose de tarea al celebrar (0.74, MS5): Hogarín sujeta el objeto de lo último hecho hoy (en el
 * orden de la lista de hechas, la última que encaje). Por el nombre de la tarea; si ninguna
 * encaja, sin objeto (brazos arriba).
 */
/**
 * Palabra entera. Se compara sin tildes (`\b` no entiende las letras acentuadas) y sin
 * lookbehind ni `\p{L}`, para no depender del motor de expresiones del móvil.
 */
const word = (alts: string) => new RegExp(`(?:^|[^a-zñ])(?:${alts})(?![a-zñ])`);
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/n\u0303/g, 'ñ')
    .replace(/[\u0300-\u036f]/g, '');

const RULES: [RegExp, MascotProp][] = [
  // Antes que «fregar» (platos): el suelo es de escoba.
  [word('barrer|aspirar|mopa|suelos?|polvo|escoba'), 'broom'],
  [word('regar|plantas?|jardin|cesped|huerto|macetas?'), 'wateringCan'],
  [word('cocinar|comidas?|cenas?|desayunos?|menu|horno|guisar|preparar'), 'chefHat'],
  [word('fregar|platos|lavavajillas|vajilla|banos?|baños?|inodoro|vater|ducha|bañera'), 'gloves'],
  [word('lavadoras?|colada|tender|ropa|planchar|doblar|secadora'), 'basket'],
];

export function propForTask(title: string): MascotProp | null {
  const t = plain(title);
  for (const [re, prop] of RULES) if (re.test(t)) return prop;
  return null;
}

export function celebrationProp(done: { title: string }[]): MascotProp | null {
  for (let i = done.length - 1; i >= 0; i--) {
    const prop = propForTask(done[i].title);
    if (prop) return prop;
  }
  return null;
}
