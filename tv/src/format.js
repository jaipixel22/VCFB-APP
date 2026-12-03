const DAYS = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function capitalize(text) {
  const value = String(text || "");
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function parseISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day, date };
}

function formatLongDate(value) {
  const parsed = parseISODate(value);
  if (!parsed) return "";
  const { year, month, day, date } = parsed;
  return `${capitalize(DAYS[date.getUTCDay()])}, ${String(day).padStart(2, "0")} de ${
    MONTHS[month - 1]
  } de ${year}`;
}

function formatShortDate(value) {
  const parsed = parseISODate(value);
  if (!parsed) return "";
  const { year, month, day } = parsed;
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

module.exports = {
  capitalize,
  formatLongDate,
  formatShortDate,
  parseISODate,
};
