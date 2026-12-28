import { explainError } from '@/sync/errors';
import { useSyncStatus } from '@/sync/manager';

import { ErrorCard } from './ErrorCard';

/**
 * En Hoy: si este móvil perdió el acceso al hogar (reinstalación sin copia del código, o
 * recuperado en otro móvil), lo dice arriba con el botón para recuperarlo.
 */
export function LostAccessCard() {
  const sync = useSyncStatus();
  if (sync.phase !== 'error' || !sync.error) return null;
  if (explainError(sync.error).action !== 'recover') return null;
  return <ErrorCard error={sync.error} />;
}
