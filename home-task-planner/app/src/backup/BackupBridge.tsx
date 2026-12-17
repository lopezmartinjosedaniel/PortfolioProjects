import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useHousehold } from '@/db/hooks';
import { ensureRecoveryCode } from '@/lib/secrets';

import { autoBackupIfDue } from './service';

const warn = (what: string) => (error: unknown) => console.warn(`[copia] ${what}`, error);

/**
 * Crea el código de recuperación del móvil la primera vez y hace la copia diaria
 * (si está activada) al abrir la app o volver a ella.
 */
export function BackupBridge() {
  const { household } = useHousehold();
  const householdId = household?.id ?? null;

  useEffect(() => {
    if (!householdId) return;
    ensureRecoveryCode().catch(warn('no se pudo crear el código'));
    const run = () =>
      autoBackupIfDue()
        .then((error) => error && warn('copia diaria')(error))
        .catch(warn('copia diaria'));
    run();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [householdId]);

  return null;
}
