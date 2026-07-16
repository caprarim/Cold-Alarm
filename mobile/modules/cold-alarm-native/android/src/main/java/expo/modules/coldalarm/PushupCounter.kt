package expo.modules.coldalarm

import com.google.mlkit.vision.pose.Pose
import com.google.mlkit.vision.pose.PoseLandmark
import kotlin.math.abs
import kotlin.math.atan2

/**
 * Turns a stream of ML Kit poses into push-up reps.
 *
 * A rep = elbow flexion (angle < DOWN_ANGLE) followed by extension
 * (angle > UP_ANGLE). Hysteresis (two consecutive frames per phase, dead zone
 * between the thresholds) filters landmark jitter so shaky detections can't
 * produce phantom reps.
 */
class PushupCounter {
  companion object {
    private const val DOWN_ANGLE = 100.0
    private const val UP_ANGLE = 145.0
    private const val MIN_CONFIDENCE = 0.5f
    private const val STABLE_FRAMES = 2
  }

  var count = 0
    private set
  var phase = "none" // none | up | down
    private set

  private var downFrames = 0
  private var upFrames = 0

  data class State(val count: Int, val phase: String, val visible: Boolean, val angle: Int)

  fun reset() {
    count = 0
    phase = "none"
    downFrames = 0
    upFrames = 0
  }

  fun update(pose: Pose): State {
    val angles = mutableListOf<Double>()
    elbowAngle(pose, PoseLandmark.LEFT_SHOULDER, PoseLandmark.LEFT_ELBOW, PoseLandmark.LEFT_WRIST)?.let { angles.add(it) }
    elbowAngle(pose, PoseLandmark.RIGHT_SHOULDER, PoseLandmark.RIGHT_ELBOW, PoseLandmark.RIGHT_WRIST)?.let { angles.add(it) }

    if (angles.isEmpty()) {
      downFrames = 0
      upFrames = 0
      return State(count, phase, visible = false, angle = 0)
    }

    val angle = angles.average()
    when {
      angle < DOWN_ANGLE -> {
        downFrames++
        upFrames = 0
      }
      angle > UP_ANGLE -> {
        upFrames++
        downFrames = 0
      }
      else -> {
        // dead zone — hold state
      }
    }

    if (downFrames >= STABLE_FRAMES && phase != "down") {
      phase = "down"
    } else if (upFrames >= STABLE_FRAMES) {
      if (phase == "down") {
        phase = "up"
        count++
      } else if (phase == "none") {
        phase = "up"
      }
    }

    return State(count, phase, visible = true, angle = angle.toInt())
  }

  private fun elbowAngle(pose: Pose, shoulderType: Int, elbowType: Int, wristType: Int): Double? {
    val shoulder = pose.getPoseLandmark(shoulderType) ?: return null
    val elbow = pose.getPoseLandmark(elbowType) ?: return null
    val wrist = pose.getPoseLandmark(wristType) ?: return null
    if (shoulder.inFrameLikelihood < MIN_CONFIDENCE ||
      elbow.inFrameLikelihood < MIN_CONFIDENCE ||
      wrist.inFrameLikelihood < MIN_CONFIDENCE
    ) {
      return null
    }
    val a = angleBetween(
      elbow.position.x, elbow.position.y,
      shoulder.position.x, shoulder.position.y,
      wrist.position.x, wrist.position.y
    )
    return a
  }

  /** Angle at vertex (vx,vy) between rays to (x1,y1) and (x2,y2), in degrees 0..180. */
  private fun angleBetween(vx: Float, vy: Float, x1: Float, y1: Float, x2: Float, y2: Float): Double {
    val a1 = atan2((y1 - vy).toDouble(), (x1 - vx).toDouble())
    val a2 = atan2((y2 - vy).toDouble(), (x2 - vx).toDouble())
    var d = Math.toDegrees(abs(a1 - a2))
    if (d > 180) d = 360 - d
    return d
  }
}
