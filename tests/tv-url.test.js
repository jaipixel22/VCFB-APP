const test = require("node:test");
const assert = require("node:assert/strict");

const {
  DEFAULT_TV_PORT,
  isValidTvToken,
  isValidTvUrl,
  normalizeTvToken,
  normalizeTvUrl,
  tvHealthUrl,
  tvWodUrl,
} = require("../src/tv/url.js");

test("acepta la IP que muestra la TV y añade el puerto del receptor", () => {
  assert.equal(normalizeTvUrl("192.168.1.80"), `http://192.168.1.80:${DEFAULT_TV_PORT}`);
  assert.equal(normalizeTvUrl("192.168.1.80:8765"), `http://192.168.1.80:8765`);
  assert.equal(normalizeTvUrl("http://192.168.1.80:8765/"), "http://192.168.1.80:8765");
});

test("valida direcciones http de la TV", () => {
  assert.equal(isValidTvUrl("192.168.1.80"), true);
  assert.equal(isValidTvUrl("http://192.168.1.80:8765"), true);
  assert.equal(isValidTvUrl(""), false);
  assert.equal(isValidTvUrl("http://192.168.1.80:8765/api"), false);
  assert.equal(isValidTvUrl("192.168.1.80:99999"), false);
});

test("construye las rutas del receptor de la TV", () => {
  assert.equal(tvWodUrl("192.168.1.80"), "http://192.168.1.80:8765/api/tv/wod");
  assert.equal(tvHealthUrl("192.168.1.80"), "http://192.168.1.80:8765/api/health");
});

test("valida y normaliza la clave de acceso de la TV", () => {
  const token = "a1b2c3d4e5f60789";
  assert.equal(normalizeTvToken("  " + token + "  "), token);
  assert.equal(normalizeTvToken(token.toUpperCase()), token);
  assert.equal(isValidTvToken(token), true);
  assert.equal(isValidTvToken(token.toUpperCase()), true);
  assert.equal(isValidTvToken("abc-123_XYZ"), true);
  assert.equal(isValidTvToken("corta"), false);
  assert.equal(isValidTvToken("con espacios"), false);
  assert.equal(isValidTvToken(""), false);
  assert.equal(isValidTvToken(null), false);
});

test("el puerto de la TV coincide entre el móvil y la app de TV", () => {
  const TvAddress = require("../tv/src/address.js");
  assert.equal(DEFAULT_TV_PORT, 8765);
  assert.equal(TvAddress.DEFAULT_PORT, DEFAULT_TV_PORT);
});
