package expo.modules.coldalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.util.Calendar

/**
 * Exact alarm scheduling. Uses AlarmManager.setAlarmClock(), which fires exactly
 * even in Doze, needs no SCHEDULE_EXACT_ALARM grant, and surfaces the alarm icon
 * in the status bar — the correct mechanism for a real alarm clock app.
 */
object Scheduler {
  const val ACTION_FIRE = "expo.modules.coldalarm.FIRE"

  fun schedule(context: Context, spec: AlarmSpec) {
    if (spec.triggerAt <= System.currentTimeMillis()) {
      spec.triggerAt = nextOccurrence(spec.hour, spec.minute, spec.repeatDays)
    }
    AlarmStore.put(context, spec)
    val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val show = PendingIntent.getActivity(
      context,
      0,
      launchIntent(context),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    am.setAlarmClock(AlarmManager.AlarmClockInfo(spec.triggerAt, show), firePendingIntent(context, spec.id))
  }

  fun cancel(context: Context, id: String) {
    val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    am.cancel(firePendingIntent(context, id))
    AlarmStore.remove(context, id)
    // A pending snoozed instance of this alarm dies with it.
    val snoozeId = id + AlarmSpec.SNOOZE_SUFFIX
    if (AlarmStore.get(context, snoozeId) != null) {
      am.cancel(firePendingIntent(context, snoozeId))
      AlarmStore.remove(context, snoozeId)
    }
  }

  fun cancelAll(context: Context) {
    for (id in AlarmStore.all(context).keys.toList()) cancel(context, id)
    AlarmStore.clear(context)
  }

  /** Re-arm everything in the store; called after boot and app updates. */
  fun rescheduleAll(context: Context) {
    val now = System.currentTimeMillis()
    for ((_, spec) in AlarmStore.all(context)) {
      if (spec.triggerAt <= now) {
        if (spec.repeatDays.isNotEmpty()) {
          spec.triggerAt = nextOccurrence(spec.hour, spec.minute, spec.repeatDays)
          schedule(context, spec)
        } else {
          AlarmStore.remove(context, spec.id)
        }
      } else {
        schedule(context, spec)
      }
    }
  }

  fun firePendingIntent(context: Context, id: String): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java)
      .setAction(ACTION_FIRE)
      .putExtra("alarmId", id)
    return PendingIntent.getBroadcast(
      context,
      id.hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  fun launchIntent(context: Context): Intent {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent()
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return intent
  }

  /**
   * Next wall-clock occurrence of hour:minute. With repeat days (0=Sun..6=Sat)
   * the next matching day is chosen; otherwise today if still ahead, else tomorrow.
   */
  fun nextOccurrence(hour: Int, minute: Int, repeatDays: List<Int>, from: Long = System.currentTimeMillis()): Long {
    val cal = Calendar.getInstance().apply {
      timeInMillis = from
      set(Calendar.HOUR_OF_DAY, hour)
      set(Calendar.MINUTE, minute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    if (repeatDays.isEmpty()) {
      if (cal.timeInMillis <= from) cal.add(Calendar.DAY_OF_YEAR, 1)
      return cal.timeInMillis
    }
    for (i in 0..7) {
      val dow = (cal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY) % 7 // 0=Sun..6=Sat
      if (repeatDays.contains(dow) && cal.timeInMillis > from) return cal.timeInMillis
      cal.add(Calendar.DAY_OF_YEAR, 1)
    }
    return cal.timeInMillis
  }
}
