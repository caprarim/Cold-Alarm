package expo.modules.coldalarm

import org.json.JSONArray
import org.json.JSONObject

/**
 * The single serialized shape shared between JS and native. JS owns the UI copy
 * (AsyncStorage); native persists its own copy (SharedPreferences) so alarms
 * survive reboots and fire with the app killed.
 */
data class AlarmSpec(
  val id: String,
  var hour: Int,
  var minute: Int,
  var triggerAt: Long,
  var label: String,
  var sound: String,          // "default" | raw resource name
  var volume: Double,         // 0..1 of max alarm stream volume
  var gradual: Boolean,
  var vibrate: Boolean,
  var snoozeMinutes: Int,
  var snoozeLimit: Int,       // -1 unlimited, 0 disabled
  var snoozeCount: Int,
  var missionType: String,    // "none" | "math" | "photo" | "pushups"
  var missionData: String,    // opaque JSON blob owned by JS (counts, ref photo path)
  var strict: Boolean,
  var repeatDays: MutableList<Int>, // 0=Sun .. 6=Sat, empty = one-time
  var timeoutMinutes: Int
) {
  val isSnoozeInstance: Boolean get() = id.endsWith(SNOOZE_SUFFIX)
  val baseId: String get() = id.removeSuffix(SNOOZE_SUFFIX)

  fun snoozeAvailable(): Boolean =
    !strict && snoozeMinutes > 0 && (snoozeLimit < 0 || snoozeCount < snoozeLimit)

  fun toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("hour", hour)
    put("minute", minute)
    put("triggerAt", triggerAt)
    put("label", label)
    put("sound", sound)
    put("volume", volume)
    put("gradual", gradual)
    put("vibrate", vibrate)
    put("snoozeMinutes", snoozeMinutes)
    put("snoozeLimit", snoozeLimit)
    put("snoozeCount", snoozeCount)
    put("missionType", missionType)
    put("missionData", missionData)
    put("strict", strict)
    put("repeatDays", JSONArray(repeatDays))
    put("timeoutMinutes", timeoutMinutes)
  }

  companion object {
    const val SNOOZE_SUFFIX = "#snooze"

    fun fromJson(json: JSONObject): AlarmSpec {
      val days = mutableListOf<Int>()
      val arr = json.optJSONArray("repeatDays") ?: JSONArray()
      for (i in 0 until arr.length()) days.add(arr.getInt(i))
      return AlarmSpec(
        id = json.getString("id"),
        hour = json.optInt("hour", 0),
        minute = json.optInt("minute", 0),
        triggerAt = json.optLong("triggerAt", 0L),
        label = json.optString("label", ""),
        sound = json.optString("sound", "default"),
        volume = json.optDouble("volume", 0.75),
        gradual = json.optBoolean("gradual", false),
        vibrate = json.optBoolean("vibrate", true),
        snoozeMinutes = json.optInt("snoozeMinutes", 5),
        snoozeLimit = json.optInt("snoozeLimit", 3),
        snoozeCount = json.optInt("snoozeCount", 0),
        missionType = json.optString("missionType", "none"),
        missionData = json.optString("missionData", "{}"),
        strict = json.optBoolean("strict", false),
        repeatDays = days,
        timeoutMinutes = json.optInt("timeoutMinutes", 5)
      )
    }

    fun fromJsonString(raw: String): AlarmSpec? = try {
      fromJson(JSONObject(raw))
    } catch (_: Exception) {
      null
    }
  }
}
