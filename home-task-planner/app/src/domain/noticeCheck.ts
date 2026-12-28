/**
 * «Comprobar avisos» (0.89, lienzo de UX 26, QA2): en vez de explicar por qué un aviso puede no
 * llegar, Hogarín lo comprueba y da un botón al ajuste de Android que falla. Los pasos de la batería
 * dependen del fabricante (QA2.3).
 */
export type CheckState = 'ok' | 'warn' | 'bad';
export type CheckAction =
  'permission' | 'appSettings' | 'exact' | 'battery' | 'channels' | 'remindersOn';

export type CheckItem = {
  id: 'permission' | 'reminders' | 'exact' | 'battery' | 'channels' | 'scheduled';
  state: CheckState;
  title: string;
  body: string;
  action?: { label: string; kind: CheckAction };
};

export type CheckInput = {
  permission: 'granted' | 'denied' | 'undetermined';
  /** Se puede volver a pedir el permiso (si no, hay que ir a los ajustes de Android). */
  canAskAgain: boolean;
  /** Hay una hora por defecto: cada tarea pendiente avisa. */
  remindersOn: boolean;
  exact: boolean;
  /** Ahorro de batería activo para Hogarín; null si no se sabe. */
  batteryOptimized: boolean | null;
  /** Nombres de los canales de Hogarín apagados en Android. */
  channelsOff: string[];
  scheduled: number;
  /** Próximo aviso programado, ya en texto («hoy a las 18:00»); null si no hay. */
  next: string | null;
  brand: Brand;
};

export type Brand = 'xiaomi' | 'samsung' | 'huawei' | 'oppo' | 'other';

export const BRAND_NAMES: Record<Brand, string> = {
  xiaomi: 'Xiaomi',
  samsung: 'Samsung',
  huawei: 'Huawei',
  oppo: 'Oppo, Realme o OnePlus',
  other: 'tu móvil',
};

/** Fabricante a partir de lo que dice Android (Manufacturer o Brand). */
export function brandOf(manufacturer: string | null | undefined): Brand {
  const m = (manufacturer ?? '').toLowerCase();
  if (/xiaomi|redmi|poco/.test(m)) return 'xiaomi';
  if (/samsung/.test(m)) return 'samsung';
  if (/huawei|honor/.test(m)) return 'huawei';
  if (/oppo|realme|oneplus/.test(m)) return 'oppo';
  return 'other';
}

/** Pasos para que Android no cierre Hogarín, por fabricante. */
export const BATTERY_STEPS: Record<Brand, string[]> = {
  xiaomi: [
    'Ajustes › Aplicaciones › Hogarín › Ahorro de batería › Sin restricciones.',
    'En la misma pantalla, activa «Inicio automático».',
  ],
  samsung: [
    'Ajustes › Aplicaciones › Hogarín › Batería › Sin restricciones.',
    'Ajustes › Batería › Límites de uso en segundo plano: quita Hogarín de «Aplicaciones en suspensión».',
  ],
  huawei: [
    'Ajustes › Batería › Inicio de aplicaciones › Hogarín: desactiva «Gestionar automáticamente».',
    'Activa «Inicio automático», «Inicio secundario» y «Ejecutar en segundo plano».',
  ],
  oppo: [
    'Ajustes › Aplicaciones › Hogarín › Uso de la batería › Permitir actividad en segundo plano.',
    'Activa también «Permitir inicio automático», si aparece.',
  ],
  other: ['Ajustes › Aplicaciones › Hogarín › Batería › Sin restricciones.'],
};

export function noticeChecks(i: CheckInput): CheckItem[] {
  const items: CheckItem[] = [];
  items.push(
    i.permission === 'granted'
      ? { id: 'permission', state: 'ok', title: 'Permiso de notificaciones', body: 'Concedido' }
      : {
          id: 'permission',
          state: 'bad',
          title: 'Permiso de notificaciones',
          body: 'Sin permiso, Android no enseña ningún aviso de Hogarín.',
          action: i.canAskAgain
            ? { label: 'Permitir', kind: 'permission' }
            : { label: 'Abrir', kind: 'appSettings' },
        },
  );
  items.push(
    i.remindersOn
      ? {
          id: 'reminders',
          state: 'ok',
          title: 'Avisos de Hogarín',
          body: 'Cada tarea pendiente avisa',
        }
      : {
          id: 'reminders',
          state: 'warn',
          title: 'Avisos de Hogarín',
          body: 'Sin hora por defecto: solo avisan las tareas con hora propia y las rutinas.',
          action: { label: 'Activar', kind: 'remindersOn' },
        },
  );
  items.push(
    i.exact
      ? { id: 'exact', state: 'ok', title: 'Alarmas a la hora exacta', body: 'Permitidas' }
      : {
          id: 'exact',
          state: 'warn',
          title: 'Alarmas a la hora exacta',
          body: 'Sin ellas, los avisos pueden llegar unos minutos tarde.',
          action: { label: 'Permitir', kind: 'exact' },
        },
  );
  if (i.batteryOptimized !== null) {
    items.push(
      i.batteryOptimized
        ? {
            id: 'battery',
            state: 'bad',
            title: 'Ahorro de batería',
            body: `${i.brand === 'other' ? 'Android' : BRAND_NAMES[i.brand]} puede cerrar Hogarín y los avisos no salen con la app cerrada.`,
            action: { label: 'Arreglar', kind: 'battery' },
          }
        : {
            id: 'battery',
            state: 'ok',
            title: 'Ahorro de batería',
            body: 'Hogarín no tiene restricciones',
          },
    );
  }
  items.push(
    i.channelsOff.length === 0
      ? {
          id: 'channels',
          state: 'ok',
          title: 'Tipos de aviso',
          body: 'Todos encendidos en Android',
        }
      : {
          id: 'channels',
          state: 'warn',
          title: i.channelsOff.length === 1 ? `Canal «${i.channelsOff[0]}»` : 'Tipos de aviso',
          body:
            i.channelsOff.length === 1
              ? 'Apagado en los ajustes de Android.'
              : `Apagados en Android: ${i.channelsOff.map((c) => `«${c}»`).join(', ')}.`,
          action: { label: 'Abrir', kind: 'channels' },
        },
  );
  items.push(
    i.next
      ? {
          id: 'scheduled',
          state: 'ok',
          title: 'Próximo aviso',
          body: `${i.next} (${i.scheduled} en los próximos 7 días)`,
        }
      : {
          id: 'scheduled',
          state: 'ok',
          title: 'Próximo aviso',
          body: 'Ninguno programado en los próximos 7 días.',
        },
  );
  return items;
}

/** Lo que de verdad impide avisos (para la tarjeta de Hoy, QA2.2): permiso o batería. */
export function blockingProblems(items: CheckItem[]): CheckItem['id'][] {
  return items.filter((i) => i.state === 'bad').map((i) => i.id);
}

/** Resumen de la cabecera. */
export function checkSummary(items: CheckItem[]): string {
  const n = items.filter((i) => i.state !== 'ok').length;
  if (n === 0) return 'Todo en orden: los avisos deberían llegar.';
  return n === 1 ? '1 cosa puede impedir que lleguen.' : `${n} cosas pueden impedir que lleguen.`;
}

/** Ajuste local: problemas ya enseñados en Hoy (para no repetir la tarjeta, QA2.2). */
export const CHECK_SHOWN_KEY = 'avisos.comprobar.visto';
