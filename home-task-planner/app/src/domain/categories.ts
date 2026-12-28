/**
 * Tipo de tarea (0.84, lienzo de UX 23, RA5): para filtrar en Hoy y Tareas y para que el
 * reparto junte lo parecido. Se pone solo por el título y se puede cambiar en la ficha.
 */
export type TaskCategory =
  'limpieza' | 'cocina' | 'ropa' | 'orden' | 'compras' | 'exterior' | 'mascotas' | 'mantenimiento';

export const CATEGORIES: { id: TaskCategory; label: string; emoji: string }[] = [
  { id: 'limpieza', label: 'Limpieza', emoji: '🧽' },
  { id: 'cocina', label: 'Cocina', emoji: '🍳' },
  { id: 'ropa', label: 'Ropa', emoji: '👕' },
  { id: 'orden', label: 'Orden', emoji: '🧺' },
  { id: 'compras', label: 'Compras', emoji: '🛒' },
  { id: 'exterior', label: 'Exterior y plantas', emoji: '🌿' },
  { id: 'mascotas', label: 'Mascotas', emoji: '🐾' },
  { id: 'mantenimiento', label: 'Mantenimiento', emoji: '🔧' },
];

export const isCategory = (v: unknown): v is TaskCategory =>
  typeof v === 'string' && CATEGORIES.some((c) => c.id === v);

export const categoryLabel = (c: TaskCategory) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

/** Palabras de cada tipo, en orden: gana el primer tipo que coincida. */
const RULES: [TaskCategory, RegExp][] = [
  [
    'mascotas',
    /\b(perr[oa]s?|gat[oa]s?|mascotas?|arenero|pienso|pasear al|acuario|pecera|jaula)\b/,
  ],
  [
    'ropa',
    /\b(lavadoras?|ropa|tender|planchar?|plancha|sábanas|toallas|secadora|calcetines|doblar)\b/,
  ],
  ['compras', /\b(compra[rs]?|supermercado|mercado|lista de la compra|recados?)\b/],
  [
    'cocina',
    /\b(platos|cocinar|comida|cena|desayuno|lavavajillas|encimera|nevera|frigorífico|horno|microondas|vitrocerámica|fogones|tupper|menú)\b/,
  ],
  ['exterior', /\b(plantas?|regar|jardín|terraza|balcón|césped|patio|piscina|macetas?)\b/],
  [
    'mantenimiento',
    /\b(cambiar la bombilla|bombillas?|filtros?|arreglar|reparar|pilas|caldera|aire acondicionado|purgar|revisar|itv|coche|facturas?|papeles|seguro)\b/,
  ],
  [
    'orden',
    /\b(ordenar|recoger|hacer la cama|zapatero|armario|cajones|juguetes|papelera|basura|reciclaje|reciclar)\b/,
  ],
  [
    'limpieza',
    /\b(limpiar|fregar|fregona|barrer|aspirar|polvo|baño|espejo|cristales|ventanas|suelo|desinfectar|wc|váter|ducha)\b/,
  ],
];

/** Tipo que corresponde a un título; null si no se reconoce. */
export function guessCategory(title: string): TaskCategory | null {
  const t = title.toLocaleLowerCase('es-ES');
  for (const [cat, re] of RULES) if (re.test(t)) return cat;
  return null;
}
