const test = require("node:test");
const assert = require("node:assert/strict");
const Pin = require("../src/pin.js");

test("valida un PIN de 4 a 12 dígitos", () => {
  assert.equal(Pin.isValidPin("1234"), true);
  assert.equal(Pin.isValidPin("123456789012"), true);
  assert.equal(Pin.isValidPin("123"), false);
  assert.equal(Pin.isValidPin("1234567890123"), false);
  assert.equal(Pin.isValidPin("12a4"), false);
  assert.equal(Pin.isValidPin(1234), false);
});

test("el payload del PIN es determinista", () => {
  assert.equal(Pin.pinPayload("sal", "1234"), "sal:1234");
});

test("acepta registros válidos y rechaza corruptos", () => {
  const salt = "a".repeat(32);
  const hash = "b".repeat(64);
  assert.equal(Pin.isValidRecord({ salt, hash, length: 4 }), true);
  assert.equal(Pin.isValidRecord({ salt, hash, length: null }), true);
  assert.equal(Pin.isValidRecord({ salt, hash, length: 3 }), false);
  assert.equal(Pin.isValidRecord({ salt: "corto", hash, length: 4 }), false);
  assert.equal(Pin.isValidRecord(null), false);
});

test("normaliza un registro válido", () => {
  const record = Pin.normalizeRecord({ salt: "a".repeat(32), hash: "b".repeat(64), length: 6 });
  assert.equal(record.v, 2);
  assert.equal(record.length, 6);
  assert.equal(Pin.normalizeRecord({ salt: "a".repeat(32), hash: "b".repeat(64), length: 6 }).salt, "a".repeat(32));
});
