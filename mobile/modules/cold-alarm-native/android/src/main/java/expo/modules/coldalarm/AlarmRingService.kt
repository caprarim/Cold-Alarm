package expo.modules.coldalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.max

/**
 * Foreground service that owns the actual ringing: looping alarm audio on the
 * ALARM stream, vibration, a full-screen high-priority notification, optional
 * gradual volume ramp, strict-mode volume locking, and snooze/timeout handling.
 * It keeps ringing until dismissRinging()/snoozeRinging() — the app being
 * swiped away does not stop it.
 */
class AlarmRingService : Service() {
  companion object {
    const val ACTION_RING = "expo.modules.coldalarm.RING"
    const val ACTION_SNOOZE = "expo.modules.coldalarm.SNOOZE"
    const val ACTION_DISMISS = "expo.modules.coldalarm.DISMISS"
    const val CHANNEL_RING = "cold_alarm_ring"
    const val CHANNEL_INFO = "cold_alarm_info"
    const val NOTIF_ID = 4201
    const val INFO_NOTIF_ID = 4202
  }

  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var spec: AlarmSpec? = null
  private var previousStreamVolume = -1
  private var rampStep = 0

  private val volumeLockTick = object : Runnable {
    override fun run() {
      val s = spec ?: return
      applyStreamVolume(s)
      handler.postDelayed(this, 1000)
    }
  }

  private val rampTick = object : Runnable {
    override fun run() {
      val p = player ?: return
      rampStep++
      val fraction = (rampStep / 60f).coerceAtMost(1f)
      try {
        p.setVolume(fraction, fraction)
      } catch (_: Exception) {
      }
      if (fraction < 1f) handler.postDelayed(this, 1000)
    }
  }

