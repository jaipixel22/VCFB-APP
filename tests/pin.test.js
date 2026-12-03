const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const Pin = require("../src/pin.js");

test("valida un PIN de 6 a 12 dígitos", () => {
  assert.equal(Pin.isValidPin("1234"), false);
  assert.equal(Pin.isValidPin("12345"), false);
  assert.equal(Pin.isValidPin("123456"), true);
  assert.equal(Pin.isValidPin("123456789012"), true);
  assert.equal(Pin.isValidPin("123"), false);
  assert.equal(Pin.isValidPin("1234567890123"), false);
  assert.equal(Pin.isValidPin("12a4"), false);
  assert.equal(Pin.isValidPin(1234), false);
});

test("el payload del PIN es determinista", () => {
  assert.equal(Pin.pinPayload("sal", "1234"), "sal:1234");
});

test("PBKDF2-SHA256 coincide con node:crypto y deriva hashes seguros", () => {
  const salt = "0123456789abcdef0123456789abcdef";
  const actual = Pin.derivePinHash(salt, "4829", 1000);
  const expected = crypto.pbkdf2Sync(Pin.pinPayload(salt, "4829"), salt, 1000, 32, "sha256").toString("hex");
  assert.equal(actual, expected);
  assert.equal(Pin.constantTimeEqual(actual, expected), true);
  assert.equal(Pin.constantTimeEqual(actual, "0".repeat(64)), false);
});

test("acepta registros v2/v3 válidos y rechaza corruptos", () => {
  const salt = "a".repeat(32);
  const hash = "b".repeat(64);
  assert.equal(Pin.isValidRecord({ salt, hash, length: 4 }), true);
  assert.equal(Pin.isValidRecord({ v: 3, salt, hash, iterations: 100000, length: 6 }), true);
  assert.equal(Pin.isValidRecord({ v: 3, salt, hash, iterations: 600000, length: 6 }), true);
  assert.equal(Pin.isValidRecord({ v: 3, salt, hash, iterations: 600001, length: 6 }), false);
  assert.equal(Pin.isValidRecord({ v: 3, salt, hash, iterations: 100, length: 6 }), false);
  assert.equal(Pin.isValidRecord({ salt, hash, length: null }), true);
  assert.equal(Pin.isValidRecord({ salt, hash, length: 3 }), false);
  assert.equal(Pin.isValidRecord({ salt: "corto", hash, length: 4 }), false);
  assert.equal(Pin.isValidRecord(null), false);
});

test("normaliza registros válidos y calcula bloqueo progresivo tras intentos fallidos", () => {
  const record = Pin.normalizeRecord({ v: 3, salt: "a".repeat(32), hash: "b".repeat(64), iterations: 100000, length: 6 });
  assert.equal(record.v, 3);
  assert.equal(record.iterations, 100000);
  assert.equal(record.length, 6);

  let throttle = { failures: 0, lockedUntil: 0 };
  for (let i = 0; i < 4; i += 1) {
    throttle = Pin.nextThrottleState(throttle, false, 1000);
    assert.equal(Pin.remainingLockSeconds(throttle, 1000), 0);
  }
  throttle = Pin.nextThrottleState(throttle, false, 1000);
  assert.equal(Pin.remainingLockSeconds(throttle, 1000), 30);
  throttle = Pin.nextThrottleState(throttle, true, 2000);
  assert.deepEqual(throttle, { failures: 0, lockedUntil: 0 });
});

test("usa iteraciones PBKDF2 seguras y un máximo anti-DoS", () => {
  assert.ok(Pin.DEFAULT_ITERATIONS >= 100000);
  assert.equal(Pin.MAX_ITERATIONS, 600000);
  assert.equal(Pin.MIN_LENGTH, 6);
});
