package expo.modules.coldalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra("alarmId") ?: return
    val spec = AlarmStore.get(context, id) ?: return

    val serviceIntent = Intent(context, AlarmRingService::class.java)
      .setAction(AlarmRingService.ACTION_RING)
      .putExtra("alarmId", id)
    if (Build.VERSION.SDK_INT >= 26) {
      context.startForegroundService(serviceIntent)
    } else {
      context.startService(serviceIntent)
    }

    // Repeating alarms re-arm immediately for the following occurrence, so the
    // next ring never depends on the user opening the app again.
    if (spec.repeatDays.isNotEmpty() && !spec.isSnoozeInstance) {
      spec.triggerAt = Scheduler.nextOccurrence(spec.hour, spec.minute, spec.repeatDays)
      spec.snoozeCount = 0
      Scheduler.schedule(context, spec)
    }
  }
}