  private val timeoutRunnable = Runnable {
    val s = spec ?: return@Runnable
    if (s.snoozeAvailable()) doSnooze() else doDismiss(timedOut = true)
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_RING -> {
        val id = intent.getStringExtra("alarmId")
        val s = id?.let { AlarmStore.get(this, it) }
        if (s == null) {
          stopIfIdle()
          return START_NOT_STICKY
        }
        startRinging(s)
      }
      ACTION_SNOOZE -> doSnooze()
      ACTION_DISMISS -> doDismiss()
    }
    return START_NOT_STICKY
  }

  private fun startRinging(s: AlarmSpec) {
    stopRingingInternals() // replace any alarm already ringing
    spec = s
    RingState.current = s

    ensureChannels()
    startForeground(NOTIF_ID, buildRingNotification(s))

    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "coldalarm:ring").apply {
      setReferenceCounted(false)
      acquire(20 * 60 * 1000L)
    }

    val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    previousStreamVolume = am.getStreamVolume(AudioManager.STREAM_ALARM)
    applyStreamVolume(s)

    startPlayer(s)
    if (s.vibrate) startVibration()
    if (s.strict) handler.post(volumeLockTick)

    handler.removeCallbacks(timeoutRunnable)
    handler.postDelayed(timeoutRunnable, max(1, s.timeoutMinutes) * 60_000L)

    RingState.notify("ringing")
  }

  private fun applyStreamVolume(s: AlarmSpec) {
    try {
      val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val maxVol = am.getStreamMaxVolume(AudioManager.STREAM_ALARM)
      val target = ceil(maxVol * s.volume).toInt().coerceIn(1, maxVol)
      if (am.getStreamVolume(AudioManager.STREAM_ALARM) != target) {
        am.setStreamVolume(AudioManager.STREAM_ALARM, target, 0)
      }
    } catch (_: Exception) {
    }
  }

  private fun soundUri(s: AlarmSpec): Uri {
    if (s.sound != "default") {
      val resId = resources.getIdentifier(s.sound, "raw", packageName)
      if (resId != 0) return Uri.parse("android.resource://$packageName/$resId")
    }
    return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
  }

  private fun startPlayer(s: AlarmSpec) {
    try {
      val p = MediaPlayer()
      p.setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
      )
      p.setDataSource(this, soundUri(s))
      p.isLooping = true
      p.setOnPreparedListener {
        if (s.gradual) {
          rampStep = 0
          it.setVolume(0.02f, 0.02f)
          handler.postDelayed(rampTick, 1000)
        } else {
          it.setVolume(1f, 1f)
        }
        it.start()
      }
      p.setOnErrorListener { _, _, _ -> true }
      p.prepareAsync()
      player = p
    } catch (_: Exception) {
      // Last resort: never ring silently — fall back to the system default.
      try {
        val p = MediaPlayer.create(this, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM))
        p?.isLooping = true
        p?.start()
        player = p
      } catch (_: Exception) {
      }
    }
  }

  private fun startVibration() {
    try {
      vibrator = if (Build.VERSION.SDK_INT >= 31) {
        (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      val pattern = longArrayOf(0, 700, 500, 700, 900)
      val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
      @Suppress("DEPRECATION")
      vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0), attrs)
    } catch (_: Exception) {
    }
  }

  private fun doSnooze() {
    val s = spec ?: return
    if (!s.snoozeAvailable()) return
    stopRingingInternals()

    val snooze = s.copy(
      id = s.baseId + AlarmSpec.SNOOZE_SUFFIX,
      triggerAt = System.currentTimeMillis() + s.snoozeMinutes * 60_000L,
      snoozeCount = s.snoozeCount + 1,
      repeatDays = mutableListOf()
    )
    Scheduler.schedule(this, snooze)
    if (s.isSnoozeInstance.not()) {
      // one-time base alarm has served its purpose; the snooze instance carries on
      if (s.repeatDays.isEmpty()) AlarmStore.remove(this, s.id)
    }

    showInfoNotification(
      "Alarm snoozed",
      "${labelOrDefault(s)} — rings again at ${timeText(snooze.triggerAt)}"
    )
    RingState.current = null
    RingState.notify("snoozed")
    spec = null
    stopForegroundCompat()
    stopSelf()
  }

  private fun doDismiss(timedOut: Boolean = false) {
    val s = spec
    stopRingingInternals()
    if (s != null) {
      if (s.repeatDays.isEmpty() || s.isSnoozeInstance) AlarmStore.remove(this, s.id)
      if (timedOut) {
        showInfoNotification("Missed alarm", "${labelOrDefault(s)} — ${timeText(System.currentTimeMillis())}")
      }
    }
    RingState.current = null
    RingState.notify("dismissed")
    spec = null
    stopForegroundCompat()
    stopSelf()
  }

  private fun stopRingingInternals() {
    handler.removeCallbacks(volumeLockTick)
    handler.removeCallbacks(rampTick)
    handler.removeCallbacks(timeoutRunnable)
    try {
      player?.stop()
    } catch (_: Exception) {
    }
    try {
      player?.release()
    } catch (_: Exception) {
    }
    player = null
    try {
      vibrator?.cancel()
    } catch (_: Exception) {
    }
    vibrator = null
    if (previousStreamVolume >= 0) {
      try {
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.setStreamVolume(AudioManager.STREAM_ALARM, previousStreamVolume, 0)
      } catch (_: Exception) {
      }
      previousStreamVolume = -1
    }
    try {
      wakeLock?.release()
    } catch (_: Exception) {
    }
    wakeLock = null
  }

  private fun stopIfIdle() {
    if (spec == null) {
      stopForegroundCompat()
      stopSelf()
    }
  }

  private fun stopForegroundCompat() {
    if (Build.VERSION.SDK_INT >= 24) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
  }

  override fun onDestroy() {
    stopRingingInternals()
    super.onDestroy()
  }

  override fun onTaskRemoved(rootIntent: Intent?) {
    // Swiping the app away must not kill the alarm.
  }

  private fun labelOrDefault(s: AlarmSpec): String =
    if (s.label.isBlank()) "Alarm" else s.label

  private fun timeText(at: Long): String =
    SimpleDateFormat("h:mm a", Locale.getDefault()).format(Date(at))

  private fun ensureChannels() {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val ring = NotificationChannel(CHANNEL_RING, "Ringing alarms", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Shown while an alarm is ringing"
      setSound(null, null) // the service plays its own audio
      enableVibration(false)
      setBypassDnd(true)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val info = NotificationChannel(CHANNEL_INFO, "Alarm status", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "Snoozed and missed alarm updates"
      setSound(null, null)
    }
    nm.createNotificationChannel(ring)
    nm.createNotificationChannel(info)
  }

  private fun buildRingNotification(s: AlarmSpec): Notification {
    val fullScreen = Scheduler.launchIntent(this).putExtra("coldalarm_ring", s.id)
    val fullScreenPi = PendingIntent.getActivity(
      this,
      1,
      fullScreen,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val builder = if (Build.VERSION.SDK_INT >= 26) {
      Notification.Builder(this, CHANNEL_RING)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this).setPriority(Notification.PRIORITY_MAX)
    }

    builder
      .setSmallIcon(R.drawable.ic_coldalarm_notif)
      .setContentTitle(labelOrDefault(s))
      .setContentText(timeText(System.currentTimeMillis()) + if (s.missionType != "none") " — complete the mission to stop" else "")
      .setOngoing(true)
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setContentIntent(fullScreenPi)
      .setFullScreenIntent(fullScreenPi, true)

    if (!s.strict) {
      if (s.snoozeAvailable()) {
        val snoozePi = PendingIntent.getService(
          this, 2,
          Intent(this, AlarmRingService::class.java).setAction(ACTION_SNOOZE),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        builder.addAction(Notification.Action.Builder(null, "Snooze", snoozePi).build())
      }
      if (s.missionType == "none") {
        val dismissPi = PendingIntent.getService(
          this, 3,
          Intent(this, AlarmRingService::class.java).setAction(ACTION_DISMISS),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        builder.addAction(Notification.Action.Builder(null, "Dismiss", dismissPi).build())
      }
    }
    return builder.build()
  }

  private fun showInfoNotification(title: String, text: String) {
    try {
      ensureChannels()
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val builder = if (Build.VERSION.SDK_INT >= 26) {
        Notification.Builder(this, CHANNEL_INFO)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(this)
      }
      val pi = PendingIntent.getActivity(
        this, 4, Scheduler.launchIntent(this),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      nm.notify(
        INFO_NOTIF_ID,
        builder
          .setSmallIcon(R.drawable.ic_coldalarm_notif)
          .setContentTitle(title)
          .setContentText(text)
          .setAutoCancel(true)
          .setContentIntent(pi)
          .build()
      )
    } catch (_: Exception) {
    }
  }
}
