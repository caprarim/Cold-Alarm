package expo.modules.coldalarm

/**
 * Process-wide bridge between the ring service and the JS module. The service
 * writes here; the module (if the JS runtime is alive) forwards to JS events.
 */
object RingState {
  @Volatile var current: AlarmSpec? = null
  @Volatile var listener: ((state: String, alarmJson: String?) -> Unit)? = null

  fun notify(state: String) {
    val json = current?.toJson()?.toString()
    listener?.invoke(state, json)
  }
}
