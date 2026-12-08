const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_TIMER_CONFIG,
  advanceTimer,
  createInitialState,
  formatClock,
  normalizeConfig,
  phaseDuration,
  totalDuration,
} = require("../src/timer.js");

test("formatea el reloj en MM:SS", () => {
  assert.equal(formatClock(0), "00:00");
  assert.equal(formatClock(9), "00:09");
  assert.equal(formatClock(65), "01:05");
  assert.equal(formatClock(240), "04:00");
  assert.equal(formatClock(3600), "60:00");
});

test("la configuración por defecto dura 4:00 sin descanso final", () => {
  assert.equal(DEFAULT_TIMER_CONFIG.preparation, 10);
  assert.equal(DEFAULT_TIMER_CONFIG.work, 20);
  assert.equal(DEFAULT_TIMER_CONFIG.rest, 10);
  assert.equal(DEFAULT_TIMER_CONFIG.rounds, 8);
  assert.equal(totalDuration(DEFAULT_TIMER_CONFIG), 240);
});

test("normaliza y limita los valores de configuración", () => {
  const config = normalizeConfig({
    preparation: -20,
    work: 1,
    rest: 700,
    rounds: 500,
  });

  assert.deepEqual(config, {
    preparation: 0,
    work: 5,
    rest: 600,
    rounds: 99,
  });

  assert.deepEqual(normalizeConfig({}), DEFAULT_TIMER_CONFIG);
});

test("calcula la duración total con los valores editados", () => {
  const config = { preparation: 5, work: 30, rest: 15, rounds: 4 };
  assert.equal(totalDuration(config), 5 + 4 * 30 + 3 * 15);
  assert.equal(formatClock(totalDuration(config)), "02:50");
});

test("avanza por preparación, trabajo, descanso y ronda final", () => {
  const config = { preparation: 5, work: 20, rest: 10, rounds: 2 };
  let state = createInitialState(config);

  assert.deepEqual(state, { phase: "prep", round: 1, remaining: 5, running: false });

  state = advanceTimer(state, config);
  assert.deepEqual(state, { phase: "work", round: 1, remaining: 20, running: true });

  state = advanceTimer(state, config);
  assert.deepEqual(state, { phase: "rest", round: 1, remaining: 10, running: true });

  state = advanceTimer(state, config);
  assert.deepEqual(state, { phase: "work", round: 2, remaining: 20, running: true });

  state = advanceTimer(state, config);
  assert.deepEqual(state, { phase: "done", round: 2, remaining: 0, running: false });
});

test("sin preparación empieza directamente en trabajo", () => {
  const config = { preparation: 0, work: 20, rest: 10, rounds: 8 };
  assert.deepEqual(createInitialState(config), {
    phase: "work",
    round: 1,
    remaining: 20,
    running: false,
  });
});

test("un descanso de 0 segundos se salta con el bucle del temporizador", () => {
  const config = { preparation: 0, work: 20, rest: 0, rounds: 2 };
  const work = advanceTimer({ phase: "work", round: 1 }, config);
  assert.equal(work.phase, "rest");
  assert.equal(work.remaining, 0);

  const next = advanceTimer(work, config);
  assert.deepEqual(next, { phase: "work", round: 2, remaining: 20, running: true });
});

test("phaseDuration devuelve la duración de cada fase", () => {
  const config = { preparation: 10, work: 25, rest: 15, rounds: 3 };
  assert.equal(phaseDuration("prep", config), 10);
  assert.equal(phaseDuration("work", config), 25);
  assert.equal(phaseDuration("rest", config), 15);
  assert.equal(phaseDuration("done", config), 0);
});
