export type Intensity = 1 | 2 | 3;

export type TaskTemplate = { title: string; frequencyDays: number; intensity: Intensity };

export type RoomType =
  'cocina' | 'bano' | 'salon' | 'dormitorio' | 'lavadero' | 'terraza' | 'entrada' | 'otra';

export type RoomTemplate = { type: RoomType; name: string; tasks: TaskTemplate[] };

/** Plantillas de tareas por tipo de habitación (nivel de exigencia «normal»). */
export const ROOM_TEMPLATES: RoomTemplate[] = [
  {
    type: 'cocina',
    name: 'Cocina',
    tasks: [
      { title: 'Fregar los platos', frequencyDays: 1, intensity: 1 },
      { title: 'Sacar la basura', frequencyDays: 2, intensity: 1 },
      { title: 'Limpiar la encimera', frequencyDays: 2, intensity: 1 },
      { title: 'Fregar el suelo', frequencyDays: 7, intensity: 2 },
      { title: 'Limpiar la nevera', frequencyDays: 30, intensity: 3 },
    ],
  },
  {
    type: 'bano',
    name: 'Baño',
    tasks: [
      { title: 'Limpiar el baño', frequencyDays: 7, intensity: 3 },
      { title: 'Cambiar las toallas', frequencyDays: 7, intensity: 1 },
      { title: 'Limpiar el espejo', frequencyDays: 7, intensity: 1 },
    ],
  },
  {
    type: 'salon',
    name: 'Salón',
    tasks: [
      { title: 'Aspirar el salón', frequencyDays: 3, intensity: 2 },
      { title: 'Quitar el polvo', frequencyDays: 7, intensity: 2 },
      { title: 'Recoger el salón', frequencyDays: 1, intensity: 1 },
    ],
  },
  {
    type: 'dormitorio',
    name: 'Dormitorio',
    tasks: [
      { title: 'Hacer la cama', frequencyDays: 1, intensity: 1 },
      { title: 'Cambiar las sábanas', frequencyDays: 14, intensity: 2 },
      { title: 'Aspirar el dormitorio', frequencyDays: 7, intensity: 2 },
    ],
  },
  {
    type: 'lavadero',
    name: 'Lavadero',
    tasks: [
      { title: 'Poner una lavadora', frequencyDays: 2, intensity: 1 },
      { title: 'Tender y recoger la ropa', frequencyDays: 2, intensity: 1 },
      { title: 'Planchar', frequencyDays: 7, intensity: 3 },
    ],
  },
  {
    type: 'terraza',
    name: 'Terraza',
    tasks: [
      { title: 'Regar las plantas', frequencyDays: 4, intensity: 1 },
      { title: 'Barrer la terraza', frequencyDays: 14, intensity: 2 },
    ],
  },
  {
    type: 'entrada',
    name: 'Entrada y pasillo',
    tasks: [
      { title: 'Ordenar el zapatero', frequencyDays: 14, intensity: 1 },
      { title: 'Pasar la fregona', frequencyDays: 7, intensity: 2 },
    ],
  },
  { type: 'otra', name: 'Otra habitación', tasks: [] },
];

export function roomTemplate(type: RoomType): RoomTemplate {
  const found = ROOM_TEMPLATES.find((t) => t.type === type);
  if (!found) throw new Error(`Tipo de habitación desconocido: ${type}`);
  return found;
}
