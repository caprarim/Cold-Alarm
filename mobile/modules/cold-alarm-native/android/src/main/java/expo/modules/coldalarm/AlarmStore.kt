package expo.modules.coldalarm

import android.content.Context
import org.json.JSONObject

/** SharedPreferences-backed store of scheduled alarms, keyed by id. */
object AlarmStore {
  private const val PREFS = "cold_alarm_store"
  private const val KEY = "alarms"

  @Synchronized
  fun all(context: Context): MutableMap<String, AlarmSpec> {
    val out = mutableMapOf<String, AlarmSpec>()
    val raw = prefs(context).getString(KEY, "{}") ?: "{}"
    try {
      val obj = JSONObject(raw)
      for (key in obj.keys()) {
        AlarmSpec.fromJsonString(obj.getJSONObject(key).toString())?.let { out[key] = it }
      }
    } catch (_: Exception) {
    }
    return out
  }

  @Synchronized
  fun get(context: Context, id: String): AlarmSpec? = all(context)[id]

  @Synchronized
  fun put(context: Context, spec: AlarmSpec) {
    val map = all(context)
    map[spec.id] = spec
    write(context, map)
  }

  @Synchronized
  fun remove(context: Context, id: String) {
    val map = all(context)
    map.remove(id)
    write(context, map)
  }

  @Synchronized
  fun clear(context: Context) {
    write(context, emptyMap())
  }

  private fun write(context: Context, map: Map<String, AlarmSpec>) {
    val obj = JSONObject()
    for ((id, spec) in map) obj.put(id, spec.toJson())
    prefs(context).edit().putString(KEY, obj.toString()).apply()
  }

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
