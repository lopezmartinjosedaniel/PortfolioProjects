/** Si el título de una tarea es de hacer la compra («Hacer la compra», «Comprar pilas»). */
export function isShoppingTask(title: string): boolean {
  return /\bcompra(r|s)?\b|supermercado|\bsúper\b/i.test(title);
}

/** Ajuste de este móvil: 'off' para no mostrar el acceso a Bring! en Hoy ni en el widget. */
export const BRING_SHORTCUT_KEY = 'bring.shortcut';
