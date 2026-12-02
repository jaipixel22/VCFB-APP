const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../src/format.js");

test("formatea fechas ISO sin corrimiento de zona horaria", () => {
  const formatted = F.formatDate("2026-01-01");
  assert.match(formatted, /2026/);
  assert.match(formatted, /01/);
  assert.equal(F.formatDate(""), "-");
});

test("genera iniciales correctamente", () => {
  assert.equal(F.initials("Ana Torres"), "AT");
  assert.equal(F.initials("Carlos"), "C");
  assert.equal(F.initials(""), "?");
});
