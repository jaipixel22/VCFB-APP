/**
 * Dirección del receptor de la TV. CommonJS puro para poder probarlo con
 * `node --test` sin depender de React Native.
 */

const DEFAULT_TV_PORT = 8765;
const TV_TOKEN_RE = /^[A-Za-z0-9_-]{6,128}$/;

function normalizeTvToken(value) {
  // La TV genera la clave en minúsculas; el teléfono puede escribirla en
  // mayúsculas, así que se unifica antes de validarla o enviarla.
  return String(value || "").trim().toLowerCase();
}

function isValidTvToken(value) {
  return TV_TOKEN_RE.test(normalizeTvToken(value));
}

function normalizeTvUrl(value) {
  let text = String(value || "").trim();
  if (!text) return "";

  if (!/^https?:\/\//i.test(text)) text = `http://${text}`;
  text = text.replace(/\/+$/, "");

  // Si el usuario escribe solo la IP, añade el puerto del receptor de la TV.
  const match = /^(https?:\/\/)([^/:]+)(:\d+)?$/i.exec(text);
  if (match && !match[3]) {
    text = `${match[1]}${match[2]}:${DEFAULT_TV_PORT}`;
  }

  return text;
}

function isValidTvUrl(value) {
  const match = /^https?:\/\/([A-Za-z0-9.-]+)(:(\d{1,5}))?$/i.exec(normalizeTvUrl(value));
  if (!match) return false;

  const port = Number(match[3] || 0);
  return port === 0 || (port >= 1 && port <= 65535);
}

function tvWodUrl(base) {
  return `${normalizeTvUrl(base)}/api/tv/wod`;
}

function tvHealthUrl(base) {
  return `${normalizeTvUrl(base)}/api/health`;
}

module.exports = {
  DEFAULT_TV_PORT,
  isValidTvToken,
  isValidTvUrl,
  normalizeTvToken,
  normalizeTvUrl,
  tvHealthUrl,
  tvWodUrl,
};
