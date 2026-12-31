package app.hogarin.androidextras

import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Context
import android.graphics.drawable.Icon
import android.os.Build
import android.os.PowerManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Módulo propio de Hogarín (0.73, lienzo 11.3 y 11.4):
 * - systemColors(): tonos de Material You del móvil (Android 12+), o null;
 * - setTileText(texto): lo que dice la ficha de Ajustes rápidos («Quedan 3 hoy»);
 * - requestAddTile(): pide a Android 13+ que ofrezca añadir la ficha;
 * - powerSaveMode(): si el ahorro de batería está activo (0.75: Hogarín deja de «respirar»);
 * - setLauncherIcon(nombre): icono de la app en fiestas (0.101, IC1). Se guarda y se aplica al
 *   salir de la app ([LauncherIcon]), porque cambiar de alias puede cerrar la actividad;
 * - setWidgetPreview(widget, png) / removeWidgetPreview(widget): previsualización de fiesta de
 *   un widget en el lanzador (0.105.1, Android 15+, [WidgetPreview]).
 */
class HogarinAndroidModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("HogarinAndroid")

    Function("systemColors") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
        return@Function null
      }
      SystemColors.read(context)
    }

    Function("powerSaveMode") {
      val manager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      manager?.isPowerSaveMode ?: false
    }

    Function("setLauncherIcon") { name: String ->
      LauncherIcon.request(context, name)
    }

    OnActivityEntersBackground {
      appContext.reactContext?.let { LauncherIcon.applyPending(it) }
    }

    Function("setWidgetPreview") { widget: String, base64Png: String ->
      WidgetPreview.set(context, widget, base64Png)
    }

    Function("removeWidgetPreview") { widget: String ->
      WidgetPreview.remove(context, widget)
    }

    Function("setTileText") { text: String ->
      HogarinTileService.saveSubtitle(context, text)
      HogarinTileService.refresh(context)
    }

    AsyncFunction("requestAddTile") { promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
        promise.resolve("unsupported")
        return@AsyncFunction
      }
      val manager = context.getSystemService(StatusBarManager::class.java)
      if (manager == null) {
        promise.resolve("unsupported")
        return@AsyncFunction
      }
      manager.requestAddTileService(
        ComponentName(context, HogarinTileService::class.java),
        "Hogarín",
        Icon.createWithResource(context, R.drawable.hogarin_tile),
        context.mainExecutor
      ) { result ->
        promise.resolve(
          when (result) {
            StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED -> "added"
            StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> "already"
            else -> "dismissed"
          }
        )
      }
    }
  }
}
