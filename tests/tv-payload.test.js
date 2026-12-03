const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildWodPayload,
  findWodForToday,
  parseBlocks,
} = require("../src/tv/wodPayload.js");

const WOD = {
  id: "wod_test",
  titulo: "Fuerza + Metcon",
  tipo: "Fuerza",
  fecha: "2026-12-02",
  descripcion:
    "Warm-up: 400 m remo\nMovilidad\nStrength:\nBack squat 5x5 al 75%\nMetcon: 12 min AMRAP de burpees",
  pinned: true,
};

test("parsea encabezados en bloques separados", () => {
  const blocks = parseBlocks(WOD.descripcion, WOD.tipo);
  assert.deepEqual(blocks.map((block) => block.title), ["Warm-up", "Strength", "Metcon"]);
  assert.equal(blocks[0].content, "400 m remo\nMovilidad");
  assert.equal(blocks[1].content, "Back squat 5x5 al 75%");
  assert.equal(blocks[2].content, "12 min AMRAP de burpees");
});

test("usa un bloque único cuando la descripción no tiene encabezados", () => {
  const blocks = parseBlocks("5 rondas: 500 m remo, 20 sit-ups", "Cardio");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].title, "Cardio");
  assert.equal(blocks[0].content, "5 rondas: 500 m remo, 20 sit-ups");
});

test("construye un payload válido para el backend/TV", () => {
  const payload = buildWodPayload(WOD, "4821");
  assert.equal(payload.roomCode, "4821");
  assert.equal(payload.title, WOD.titulo);
  assert.equal(payload.date, WOD.fecha);
  assert.equal(payload.type, "Fuerza");
  assert.equal(payload.blocks.length, 3);
  assert.equal(payload.source, "VCFB-APP");
  assert.ok(payload.sentAt);
});

test("rechaza códigos de sala que no tengan 4 dígitos", () => {
  assert.throws(() => buildWodPayload(WOD, "12"), /4 dígitos/);
  assert.throws(() => buildWodPayload(WOD, "abcd"), /4 dígitos/);
});

test("encuentra el WOD de hoy y prioriza el anclado", () => {
  const wods = [
    { id: "a", fecha: "2026-12-01", pinned: true },
    { id: "b", fecha: "2026-12-02", pinned: false },
    { id: "c", fecha: "2026-12-02", pinned: true },
  ];
  assert.equal(findWodForToday(wods, "2026-12-02").id, "c");
  assert.equal(findWodForToday(wods, "2026-12-03"), null);
});
