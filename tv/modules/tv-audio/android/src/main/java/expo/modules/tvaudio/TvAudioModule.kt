package expo.modules.tvaudio

import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Handler
import android.os.Looper
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Señales sonoras del temporizador usando el ToneGenerator nativo de Android.
 *
 * No usa librerías de audio ni archivos: son pitidos del sistema, ligeros y
 * suficientes para una TV de gimnasio.
 */
class TvAudioModule : Module() {
  private val mainHandler = Handler(Looper.getMainLooper())
  private var tone: ToneGenerator? = null
  private var releaseTask: Runnable? = null

  override fun definition() = ModuleDefinition {
    Name("TvAudio")

    /** Pitido corto de cuenta regresiva (3, 2, 1). */
    Function("playCountdown") {
      play(ToneGenerator.TONE_PROP_BEEP, 120)
    }

    /** Pitido largo al cambiar de fase. */
    Function("playPhase") {
      play(ToneGenerator.TONE_PROP_BEEP, 650)
    }

    /** Alerta final, algo más larga y con patrón distinto. */
    Function("playFinish") {
      play(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 900)
    }

    Function("stop") {
      releaseTone()
    }

    OnDestroy {
      releaseTone()
    }
  }

  private fun play(toneType: Int, durationMs: Int) {
    mainHandler.post {
      releaseTone()

      try {
        val generator = ToneGenerator(AudioManager.STREAM_MUSIC, 100)
        tone = generator
        generator.startTone(toneType, durationMs)

        val task = Runnable { releaseTone() }
        releaseTask = task
        mainHandler.postDelayed(task, durationMs.toLong() + 80L)
      } catch (error: Exception) {
        Log.w(TAG, "No se pudo reproducir la señal de audio", error)
        releaseTone()
      }
    }
  }

  private fun releaseTone() {
    releaseTask?.let { mainHandler.removeCallbacks(it) }
    releaseTask = null

    try {
      tone?.release()
    } catch (_: Exception) {
      // Ignorado a propósito.
    }
    tone = null
  }

  companion object {
    private const val TAG = "VcfbTvAudio"
  }
}
