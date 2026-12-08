/**
 * Lógica pura del temporizador Tabata / HIIT de VCFB TV.
 * Sin React ni APIs nativas para poder probarla con `node --test`.
 */

const DEFAULT_TIMER_CONFIG = Object.freeze({
  preparation: 10,
  work: 20,
  rest: 10,
  rounds: 8,
});

const TIMER_LIMITS = Object.freeze({
  preparation: Object.freeze({ min: 0, max: 600, step: 5 }),
  work: Object.freeze({ min: 5, max: 600, step: 5 }),
  rest: Object.freeze({ min: 0, max: 600, step: 5 }),
  rounds: Object.freeze({ min: 1, max: 99, step: 1 }),
});

const PHASE_LABELS = Object.freeze({
  prep: "PREPARACIÓN",
  work: "TRABAJO",
  rest: "DESCANSO",
  done: "FINALIZADO",
});

function clampInteger(value, min, max, fallback) {
  const numeric = Math.round(Number(value));
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
}

function normalizeConfig(input) {
  const source = input && typeof input === "object" ? input : {};
  const result = {};

  Object.keys(TIMER_LIMITS).forEach((key) => {
    const limit = TIMER_LIMITS[key];
    result[key] = clampInteger(source[key], limit.min, limit.max, DEFAULT_TIMER_CONFIG[key]);
  });

  return result;
}

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/**
 * La sesión termina al acabar el trabajo de la última ronda: no se cuenta
 * un descanso final que nunca se ejecuta.
 */
function totalDuration(input) {
  const config = normalizeConfig(input);
  const restPeriods = Math.max(0, config.rounds - 1);
  return config.preparation + config.rounds * config.work + restPeriods * config.rest;
}

function phaseDuration(phase, input) {
  const config = normalizeConfig(input);
  if (phase === "prep") return config.preparation;
  if (phase === "work") return config.work;
  if (phase === "rest") return config.rest;
  return 0;
}

function createInitialState(input) {
  const config = normalizeConfig(input);
  if (config.preparation > 0) {
    return { phase: "prep", round: 1, remaining: config.preparation, running: false };
  }
  return { phase: "work", round: 1, remaining: config.work, running: false };
}

function advanceTimer(state, input) {
  const config = normalizeConfig(input);
  const phase = state?.phase;
  const round = clampInteger(state?.round, 1, config.rounds, 1);

  if (phase === "prep") {
    return { phase: "work", round: 1, remaining: config.work, running: true };
  }

  if (phase === "work") {
    if (round >= config.rounds) {
      return { phase: "done", round: config.rounds, remaining: 0, running: false };
    }
    return { phase: "rest", round, remaining: config.rest, running: true };
  }

  if (phase === "rest") {
    return {
      phase: "work",
      round: Math.min(config.rounds, round + 1),
      remaining: config.work,
      running: true,
    };
  }

  return { phase: "done", round: config.rounds, remaining: 0, running: false };
}

module.exports = {
  DEFAULT_TIMER_CONFIG,
  PHASE_LABELS,
  TIMER_LIMITS,
  advanceTimer,
  createInitialState,
  formatClock,
  normalizeConfig,
  phaseDuration,
  totalDuration,
};
