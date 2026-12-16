/** Quién hizo una tarea (0.37.0): textos y opciones, sin base de datos. */

export type Person = { id: string; name: string };

export const ALL_OF_US = '__todos';

/** «ti», «Luis», «ti y Luis», «Ana, Luis y Eva». */
export function doneByLabel(ids: string[], people: Person[], meId: string | null): string {
  const names = ids.map((id) =>
    id === meId ? 'ti' : (people.find((p) => p.id === id)?.name ?? 'alguien'),
  );
  // «ti» al principio suena más natural.
  names.sort((a, b) => Number(b === 'ti') - Number(a === 'ti'));
  if (names.length <= 1) return names[0] ?? 'alguien';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Opciones de la hoja «¿Quién la hizo?»: cada persona y, si hay varias, todas juntas. */
export function whoOptions(people: Person[], meId: string | null) {
  return [
    ...people.map((p) => ({ value: p.id, label: p.id === meId ? `${p.name} (tú)` : p.name })),
    ...(people.length > 1
      ? [
          {
            value: ALL_OF_US,
            label: people.length === 2 ? 'Ambos' : 'Juntos',
            hint: 'La hicisteis a la vez: cuenta entera para cada uno',
          },
        ]
      : []),
  ];
}

/** Valor marcado en la hoja según quién figura ahora. */
export function whoValue(ids: string[], people: Person[]): string {
  return ids.length > 1 && ids.length === people.length ? ALL_OF_US : (ids[0] ?? '');
}

/** Personas que corresponden a una opción. */
export function whoIds(value: string, people: Person[]): string[] {
  return value === ALL_OF_US ? people.map((p) => p.id) : [value];
}
