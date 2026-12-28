/**
 * Aviso en memoria de cambios en el temporizador.
 *
 * Las consultas «en vivo» dependen de los avisos de cambio de SQLite, y SQLite no avisa
 * de algunos borrados (p. ej. `DELETE` sin `WHERE`). El temporizador se ve a la vez en
 * su pantalla, en Hoy y en la notificación, así que cada cambio se anuncia aquí
 * explícitamente y todas las vistas leen el mismo estado.
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let version = 0;

export function notifyTimerChanged() {
  version++;
  listeners.forEach((l) => l());
}

export function subscribeTimer(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function timerVersion() {
  return version;
}
