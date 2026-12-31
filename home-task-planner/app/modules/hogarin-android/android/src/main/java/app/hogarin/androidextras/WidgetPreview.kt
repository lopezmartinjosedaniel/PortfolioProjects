package app.hogarin.androidextras

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.content.Context
import android.graphics.BitmapFactory
import android.os.Build
import android.util.Base64
import android.util.Log
import android.widget.RemoteViews

/**
 * Previsualización de los widgets en el lanzador (0.105.1). Android 15 deja que la app cambie la
 * imagen que se ve al elegir un widget; en fiestas se pone la del widget disfrazado y al acabar
 * se quita (vuelve la imagen fija de app.json). Antes de Android 15 no hace nada.
 *
 * Los widgets son los receptores que genera react-native-android-widget: `<paquete>.widget.<Nombre>`.
 * Devuelve false solo si Android rechaza el cambio (lo limita a unas pocas veces por hora).
 */
object WidgetPreview {
  private const val TAG = "HogarinWidgetPreview"
  /** Una imagen de previsualización razonable no pasa de esto (evita decodificar algo enorme). */
  private const val MAX_BYTES = 4 * 1024 * 1024

  private fun provider(context: Context, widget: String): ComponentName? {
    if (!widget.matches(Regex("^[A-Za-z][A-Za-z0-9_]{0,40}$"))) return null
    return ComponentName(context.packageName, "${context.packageName}.widget.$widget")
  }

  fun set(context: Context, widget: String, base64Png: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return true
    val component = provider(context, widget) ?: return true
    return try {
      val bytes = Base64.decode(base64Png, Base64.DEFAULT)
      if (bytes.size > MAX_BYTES) return true
      val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return true
      val views = RemoteViews(context.packageName, R.layout.hogarin_widget_preview)
      views.setImageViewBitmap(R.id.hogarin_widget_preview_image, bitmap)
      AppWidgetManager.getInstance(context).setWidgetPreview(
        component,
        AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN,
        views
      )
    } catch (e: Exception) {
      Log.w(TAG, "No se pudo poner la previsualización", e)
      true
    }
  }

  fun remove(context: Context, widget: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return true
    val component = provider(context, widget) ?: return true
    return try {
      AppWidgetManager.getInstance(context).removeWidgetPreview(
        component,
        AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN
      )
      true
    } catch (e: Exception) {
      Log.w(TAG, "No se pudo quitar la previsualización", e)
      true
    }
  }
}
