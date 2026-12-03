/**
 * Utilidades puras de dirección del receptor (probadas con node --test).
 */

const DEFAULT_PORT = 8765;

function formatTvAddress(address, port) {
  const host = String(address || "").trim();
  if (!host) return "";
  const value = Number(port) || DEFAULT_PORT;
  return `${host}:${value}`;
}

function formatTvUrl(address, port) {
  const formatted = formatTvAddress(address, port);
  return formatted ? `http://${formatted}` : "";
}

module.exports = {
  DEFAULT_PORT,
  formatTvAddress,
  formatTvUrl,
};
