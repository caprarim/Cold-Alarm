package expo.modules.coldalarm

import android.annotation.SuppressLint
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.pose.PoseDetection
import com.google.mlkit.vision.pose.PoseDetector
import com.google.mlkit.vision.pose.defaults.PoseDetectorOptions
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/** Tracks the mounted camera view so module-level functions can address it. */
object CameraBridge {
  @Volatile var activeView: CameraMissionView? = null
}

/**
 * CameraX-backed native view with two modes:
 *  - "pushup": front camera + ML Kit pose detection streaming rep counts to JS
 *  - "photo":  back camera + still capture for the bed-photo mission
 */
class CameraMissionView(context: android.content.Context, appContext: AppContext) :
  ExpoView(context, appContext) {

  private val onPushup by EventDispatcher()
  private val onCameraReady by EventDispatcher()
  private val onCameraError by EventDispatcher()

  private val previewView = PreviewView(context).apply {
    layoutParams = FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      FrameLayout.LayoutParams.MATCH_PARENT
    )
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
  }

  var mode: String = "photo"
    set(value) {
      val changed = field != value
      field = value
      if (changed && isAttachedToWindow) bindCamera()
    }

  var facing: String = "back"
    set(value) {
      val changed = field != value
      field = value
      if (changed && isAttachedToWindow) bindCamera()
    }

  private var cameraProvider: ProcessCameraProvider? = null
  private var imageCapture: ImageCapture? = null
  private var poseDetector: PoseDetector? = null
  private var analysisExecutor: ExecutorService? = null
  private val counter = PushupCounter()
  private var lastSentCount = -1
  private var lastSentPhase = ""
  private var lastSentVisible: Boolean? = null
  private var bound = false

  init {
    addView(previewView)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    CameraBridge.activeView = this
    bindCamera()
  }

  override fun onDetachedFromWindow() {
    if (CameraBridge.activeView === this) CameraBridge.activeView = null
    unbindCamera()
    super.onDetachedFromWindow()
  }

  fun resetCounter() {
    counter.reset()
    lastSentCount = -1
    lastSentPhase = ""
  }

  fun capture(promise: Promise) {
    val capture = imageCapture
    if (capture == null) {
      promise.reject(CodedException("ERR_CAMERA", "Camera is not ready yet", null))
      return
    }
    try {
      val dir = File(context.filesDir, "coldalarm_photos")
      dir.mkdirs()
      val file = File(dir, "IMG_${System.currentTimeMillis()}.jpg")
      val options = ImageCapture.OutputFileOptions.Builder(file).build()
      capture.takePicture(
        options,
        ContextCompat.getMainExecutor(context),
        object : ImageCapture.OnImageSavedCallback {
          override fun onImageSaved(output: ImageCapture.OutputFileResults) {
            promise.resolve(file.absolutePath)
          }

          override fun onError(exception: ImageCaptureException) {
            promise.reject(CodedException("ERR_CAPTURE", exception.message ?: "Capture failed", exception))
          }
        }
      )
    } catch (e: Exception) {
      promise.reject(CodedException("ERR_CAPTURE", e.message ?: "Capture failed", e))
    }
  }

  private fun bindCamera() {
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      try {
        cameraProvider = future.get()
        bindUseCases()
      } catch (e: Exception) {
        onCameraError(mapOf("message" to (e.message ?: "Camera init failed")))
      }
    }, ContextCompat.getMainExecutor(context))
  }

  @SuppressLint("UnsafeOptInUsageError")
  private fun bindUseCases() {
    val provider = cameraProvider ?: return
    val lifecycleOwner = (appContext.currentActivity as? LifecycleOwner) ?: run {
      onCameraError(mapOf("message" to "No lifecycle owner available"))
      return
    }

    provider.unbindAll()
    bound = false

    val selector = if (facing == "front") {
      CameraSelector.DEFAULT_FRONT_CAMERA
    } else {
      CameraSelector.DEFAULT_BACK_CAMERA
    }

    val preview = Preview.Builder().build().also {
      it.setSurfaceProvider(previewView.surfaceProvider)
    }

    try {
      if (mode == "pushup") {
        if (poseDetector == null) {
          poseDetector = PoseDetection.getClient(
            PoseDetectorOptions.Builder()
              .setDetectorMode(PoseDetectorOptions.STREAM_MODE)
              .build()
          )
        }
        if (analysisExecutor == null) analysisExecutor = Executors.newSingleThreadExecutor()
        val analysis = ImageAnalysis.Builder()
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .build()
        analysis.setAnalyzer(analysisExecutor!!) { proxy ->
          val mediaImage = proxy.image
          val detector = poseDetector
          if (mediaImage == null || detector == null) {
            proxy.close()
            return@setAnalyzer
          }
          val input = InputImage.fromMediaImage(mediaImage, proxy.imageInfo.rotationDegrees)
          detector.process(input)
            .addOnSuccessListener { pose ->
              val state = counter.update(pose)
              if (state.count != lastSentCount || state.phase != lastSentPhase || state.visible != lastSentVisible) {
                lastSentCount = state.count
                lastSentPhase = state.phase
                lastSentVisible = state.visible
                onPushup(
                  mapOf(
                    "count" to state.count,
                    "phase" to state.phase,
                    "visible" to state.visible,
                    "angle" to state.angle
                  )
                )
              }
            }
            .addOnCompleteListener { proxy.close() }
        }
        provider.bindToLifecycle(lifecycleOwner, selector, preview, analysis)
        imageCapture = null
      } else {
        val capture = ImageCapture.Builder()
          .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
          .build()
        provider.bindToLifecycle(lifecycleOwner, selector, preview, capture)
        imageCapture = capture
      }
      bound = true
      onCameraReady(mapOf("mode" to mode))
    } catch (e: Exception) {
      onCameraError(mapOf("message" to (e.message ?: "Failed to bind camera")))
    }
  }

  private fun unbindCamera() {
    try {
      cameraProvider?.unbindAll()
    } catch (_: Exception) {
    }
    bound = false
    imageCapture = null
    try {
      poseDetector?.close()
    } catch (_: Exception) {
    }
    poseDetector = null
    analysisExecutor?.shutdown()
    analysisExecutor = null
  }
}
