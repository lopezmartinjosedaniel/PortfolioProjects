/** Iconos de línea (24×24) para el widget, que no puede usar la fuente de iconos de la app. */
function icon(body: string, color: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

export const stopwatchIcon = (color: string) =>
  icon(
    '<circle cx="12" cy="14" r="7"/><path d="M12 14v-3.5M10 3h4M12 3v4M18.5 7.5l1.5-1.5"/>',
    color,
  );

export const calendarIcon = (color: string) =>
  icon(
    '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    color,
  );

export const cartIcon = (color: string) =>
  icon(
    '<path d="M2.5 3.5h2.5l2.5 11.5h10.5l2-8H6.3"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    color,
  );
