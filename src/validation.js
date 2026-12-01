(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VCFValidation = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const LIMITS = { athletes: 5000, plans: 100, payments: 20000, wods: 5000 };

  function cleanText(value, max) {
    if (typeof value !== "string") return "";
    return value.replace(/\u0000/g, "").trim().slice(0, max);
  }

  function cleanId(prefix, value, seen) {
    let id = cleanText(value, 80);
    if (!/^[A-Za-z0-9_-]+$/.test(id) || seen.has(id)) {
      const value = typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      id = `${prefix}_${value}`;
      while (seen.has(id)) id = `${prefix}_${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
    seen.add(id);
    return id;
  }

  function cleanDate(value) {
    const text = cleanText(value, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const date = new Date(`${text}T00:00:00Z`);
      if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text) return text;
    }
    return new Date().toISOString().slice(0, 10);
  }

  function cleanNumber(value, min, max, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  function normalizeState(data) {
    if (!data || typeof data !== "object") throw new Error("Formato inválido");
    const source = data.data && typeof data.data === "object" ? data.data : data;
    if (!Array.isArray(source.athletes) || !Array.isArray(source.plans) || !Array.isArray(source.payments) || !Array.isArray(source.wods)) {
      throw new Error("Formato inválido");
    }
    if (
      source.athletes.length > LIMITS.athletes ||
      source.plans.length > LIMITS.plans ||
      source.payments.length > LIMITS.payments ||
      source.wods.length > LIMITS.wods
    ) {
      throw new Error("Archivo demasiado grande");
    }

    const athleteIds = new Set();
    const planIds = new Set();
    const paymentIds = new Set();
    const wodIds = new Set();

    const athletes = source.athletes.slice(0, LIMITS.athletes).map((item) => {
      if (!item || typeof item !== "object") return null;
      const nombre = cleanText(item.nombre, 120);
      if (!nombre) return null;
      return {
        id: cleanId("ath", item.id, athleteIds),
        nombre,
        email: cleanText(item.email, 255),
        telefono: cleanText(item.telefono, 30),
        notas: cleanText(item.notas, 255),
      };
    }).filter(Boolean);

    const plans = source.plans.slice(0, LIMITS.plans).map((item) => {
      if (!item || typeof item !== "object") return null;
      const nombre = cleanText(item.nombre, 100);
      if (!nombre) return null;
      return {
        id: cleanId("plan", item.id, planIds),
        nombre,
        precio: Math.round(cleanNumber(item.precio, 0.01, 1000000, 1) * 100) / 100,
        duracionDias: Math.floor(cleanNumber(item.duracionDias, 1, 3650, 30)),
      };
    }).filter(Boolean);

    const payments = source.payments.slice(0, LIMITS.payments).map((item) => {
      if (!item || typeof item !== "object") return null;
      const athleteId = cleanText(item.athleteId, 80);
      if (!athleteId) return null;
      return {
        id: cleanId("pay", item.id, paymentIds),
        athleteId,
        planId: cleanText(item.planId, 80),
        monto: Math.round(cleanNumber(item.monto, 0, 1000000, 0) * 100) / 100,
        metodoPago: cleanText(item.metodoPago, 60) || "Otro",
        referencia: cleanText(item.referencia, 100),
        fechaPago: cleanDate(item.fechaPago),
        fechaInicio: cleanDate(item.fechaInicio),
        fechaFin: cleanDate(item.fechaFin),
      };
    }).filter(Boolean);

    const wods = source.wods.slice(0, LIMITS.wods).map((item) => {
      if (!item || typeof item !== "object") return null;
      const titulo = cleanText(item.titulo, 100);
      if (!titulo) return null;
      return {
        id: cleanId("wod", item.id, wodIds),
        titulo,
        tipo: cleanText(item.tipo, 50) || "Otros",
        fecha: cleanDate(item.fecha),
        descripcion: cleanText(item.descripcion, 1000),
        pinned: Boolean(item.pinned),
      };
    }).filter(Boolean);

    return { version: 1, athletes, plans, payments, wods };
  }

  function normalizeImported(raw) {
    const data = raw && raw.data && typeof raw.data === "object" ? raw.data : raw;
    return normalizeState(data);
  }

  return { cleanDate, cleanNumber, cleanText, normalizeImported, normalizeState };
});
