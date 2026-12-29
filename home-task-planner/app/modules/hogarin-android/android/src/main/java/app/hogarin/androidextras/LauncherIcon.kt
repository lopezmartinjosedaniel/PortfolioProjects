package app.hogarin.androidextras

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/**
 * Icono de la app en fiestas (0.101, lienzo de UX 36, IC1 A). El plugin withFestiveIcons crea un
 * alias de MainActivity por icono («HogarinIcon_default», «HogarinIcon_christmas»…). Aquí se
 * guarda el que toca y, al salir de la app, se activa ese alias y se desactivan los demás.
 */
object LauncherIcon {
  private const val PREFS = "hogarin_icon"
  private const val KEY = "pending"
  private const val PREFIX = ".HogarinIcon_"
  private val NAME = Regex("^[A-Za-z]{1,32}$")

  fun request(context: Context, name: String) {
    if (!NAME.matches(name)) return
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, name).apply()
  }

  fun applyPending(context: Context) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val wanted = prefs.getString(KEY, null) ?: return
    try {
      val aliases = aliases(context)
      val target = aliases.firstOrNull { it.endsWith(PREFIX + wanted) }
        ?: aliases.firstOrNull { it.endsWith(PREFIX + "default") }
        ?: return
      val pm = context.packageManager
      // Primero el nuevo, luego los demás: nunca se queda sin icono.
      setEnabled(pm, context, target, true)
      for (alias in aliases) {
        if (alias != target) setEnabled(pm, context, alias, false)
      }
      prefs.edit().remove(KEY).apply()
    } catch (e: Exception) {
      // Si el lanzador no lo permite, el icono se queda como estaba.
    }
  }

  private fun aliases(context: Context): List<String> {
    val pm = context.packageManager
    val flags = PackageManager.GET_ACTIVITIES or PackageManager.MATCH_DISABLED_COMPONENTS
    val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      pm.getPackageInfo(context.packageName, PackageManager.PackageInfoFlags.of(flags.toLong()))
    } else {
      @Suppress("DEPRECATION")
      pm.getPackageInfo(context.packageName, flags)
    }
    return info.activities?.map { it.name }?.filter { it.contains(PREFIX) } ?: emptyList()
  }

  private fun setEnabled(pm: PackageManager, context: Context, cls: String, on: Boolean) {
    val component = ComponentName(context.packageName, cls)
    val state = if (on) {
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED
    } else {
      PackageManager.COMPONENT_ENABLED_STATE_DISABLED
    }
    if (pm.getComponentEnabledSetting(component) == state) return
    pm.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
  }
}
