import { useState } from 'react';

import { useMembers } from '@/db/hooks';
import { isShoppingTask } from '@/domain/shopping';

import { CostSheet, type Cost } from './CostSheet';

type Pending = {
  title: string;
  payer: string;
  initialCents?: number | null;
  initialSplit?: string | null;
  saveLabel?: string;
  run: (cost: Cost) => void;
};

/**
 * Al marcar como hecha una tarea de compra, pide antes lo que costó (HU6.8).
 * `confirm(task, payer, run)`: si es de compra abre la hoja y llama a `run` con el coste al
 * guardar (cancelar no la marca); si no, llama a `run(null)` al momento.
 */
export function useCostPrompt() {
  const members = useMembers();
  const [pending, setPending] = useState<Pending | null>(null);
  const confirm = (task: { title: string }, payer: string, run: (cost: Cost | null) => void) => {
    if (!isShoppingTask(task.title)) return run(null);
    setPending({ title: task.title, payer, run, saveLabel: 'Hecha' });
  };
  /** Abre la hoja siempre (p. ej. para apuntar o corregir el coste de una compra ya hecha). */
  const ask = (options: Omit<Pending, 'run'>, run: (cost: Cost) => void) =>
    setPending({ ...options, run });
  const sheet = (
    <CostSheet
      title={pending?.title ?? null}
      members={members.map((m) => ({ id: m.id, name: m.name }))}
      payer={pending?.payer ?? ''}
      initialCents={pending?.initialCents}
      initialSplit={pending?.initialSplit}
      saveLabel={pending?.saveLabel ?? 'Guardar'}
      onSave={(cost) => {
        const run = pending?.run;
        setPending(null);
        run?.(cost);
      }}
      onClose={() => setPending(null)}
    />
  );
  return { confirm, ask, sheet };
}
