import { useState } from 'react';

import { db } from '@/db/client';
import { useJointAccounts, useMe } from '@/db/hooks';
import {
  addJointAccount,
  canEditJointAccount,
  lastPayerKeys,
  rememberPayerKeys,
} from '@/db/jointAccounts';
import { parsePaidSplit } from '@/domain/expenses';
import { initialPayerState, isUsable, type PayerState } from '@/domain/jointAccounts';

/**
 * Lo que necesita «¿Quién pagó?» (lienzo 40): cuentas conjuntas que se pueden usar, estado
 * inicial (lo guardado o, si es nuevo, lo último de este móvil) y crear una cuenta al vuelo.
 */
export function usePayers(opts: {
  payer: string;
  /** Lo guardado («id:céntimos,…»), si ya había varias personas. */
  split?: string | null;
  /** Nuevo: propone lo último que se eligió en este móvil (CC7). */
  isNew: boolean;
  members: { id: string; name: string }[];
}) {
  const me = useMe();
  const all = useJointAccounts();
  const active = new Set(opts.members.map((m) => m.id));
  const accounts = all.filter((a) => isUsable(a, active));
  const [state, setState] = useState<PayerState>(() =>
    initialPayerState({
      payer: opts.payer,
      split: parsePaidSplit(opts.split),
      last: opts.isNew ? lastPayerKeys(db) : null,
      validKeys: new Set([
        ...opts.members.map((m) => `m:${m.id}`),
        ...accounts.map((a) => `a:${a.id}`),
      ]),
    }),
  );
  return {
    state,
    setState,
    accounts,
    onCreateAccount: (memberIds: string[], name: string) =>
      addJointAccount(db, { name, memberIds, percents: null }, new Date()),
    canCreate: (memberIds: string[]) => canEditJointAccount(db, me?.id ?? null, { memberIds }),
    remember: () => rememberPayerKeys(db, state.keys),
  };
}
