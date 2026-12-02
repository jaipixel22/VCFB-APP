(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VCFCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DAY_MS = 86400000;

  function parseISO(value) {
    const text = String(value || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
    const [year, month, day] = text.split("-").map(Number);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }
    return date;
  }

  function isValidISODate(value) {
    return parseISO(value) !== null;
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
    const duration = Math.max(1, Math.floor(Number(durationDays) || 1));
    return addDays(startISO, duration - 1);
  }

  function latestPaymentFor(payments, athleteId, excludePaymentId) {
    return (payments || [])
      .filter(
        (payment) =>
          String(payment.athleteId) === String(athleteId) &&
          (!excludePaymentId || String(payment.id) !== String(excludePaymentId)),
      )
      .sort((a, b) => {
        const byEnd = String(b.fechaFin).localeCompare(String(a.fechaFin));
        if (byEnd) return byEnd;
        return String(b.fechaPago).localeCompare(String(a.fechaPago));
      })[0] || null;
  }

  function resolvePaymentWindow(payments, athleteId, requestedStartISO, durationDays, options = {}) {
    const extendFromLatest = options.extendFromLatest !== false;
    const latest = latestPaymentFor(payments, athleteId, options.excludePaymentId);
    const shouldExtend = Boolean(
      extendFromLatest &&
        latest &&
        isValidISODate(latest.fechaFin) &&
        isValidISODate(requestedStartISO) &&
        latest.fechaFin >= requestedStartISO,
    );
    const start = shouldExtend ? addDays(latest.fechaFin, 1) : requestedStartISO;
    const end = isValidISODate(start) ? endDate(start, durationDays) : null;
    return { start, end, extended: shouldExtend, latest };
  }

  function statusFor(athlete, payments, today) {
    const payment = latestPaymentFor(payments, athlete.id);
    if (!payment) {
      return { key: "sin", label: "Debe mensualidad", owing: true, days: null, payment: null };
    }
    const days = diffDays(today, payment.fechaFin);
    if (days === null) {
      return { key: "sin", label: "Debe mensualidad", owing: true, days: null, payment: null };
    }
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
    return [...(payments || [])].sort((a, b) => {
      const byDate = String(b.fechaPago).localeCompare(String(a.fechaPago));
      if (byDate) return byDate;
      return String(b.fechaFin).localeCompare(String(a.fechaFin));
    });
  }

  function sortWods(wods) {
    return [...(wods || [])].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return String(b.fecha).localeCompare(String(a.fecha));
    });
  }

  function paymentTotals(payments, today) {
    const date = today || todayISO();
    const monthPrefix = date.slice(0, 7);
    let todayTotal = 0;
    let monthTotal = 0;
    for (const payment of payments || []) {
      const amount = Number(payment.monto || 0);
      if (!Number.isFinite(amount)) continue;
      if (payment.fechaPago === date) todayTotal += amount;
      if (String(payment.fechaPago || "").startsWith(monthPrefix)) monthTotal += amount;
    }
    return {
      todayTotal: Math.round(todayTotal * 100) / 100,
      monthTotal: Math.round(monthTotal * 100) / 100,
      count: (payments || []).length,
    };
  }

  return {
    addDays,
    dashboard,
    diffDays,
    endDate,
    isValidISODate,
    latestPaymentFor,
    parseISO,
    paymentTotals,
    resolvePaymentWindow,
    rowsFor,
    sortPayments,
    sortWods,
    statusFor,
    todayISO,
  };
});
