/** Saludo de la cabecera de Hoy (0.57) según la hora, con el nombre si lo hay. */
export function greeting(hour: number, name?: string | null): string {
  const base =
    hour >= 6 && hour < 14
      ? 'Buenos días'
      : hour >= 14 && hour < 21
        ? 'Buenas tardes'
        : 'Buenas noches';
  const first = name?.trim().split(/\s+/)[0];
  return first ? `¡${base}, ${first}!` : `¡${base}!`;
}
