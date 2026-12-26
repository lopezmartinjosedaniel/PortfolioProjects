import { requireOptionalNativeModule } from 'expo';

/**
 * Módulo nativo propio (modules/hogarin-android, 0.73). Fuera de Android, en las pruebas o si
 * falla, todo devuelve «no disponible» y la app sigue como siempre.
 */
type Native = {
  systemColors(): Record<string, string> | null;
  setTileText(text: string): void;
  requestAddTile(): Promise<TileRequest>;
  powerSaveMode?(): boolean;
};
export type TileRequest = 'added' | 'already' | 'dismissed' | 'unsupported';

let cached: Native | null | undefined;
function native(): Native | null {
  if (cached === undefined) {
    try {
      cached = requireOptionalNativeModule<Native>('HogarinAndroid');
    } catch {
      cached = null;
    }
  }
  return cached;
}

/** Tonos de Material You del móvil (Android 12+), o null. */
export function systemColors(): Record<string, string> | null {
  try {
    return native()?.systemColors() ?? null;
  } catch {
    return null;
  }
}

/** Lo que dice la ficha de Ajustes rápidos. */
export function setTileText(text: string) {
  try {
    native()?.setTileText(text);
  } catch {
    // La ficha es lo último que puede fallar.
  }
}

/** Pide a Android 13+ que ofrezca añadir la ficha; antes no se puede. */
export async function requestAddTile(): Promise<TileRequest> {
  try {
    return (await native()?.requestAddTile()) ?? 'unsupported';
  } catch {
    return 'unsupported';
  }
}

/** ¿Está activo el ahorro de batería? (0.75). Sin el módulo, no. */
export function powerSaveMode(): boolean {
  try {
    return native()?.powerSaveMode?.() ?? false;
  } catch {
    return false;
  }
}
