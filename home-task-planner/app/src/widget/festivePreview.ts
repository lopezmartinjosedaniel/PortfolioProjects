import { TurboModuleRegistry } from 'react-native';
import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import type { WidgetData, WidgetItem } from '@/db/widgetData';
import type { Costume } from '@/domain/festive';
import type { MascotColor } from '@/domain/mascot';
import { removeWidgetPreview, setWidgetPreview } from '@/lib/androidExtras';

import { renderFor, WIDGET_NAMES } from './render';
import { STREAK_WIDGET, TIME_WIDGET } from './StatWidgets';

/**
 * Previsualización de los widgets en fiestas (0.105.1). La que enseña el lanzador al elegir un
 * widget es una imagen fija (assets/widget-*.png); en Android 15+ la app puede cambiarla. En una
 * fiesta se dibuja cada widget con datos de ejemplo (como las imágenes fijas) y el disfraz, la
 * guirnalda y el saludo del día; al acabar la fiesta se vuelve a la imagen fija.
 */

/** Tamaño de cada previsualización (dp), el de las imágenes fijas a la mitad. */
export const PREVIEW_SIZE: Record<string, { width: number; height: number }> = {
  Hoy: { width: 320, height: 180 },
  [STREAK_WIDGET]: { width: 150, height: 100 },
  [TIME_WIDGET]: { width: 225, height: 100 },
};

const sample = (over: Partial<WidgetItem>): WidgetItem => ({
  id: 'ejemplo',
  title: 'Fregar los platos',
  roomName: 'Cocina',
  overdueDays: 0,
  status: 'pending',
  completionId: null,
  shopping: false,
  purchase: false,
  waiting: false,
  ...over,
});

/** Los datos de ejemplo de las imágenes fijas, con la fiesta de hoy. */
export function previewData(
  name: string,
  costume: Costume,
  greeting: string | null,
  color: MascotColor | undefined,
): WidgetData {
  const pending =
    name === STREAK_WIDGET
      ? []
      : [
          sample({ id: 'p1' }),
          sample({ id: 'p2', title: 'Poner la lavadora', roomName: 'Lavadero' }),
          sample({ id: 'p3', title: 'Regar las plantas', roomName: 'Salón' }),
          sample({ id: 'p4', title: 'Barrer', roomName: 'Pasillo' }),
        ];
  return {
    kind: 'ready',
    costume,
    greeting,
    color,
    mascot: name === STREAK_WIDGET ? 'celebrate' : 'happy',
    pending,
    done: name === STREAK_WIDGET ? [sample({ id: 'd1', status: 'done' })] : [],
    vacation: false,
    streak: 12,
    pendingMinutes: 75,
    doneMinutes: 35,
  };
}

/** Clave de lo que enseña la previsualización: sin fiesta, la imagen fija. */
export function previewKey(data: WidgetData): string {
  return data.costume ? `${data.costume}|${data.color ?? ''}` : 'fija';
}

type Preview = { base64Image: string };
type Renderer = { createPreview(config: object, w: number, h: number): Promise<Preview> };

/** Lo que se dejó puesto (local): sin nada guardado, la imagen fija. */
export const PREVIEW_KEY = 'widget_preview';

/**
 * Pone o quita la previsualización de fiesta si ha cambiado desde la última vez. Android limita
 * cuántas veces se puede cambiar; si lo rechaza, se reintenta en el siguiente dibujo.
 */
export async function syncWidgetPreviews(data: WidgetData): Promise<void> {
  const key = previewKey(data);
  try {
    if (key === (getLocal(db, PREVIEW_KEY) ?? 'fija')) return;
    let ok = true;
    if (!data.costume) {
      for (const name of WIDGET_NAMES) ok = removeWidgetPreview(name) && ok;
    } else {
      const renderer = TurboModuleRegistry.get('AndroidWidget') as unknown as Renderer | null;
      if (!renderer) return;
      const trees = WIDGET_NAMES.map((name) => {
        const size = PREVIEW_SIZE[name];
        const greeting = data.kind === 'ready' ? (data.greeting ?? null) : null;
        const sampleData = previewData(name, data.costume as Costume, greeting, data.color);
        // Siempre en claro, como las imágenes fijas.
        return { name, size, tree: buildWidgetTree(renderFor(name, sampleData, size, 'light')) };
      });
      for (const { name, size, tree } of trees) {
        const image = await renderer.createPreview(tree, size.width, size.height);
        ok = setWidgetPreview(name, image.base64Image) && ok;
      }
    }
    if (ok) setLocal(db, PREVIEW_KEY, key === 'fija' ? null : key);
  } catch (e) {
    console.warn('[widget] no se pudo cambiar la previsualización', e);
  }
}
