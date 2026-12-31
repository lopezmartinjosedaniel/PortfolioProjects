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
  setLauncherIcon?(name: string): void;
  setWidgetPreview?(widget: string, base64Png: string): boolean;
  removeWidgetPreview?(widget: string): boolean;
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

/** ¿Puede cambiar el icono de la app? (0.101, IC1): solo con el módulo nativo de esta versión. */
export function canSetLauncherIcon(): boolean {
  try {
    return typeof native()?.setLauncherIcon === 'function';
  } catch {
    return false;
  }
}

/**
 * Pide el icono de la app (0.101, IC1): «default» o el nombre de un disfraz. Android lo cambia
 * al salir de la app, para no cerrarla mientras se usa.
 */
export function setLauncherIcon(name: string) {
  try {
    native()?.setLauncherIcon?.(name);
  } catch {
    // Si no se puede, el icono se queda como estaba.
  }
}

/**
 * Previsualización de un widget en el lanzador (0.105.1, Android 15+). Devuelve false solo si
 * Android la rechaza por cambiarla demasiado a menudo; sin módulo o en Android antiguo, true
 * (no hay nada que hacer y se queda la imagen fija).
 */
export function setWidgetPreview(widget: string, base64Png: string): boolean {
  try {
    return native()?.setWidgetPreview?.(widget, base64Png) ?? true;
  } catch {
    return true;
  }
}

/** Vuelve a la previsualización fija del widget (la de app.json). */
export function removeWidgetPreview(widget: string): boolean {
  try {
    return native()?.removeWidgetPreview?.(widget) ?? true;
  } catch {
    return true;
  }
}
