const test = require("node:test");
const assert = require("node:assert/strict");

const { DEFAULT_PORT, formatTvAddress, formatTvUrl } = require("../src/address.js");

test("formatea la dirección de la TV con su puerto", () => {
  assert.equal(formatTvAddress("192.168.1.80", 8765), "192.168.1.80:8765");
  assert.equal(formatTvUrl("192.168.1.80", 8765), "http://192.168.1.80:8765");
});

test("usa el puerto por defecto cuando no se indica", () => {
  assert.equal(formatTvAddress("10.0.0.12"), `10.0.0.12:${DEFAULT_PORT}`);
  assert.equal(formatTvUrl("10.0.0.12", 0), `http://10.0.0.12:${DEFAULT_PORT}`);
});

test("devuelve vacío si todavía no hay IP", () => {
  assert.equal(formatTvAddress("", 8765), "");
  assert.equal(formatTvUrl(null, 8765), "");
});
