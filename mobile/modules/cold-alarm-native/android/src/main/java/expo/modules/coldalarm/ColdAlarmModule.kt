package expo.modules.coldalarm

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ColdAlarmModule : Module() {
  private var previewPlayer: MediaPlayer? = null

  override fun definition() = ModuleDefinition {
    Name("ColdAlarm")

    Events("onAlarmStateChange")

    OnCreate {
      RingState.listener = { state, alarmJson ->
        try {
          sendEvent("onAlarmStateChange", mapOf("state" to state, "alarm" to alarmJson))
        } catch (_: Exception) {
        }
      }
    }

    OnDestroy {
      RingState.listener = null
      stopPreviewInternal()
    }

    Function("scheduleAlarm") { specJson: String ->
      val spec = AlarmSpec.fromJsonString(specJson)
        ?: throw CodedException("ERR_SPEC", "Invalid alarm spec JSON", null)
      Scheduler.schedule(context(), spec)
      spec.triggerAt
    }

    Function("cancelAlarm") { id: String ->
      Scheduler.cancel(context(), id)
    }

    Function("cancelAll") {
      Scheduler.cancelAll(context())
    }

    Function("rescheduleAll") {
      Scheduler.rescheduleAll(context())
    }

    Function("getScheduled") {
      val arr = org.json.JSONArray()
      for ((_, spec) in AlarmStore.all(context())) arr.put(spec.toJson())
      arr.toString()
    }

    Function("getRinging") {
      RingState.current?.toJson()?.toString()
    }

    Function("snoozeRinging") {
      serviceCommand(AlarmRingService.ACTION_SNOOZE)
    }

    Function("dismissRinging") {
      serviceCommand(AlarmRingService.ACTION_DISMISS)
    }

    Function("nextTrigger") { hour: Int, minute: Int, repeatDays: List<Int> ->
      Scheduler.nextOccurrence(hour, minute, repeatDays)
    }

    Function("setKeepScreenOn") { on: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        try {
          if (on) {
            activity.window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
          } else {
            activity.window.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
          }
        } catch (_: Exception) {
        }
      }
    }

    Function("getPermissionStatus") {
      val ctx = context()
      mapOf(
        "camera" to (ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED),
        "notifications" to NotificationManagerCompat.from(ctx).areNotificationsEnabled()
      )
    }

    AsyncFunction("requestPermissions") { promise: Promise ->
      val perms = mutableListOf(Manifest.permission.CAMERA)
      if (Build.VERSION.SDK_INT >= 33) perms.add(Manifest.permission.POST_NOTIFICATIONS)
      Permissions.askForPermissionsWithPermissionsManager(
        appContext.permissions,
        promise,
        *perms.toTypedArray()
      )
    }

    Function("previewSound") { key: String, volume: Double ->
      stopPreviewInternal()
      try {
        val ctx = context()
        val uri = if (key == "default") {
          android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM)
        } else {
          val resId = ctx.resources.getIdentifier(key, "raw", ctx.packageName)
          if (resId == 0) return@Function
          android.net.Uri.parse("android.resource://${ctx.packageName}/$resId")
        } ?: return@Function
        val p = MediaPlayer()
        p.setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        p.setDataSource(ctx, uri)
        p.isLooping = false
        p.setVolume(volume.toFloat(), volume.toFloat())
        p.setOnPreparedListener { it.start() }
        p.setOnCompletionListener { stopPreviewInternal() }
        p.prepareAsync()
        previewPlayer = p
      } catch (_: Exception) {
      }
    }

    Function("stopPreview") {
      stopPreviewInternal()
    }

    AsyncFunction("comparePhotos") { refPath: String, newPath: String ->
      val result = PhotoMatcher.compare(refPath, newPath)
      mapOf("similarity" to result.similarity, "brightness" to result.brightness)
    }

    AsyncFunction("photoBrightness") { path: String ->
      PhotoMatcher.brightnessOf(path)
    }

    AsyncFunction("capturePhoto") { promise: Promise ->
      val view = CameraBridge.activeView
      if (view == null) {
        promise.reject(CodedException("ERR_NO_CAMERA", "No active camera view", null))
      } else {
        view.capture(promise)
      }
    }

    Function("resetPushups") {
      CameraBridge.activeView?.resetCounter()
    }

    View(CameraMissionView::class) {
      Events("onPushup", "onCameraReady", "onCameraError")

      Prop("mode") { view: CameraMissionView, mode: String ->
        view.mode = mode
      }

      Prop("facing") { view: CameraMissionView, facing: String ->
        view.facing = facing
      }
    }
  }

  private fun context(): Context =
    appContext.reactContext ?: throw CodedException("ERR_CONTEXT", "React context is not available", null)

  private fun serviceCommand(action: String) {
    val ctx = context()
    val intent = Intent(ctx, AlarmRingService::class.java).setAction(action)
    ctx.startService(intent)
  }

  private fun stopPreviewInternal() {
    try {
      previewPlayer?.stop()
    } catch (_: Exception) {
    }
    try {
      previewPlayer?.release()
    } catch (_: Exception) {
    }
    previewPlayer = null
  }
}
