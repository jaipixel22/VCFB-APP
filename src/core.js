(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VCFCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DAY_MS = 86400000;

  function parseISO(value) {
    const parts = String(value || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) return null;
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  }

  function dateToISO(date) {
    return date.toISOString().slice(0, 10);
  }

  function todayISO(base) {
    const now = base instanceof Date ? base : new Date();
    return dateToISO(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
  }

  function addDays(iso, days) {
    const date = parseISO(iso);
    if (!date) return iso;
    date.setUTCDate(date.getUTCDate() + Number(days || 0));
    return dateToISO(date);
  }

  function diffDays(fromISO, toISO) {
    const from = parseISO(fromISO);
    const to = parseISO(toISO);
    if (!from || !to) return null;
    return Math.round((to.getTime() - from.getTime()) / DAY_MS);
  }

  function endDate(startISO, durationDays) {
    const duration = Math.max(1, Number(durationDays) || 1);
    return addDays(startISO, duration - 1);
  }

  function latestPaymentFor(payments, athleteId) {
    return payments
      .filter((payment) => String(payment.athleteId) === String(athleteId))
      .sort((a, b) => {
        const byEnd = String(b.fechaFin).localeCompare(String(a.fechaFin));
        if (byEnd) return byEnd;
        return String(b.fechaPago).localeCompare(String(a.fechaPago));
      })[0] || null;
  }

  function statusFor(athlete, payments, today) {
    const payment = latestPaymentFor(payments, athlete.id);
    if (!payment) {
      return { key: "sin", label: "Debe mensualidad", owing: true, days: null, payment: null };
    }
    const days = diffDays(today, payment.fechaFin);
    if (days >= 0) {
      return {
        key: "activo",
        label: days === 0 ? "Vence hoy" : "Al día",
        owing: false,
        days,
        payment,
      };
    }
    return {
      key: "vencido",
      label: "Mensualidad vencida",
      owing: true,
      days,
      payment,
    };
  }

  function rowsFor(state, today) {
    const date = today || todayISO();
    return (state.athletes || [])
      .map((athlete) => ({
        ...athlete,
        status: statusFor(athlete, state.payments || [], date),
      }))
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
  }

  function dashboard(state, today) {
    const rows = rowsFor(state, today);
    const active = rows.filter((row) => !row.status.owing).length;
    const owing = rows.filter((row) => row.status.owing).length;
    const expiring = rows.filter(
      (row) => !row.status.owing && row.status.days !== null && row.status.days <= 7,
    ).length;
    const attention = rows
      .filter((row) => row.status.owing || (row.status.days !== null && row.status.days <= 7))
      .sort((a, b) => {
        if (a.status.owing !== b.status.owing) return a.status.owing ? -1 : 1;
        const aDays = a.status.days === null ? 9999 : a.status.days;
        const bDays = b.status.days === null ? 9999 : b.status.days;
        return aDays - bDays;
      });
    return { total: rows.length, active, owing, expiring, rows, attention };
  }

  function sortPayments(payments) {
    return [...payments].sort((a, b) => {
      const byDate = String(b.fechaPago).localeCompare(String(a.fechaPago));
      if (byDate) return byDate;
      return String(b.fechaFin).localeCompare(String(a.fechaFin));
    });
  }

  function sortWods(wods) {
    return [...wods].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return String(b.fecha).localeCompare(String(a.fecha));
    });
  }

  return {
    addDays,
    dashboard,
    diffDays,
    endDate,
    latestPaymentFor,
    rowsFor,
    sortPayments,
    sortWods,
    statusFor,
    todayISO,
  };
});
