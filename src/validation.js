const C = require("./core.js");
const Rm = require("./rm.js");

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VCFValidation = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const LIMITS = {
    athletes: 5000,
    plans: 100,
    payments: 20000,
    wods: 5000,
    rmMetrics: 200,
    rmRecords: 50000,
  };

  function cleanText(value, max) {
    if (typeof value !== "string") return "";
    return value.replace(/\u0000/g, "").trim().slice(0, max);
  }

  function cleanId(prefix, value, seen) {
    let id = cleanText(value, 80);
    if (!/^[A-Za-z0-9_-]+$/.test(id) || seen.has(id)) {
      const randomPart = typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.randomUUID
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      id = `${prefix}_${randomPart}`;
      while (seen.has(id)) id = `${prefix}_${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
    seen.add(id);
    return id;
  }

  function cleanDate(value, fallbackISO) {
    const text = cleanText(value, 10);
    if (C.isValidISODate(text)) return text;
    if (fallbackISO && C.isValidISODate(fallbackISO)) return fallbackISO;
    return C.todayISO();
  }

  function cleanNumber(value, min, max, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  function sanitizeAthleteFields(item) {
    return {
      nombre: cleanText(item?.nombre, 120),
      email: cleanText(item?.email, 255),
      telefono: cleanText(item?.telefono, 30),
      notas: cleanText(item?.notas, 255),
    };
  }

  function sanitizePlanFields(item) {
    return {
      nombre: cleanText(item?.nombre, 100),
      precio: Math.round(cleanNumber(item?.precio, 0.01, 1000000, 1) * 100) / 100,
      duracionDias: Math.floor(cleanNumber(item?.duracionDias, 1, 3650, 30)),
    };
  }

  function sanitizeWodFields(item) {
    return {
      titulo: cleanText(item?.titulo, 100),
      tipo: cleanText(item?.tipo, 50) || "Otros",
      fecha: cleanDate(item?.fecha),
      descripcion: cleanText(item?.descripcion, 1000),
      pinned: Boolean(item?.pinned),
    };
  }

  function sanitizeMetricFields(item) {
    const categoria = item?.categoria === "resistencia" ? "resistencia" : "levantamiento";
    const tipoValor = ["numero", "tiempo", "texto"].includes(item?.tipoValor)
      ? item.tipoValor
      : "numero";
    return {
      nombre: cleanText(item?.nombre, 60),
      categoria,
      tipoValor,
      unidad: cleanText(item?.unidad, 16),
      orden: Math.floor(cleanNumber(item?.orden, 0, 9999, 0)),
      activo: item?.activo !== false,
    };
  }

  function sanitizeRecordFields(item) {
    return {
      valor: cleanText(item?.valor, 80),
      nota: cleanText(item?.nota, 160),
      fecha: cleanDate(item?.fecha),
      updatedAt: cleanText(item?.updatedAt, 32) || cleanDate(item?.fecha),
    };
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
    const athleteIdMap = new Map();
    const planIdMap = new Map();

    const athletes = source.athletes.slice(0, LIMITS.athletes).map((item) => {
      if (!item || typeof item !== "object") return null;
      const fields = sanitizeAthleteFields(item);
      if (!fields.nombre) return null;
      const originalId = cleanText(item.id, 80);
      const id = cleanId("ath", item.id, athleteIds);
      if (originalId && !athleteIdMap.has(originalId)) athleteIdMap.set(originalId, id);
      return {
        id,
        ...fields,
      };
    }).filter(Boolean);

    const plans = source.plans.slice(0, LIMITS.plans).map((item) => {
      if (!item || typeof item !== "object") return null;
      const fields = sanitizePlanFields(item);
      if (!fields.nombre) return null;
      const originalId = cleanText(item.id, 80);
      const id = cleanId("plan", item.id, planIds);
      if (originalId && !planIdMap.has(originalId)) planIdMap.set(originalId, id);
      return {
        id,
        ...fields,
      };
    }).filter(Boolean);

    const payments = source.payments.slice(0, LIMITS.payments).map((item) => {
      if (!item || typeof item !== "object") return null;
      const athleteId = athleteIdMap.get(cleanText(item.athleteId, 80));
      if (!athleteId) return null;
      const planId = planIdMap.get(cleanText(item.planId, 80));
      if (!planId) return null;
      const fechaPago = cleanDate(item.fechaPago);
      const fechaInicio = cleanDate(item.fechaInicio, fechaPago);
      let fechaFin = cleanDate(item.fechaFin, fechaInicio);
      if (fechaFin < fechaInicio) fechaFin = fechaInicio;
      return {
        id: cleanId("pay", item.id, paymentIds),
        athleteId,
        planId,
        monto: Math.round(cleanNumber(item.monto, 0, 1000000, 0) * 100) / 100,
        metodoPago: cleanText(item.metodoPago, 60) || "Otro",
        referencia: cleanText(item.referencia, 100),
        fechaPago,
        fechaInicio,
        fechaFin,
      };
    }).filter(Boolean);

    const wods = source.wods.slice(0, LIMITS.wods).map((item) => {
      if (!item || typeof item !== "object") return null;
      const fields = sanitizeWodFields(item);
      if (!fields.titulo) return null;
      return {
        id: cleanId("wod", item.id, wodIds),
        ...fields,
      };
    }).filter(Boolean);

    const metricIdMap = new Map();
    const metricIds = new Set();
    const recordIds = new Set();
    const seenMetricNames = new Set();
    const sourceMetrics = Array.isArray(source.rmMetrics) ? source.rmMetrics : Rm.defaultMetrics();
    const rmMetrics = sourceMetrics
      .slice(0, LIMITS.rmMetrics)
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const fields = sanitizeMetricFields(item);
        if (!fields.nombre) return null;
        const dedupeKey = `${fields.categoria}:${fields.nombre.toLowerCase()}`;
        if (seenMetricNames.has(dedupeKey)) return null;
        seenMetricNames.add(dedupeKey);
        const originalId = cleanText(item.id, 80);
        const id = cleanId("rm_metric", item.id, metricIds);
        if (originalId && !metricIdMap.has(originalId)) metricIdMap.set(originalId, id);
        return { id, ...fields };
      })
      .filter(Boolean);

    const seenRecords = new Map();
    const sourceRecords = Array.isArray(source.rmRecords) ? source.rmRecords : [];
    const rmRecords = sourceRecords
      .slice(0, LIMITS.rmRecords)
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const athleteId = athleteIdMap.get(cleanText(item.athleteId, 80));
        const metricId = metricIdMap.get(cleanText(item.metricId, 80));
        if (!athleteId || !metricId) return null;
        const metric = rmMetrics.find((entry) => entry.id === metricId);
        if (!metric) return null;
        const fields = sanitizeRecordFields(item);
        const check = Rm.validateMark(metric.tipoValor, fields.valor);
        if (!check.ok) return null;
        const key = `${athleteId}:${metricId}`;
        const record = {
          id: cleanId("rm_record", item.id, recordIds),
          athleteId,
          metricId,
          valor: check.valor,
          nota: fields.nota,
          fecha: fields.fecha,
          updatedAt: fields.updatedAt,
        };
        seenRecords.set(key, record);
        return record;
      })
      .filter(Boolean);
    const dedupedRecords = Array.from(new Map(seenRecords.entries()).values());

    return {
      version: 1,
      athletes,
      plans,
      payments,
      wods,
      rmMetrics,
      rmRecords: dedupedRecords,
    };
  }

  function normalizeImported(raw) {
    const data = raw && raw.data && typeof raw.data === "object" ? raw.data : raw;
    return normalizeState(data);
  }

  return {
    LIMITS,
    cleanDate,
    cleanNumber,
    cleanText,
    normalizeImported,
    normalizeState,
    sanitizeAthleteFields,
    sanitizeMetricFields,
    sanitizePlanFields,
    sanitizeRecordFields,
    sanitizeWodFields,
  };
});
