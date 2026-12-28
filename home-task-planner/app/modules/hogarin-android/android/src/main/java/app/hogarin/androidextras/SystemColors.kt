package app.hogarin.androidextras

import android.content.Context
import android.os.Build
import android.annotation.TargetApi

/** Tonos de color dinámico del sistema (Material You) como «#RRGGBB». */
object SystemColors {
  @TargetApi(Build.VERSION_CODES.S)
  fun read(context: Context): Map<String, String> {
    val ids = mapOf(
      "a1_50" to android.R.color.system_accent1_50,
      "a1_100" to android.R.color.system_accent1_100,
      "a1_200" to android.R.color.system_accent1_200,
      "a1_300" to android.R.color.system_accent1_300,
      "a1_400" to android.R.color.system_accent1_400,
      "a1_500" to android.R.color.system_accent1_500,
      "a1_600" to android.R.color.system_accent1_600,
      "a1_700" to android.R.color.system_accent1_700,
      "a1_800" to android.R.color.system_accent1_800,
      "a1_900" to android.R.color.system_accent1_900
    )
    return ids.mapValues { (_, id) ->
      String.format("#%06X", 0xFFFFFF and context.getColor(id))
    }
  }
}
