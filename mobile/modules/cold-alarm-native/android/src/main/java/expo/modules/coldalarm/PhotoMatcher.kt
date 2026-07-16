package expo.modules.coldalarm

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import kotlin.math.sqrt

/**
 * On-device image similarity for the "make your bed" mission: a 64-bit
 * difference hash captures structure, an RGB histogram captures the scene's
 * color signature, and mean luminance rejects lens-covered black frames.
 */
object PhotoMatcher {
  data class Result(val similarity: Double, val brightness: Double)

  fun compare(refPath: String, newPath: String): Result {
    val ref = load(refPath) ?: return Result(0.0, 0.0)
    val cur = load(newPath) ?: return Result(0.0, 0.0)
    try {
      val brightness = meanLuminance(cur)
      val hashSim = 1.0 - hammingDistance(dHash(ref), dHash(cur)) / 64.0
      val histSim = histogramSimilarity(ref, cur)
      val similarity = 0.5 * hashSim + 0.5 * histSim
      return Result(similarity, brightness)
    } finally {
      ref.recycle()
      cur.recycle()
    }
  }

  fun brightnessOf(path: String): Double {
    val bmp = load(path) ?: return 0.0
    try {
      return meanLuminance(bmp)
    } finally {
      bmp.recycle()
    }
  }

  private fun load(path: String): Bitmap? {
    return try {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(path, bounds)
      var sample = 1
      while (bounds.outWidth / (sample * 2) >= 128 && bounds.outHeight / (sample * 2) >= 128) sample *= 2
      val opts = BitmapFactory.Options().apply { inSampleSize = sample }
      val raw = BitmapFactory.decodeFile(path, opts) ?: return null
      val scaled = Bitmap.createScaledBitmap(raw, 64, 64, true)
      if (scaled != raw) raw.recycle()
      scaled
    } catch (_: Exception) {
      null
    }
  }

  private fun meanLuminance(bmp: Bitmap): Double {
    var sum = 0.0
    val px = IntArray(bmp.width * bmp.height)
    bmp.getPixels(px, 0, bmp.width, 0, 0, bmp.width, bmp.height)
    for (p in px) {
      val r = (p shr 16) and 0xFF
      val g = (p shr 8) and 0xFF
      val b = p and 0xFF
      sum += 0.299 * r + 0.587 * g + 0.114 * b
    }
    return sum / px.size
  }

  /** 8x8 difference hash over a 9x8 grayscale downscale. */
  private fun dHash(src: Bitmap): Long {
    val small = Bitmap.createScaledBitmap(src, 9, 8, true)
    var hash = 0L
    var bit = 0
    for (y in 0 until 8) {
      for (x in 0 until 8) {
        val left = gray(small.getPixel(x, y))
        val right = gray(small.getPixel(x + 1, y))
        if (left > right) hash = hash or (1L shl bit)
        bit++
      }
    }
    small.recycle()
    return hash
  }

  private fun gray(p: Int): Int {
    val r = (p shr 16) and 0xFF
    val g = (p shr 8) and 0xFF
    val b = p and 0xFF
    return (r * 299 + g * 587 + b * 114) / 1000
  }

  private fun hammingDistance(a: Long, b: Long): Int = java.lang.Long.bitCount(a xor b)

  /** Cosine similarity of 4x4x4 RGB histograms. */
  private fun histogramSimilarity(a: Bitmap, b: Bitmap): Double {
    val ha = histogram(a)
    val hb = histogram(b)
    var dot = 0.0
    var na = 0.0
    var nb = 0.0
    for (i in ha.indices) {
      dot += ha[i] * hb[i]
      na += ha[i] * ha[i]
      nb += hb[i] * hb[i]
    }
    if (na == 0.0 || nb == 0.0) return 0.0
    return dot / (sqrt(na) * sqrt(nb))
  }

  private fun histogram(bmp: Bitmap): DoubleArray {
    val bins = DoubleArray(64)
    val px = IntArray(bmp.width * bmp.height)
    bmp.getPixels(px, 0, bmp.width, 0, 0, bmp.width, bmp.height)
    for (p in px) {
      val r = ((p shr 16) and 0xFF) / 64
      val g = ((p shr 8) and 0xFF) / 64
      val b = (p and 0xFF) / 64
      bins[r * 16 + g * 4 + b]++
    }
    val total = px.size.toDouble()
    for (i in bins.indices) bins[i] /= total
    return bins
  }
}
