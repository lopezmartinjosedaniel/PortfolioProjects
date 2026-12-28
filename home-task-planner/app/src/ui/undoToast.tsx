import { useEffect, useState } from 'react';

import { Snackbar } from './Snackbar';

/**
 * «Deshacer» para lo que se hace en una pantalla que se cierra (0.92, QB2): eliminar una tarea
 * o una habitación. El aviso sale encima de la pantalla a la que se vuelve y se va solo.
 */
type Undo = { message: string; onUndo: () => void };

let current: Undo | null = null;
const listeners = new Set<(u: Undo | null) => void>();
const SHOW_MS = 8000;

export function showUndo(message: string, onUndo: () => void) {
  current = { message, onUndo };
  for (const l of listeners) l(current);
}

export function clearUndo() {
  current = null;
  for (const l of listeners) l(null);
}

export function UndoHost() {
  const [undo, setUndo] = useState<Undo | null>(current);
  useEffect(() => {
    listeners.add(setUndo);
    return () => {
      listeners.delete(setUndo);
    };
  }, []);
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(clearUndo, SHOW_MS);
    return () => clearTimeout(t);
  }, [undo]);
  if (!undo) return null;
  return (
    <Snackbar
      key={undo.message}
      message={undo.message}
      action="Deshacer"
      onAction={() => {
        clearUndo();
        undo.onUndo();
      }}
    />
  );
}
