/**
 * Menú del botón flotante de Hoy (0.38, propuesta 23 del benchmark): Hogarín sustituye al +
 * y, al tocarla, despliega los atajos hacia arriba. Qué opciones salen, sin base de datos.
 */

export type FabAction = 'new' | 'extra' | 'urgent' | 'routine' | 'timer' | 'ask' | 'report';

export type FabItem = { key: FabAction; label: string; hint?: string };

/**
 * Opciones de abajo arriba: «Nueva tarea» la primera, la más cerca del dedo, para que crear
 * siga a dos toques. «Hacer lo urgente» y «Empezar una rutina» solo si hay algo que hacer.
 */
export function fabItems(input: {
  /** Habitaciones con algo vencido o para hoy sin hacer. */
  urgentRooms: number;
  urgentTasks: number;
  /** Rutinas de hoy con tareas pendientes. */
  routinesToday: number;
  /** Hay un temporizador en marcha (o en pausa). */
  timerRunning: boolean;
}): FabItem[] {
  const items: FabItem[] = [
    { key: 'new', label: 'Nueva tarea' },
    // Lo que no se ve (0.99, QE1): algo hecho que no era una tarea.
    { key: 'extra', label: 'Ya lo hice', hint: 'algo que no era una tarea' },
  ];
  if (input.urgentTasks > 0) {
    items.push({
      key: 'urgent',
      label: 'Hacer lo urgente',
      hint:
        input.urgentRooms === 1
          ? `${input.urgentTasks} ${input.urgentTasks === 1 ? 'tarea' : 'tareas'}`
          : `${input.urgentRooms} habitaciones`,
    });
  }
  if (input.routinesToday > 0) {
    items.push({
      key: 'routine',
      label: 'Empezar una rutina',
      hint: input.routinesToday > 1 ? `${input.routinesToday} hoy` : undefined,
    });
  }
  items.push({ key: 'timer', label: input.timerRunning ? 'Ver el temporizador' : 'Cronometrar' });
  items.push({ key: 'ask', label: 'Pregúntale a Hogarín' });
  // Reportar un error (0.100, RE1): lo último, lejos del dedo.
  items.push({ key: 'report', label: 'Reportar un error', hint: 'algo no va bien' });
  return items;
}
