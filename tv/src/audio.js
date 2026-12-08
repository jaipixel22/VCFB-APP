import { requireOptionalNativeModule } from "expo-modules-core";

// Módulo nativo propio (ToneGenerator de Android). Si no está disponible
// (por ejemplo en Expo Go), el temporizador sigue funcionando en silencio.
const TvAudio = requireOptionalNativeModule("TvAudio");

export const isAudioAvailable = Boolean(TvAudio);

function safeCall(method) {
  if (!TvAudio || typeof TvAudio[method] !== "function") return;

  try {
    const result = TvAudio[method]();
    if (result && typeof result.catch === "function") {
      result.catch(() => {});
    }
  } catch (error) {
    // La TV puede no tener audio disponible; nunca debe romper el temporizador.
  }
}

export function playCountdownBeep() {
  safeCall("playCountdown");
}

export function playPhaseTone() {
  safeCall("playPhase");
}

export function playFinishTone() {
  safeCall("playFinish");
}

export function stopAudio() {
  safeCall("stop");
}
