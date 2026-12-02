function formatDate(value) {
  if (!value) return "-";
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return new Intl.DateTimeFormat("es", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
    }
  }
  const fallback = new Date(text);
  if (Number.isNaN(fallback.getTime())) return text;
  return new Intl.DateTimeFormat("es", { day: "2-digit", month: "short", year: "numeric" }).format(fallback);
}

function formatMoney(value) {
  return new Intl.NumberFormat("es", { style: "currency", currency: "USD" }).format(Number(value || 0));
}

function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

module.exports = { formatDate, formatMoney, initials };
