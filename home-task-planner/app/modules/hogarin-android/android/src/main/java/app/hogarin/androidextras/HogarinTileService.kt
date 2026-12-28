package app.hogarin.androidextras

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * Ficha «Hogarín» de los Ajustes rápidos (0.73, lienzo 11.3): dice cuántas quedan hoy y,
 * al tocarla, abre la hoja de apuntar o añadir (hogarin://ficha). Con el móvil bloqueado,
 * Android pide desbloquear antes.
 */
class HogarinTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    val tile = qsTile ?: return
    tile.state = Tile.STATE_ACTIVE
    tile.label = "Hogarín"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.subtitle = subtitle(this)
    }
    tile.updateTile()
  }

  override fun onClick() {
    super.onClick()
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("hogarin://ficha")).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    val open = Runnable {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        val pending = PendingIntent.getActivity(
          this,
          0,
          intent,
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        startActivityAndCollapse(pending)
      } else {
        @Suppress("DEPRECATION")
        startActivityAndCollapse(intent)
      }
    }
    if (isLocked) unlockAndRun(open) else open.run()
  }

  companion object {
    private const val PREFS = "hogarin_tile"
    private const val KEY = "subtitle"
    private const val DEFAULT = "Apuntar o añadir"

    fun subtitle(context: Context): String =
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, DEFAULT) ?: DEFAULT

    fun saveSubtitle(context: Context, text: String) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY, text.take(40))
        .apply()
    }

    fun refresh(context: Context) {
      TileService.requestListeningState(
        context,
        ComponentName(context, HogarinTileService::class.java)
      )
    }
  }
}
