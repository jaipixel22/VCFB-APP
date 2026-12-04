/**
 * Dominio local de Récords Máximos (RM) y marcas de resistencia.
 * CommonJS puro para poder probarlo con `node --test` sin React Native.
 */

const CATEGORIES = [
  { id: "levantamiento", label: "RM / Levantamientos", short: "RM" },
  { id: "resistencia", label: "Resistencia", short: "Resistencia" },
];

const VALUE_TYPES = [
  { id: "numero", label: "Número", hint: "Ej: 62.5 o 60,5" },
  { id: "tiempo", label: "Tiempo", hint: "Ej: 18'17\" o 20:28" },
  { id: "texto", label: "Texto / anotación", hint: "Ej: 59/105 o 50 (Snatch)" },
];

const NUMERIC_RE = /^\d{1,7}([.,]\d{1,3})?$/;
const TIME_RE = /^\d{1,3}([:'\u2019]\d{1,2}){1,2}["\u201d]?$/;

const DEFAULT_METRICS = [
  { nombre: "Snatch", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Clean & Jerk", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Back Squat", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Bench Press", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Military Press", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Front Squat", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Deadlift", categoria: "levantamiento", tipoValor: "numero", unidad: "kg" },
  { nombre: "Air Squat", categoria: "resistencia", tipoValor: "numero", unidad: "reps" },
  { nombre: "Pushups", categoria: "resistencia", tipoValor: "numero", unidad: "reps" },
  { nombre: "Situps", categoria: "resistencia", tipoValor: "numero", unidad: "reps" },
  { nombre: "Assisted Pullups", categoria: "resistencia", tipoValor: "numero", unidad: "reps" },
  { nombre: "3K", categoria: "resistencia", tipoValor: "tiempo", unidad: "min" },
  { nombre: "5K", categoria: "resistencia", tipoValor: "tiempo", unidad: "min" },
  { nombre: "Burpees", categoria: "resistencia", tipoValor: "numero", unidad: "reps" },
];

function slug(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "prueba";
}

function defaultMetrics() {
  const counters = {};
  return DEFAULT_METRICS.map((metric) => {
    const order = counters[metric.categoria] || 0;
    counters[metric.categoria] = order + 1;
    return {
      id: `rm_metric_${slug(metric.nombre)}`,
      nombre: metric.nombre,
      categoria: metric.categoria,
      tipoValor: metric.tipoValor,
      unidad: metric.unidad,
      orden: order,
      activo: true,
    };
  });
}

function categoryLabel(id) {
  const found = CATEGORIES.find((item) => item.id === id);
  return found ? found.label : "Otras";
}

function valueTypeLabel(id) {
  const found = VALUE_TYPES.find((item) => item.id === id);
  return found ? found.label : "Texto";
}

function cleanText(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\u0000/g, "").trim().slice(0, max);
}

function sortMetrics(metrics) {
  return [...(metrics || [])].sort((a, b) => {
    const byCategory = String(a.categoria).localeCompare(String(b.categoria));
    if (byCategory) return byCategory;
    const byOrder = Number(a.orden || 0) - Number(b.orden || 0);
    if (byOrder) return byOrder;
    return String(a.nombre).localeCompare(String(b.nombre), "es");
  });
}

function activeMetrics(metrics) {
  return sortMetrics((metrics || []).filter((metric) => metric.activo !== false));
}

function nextOrder(metrics, categoria) {
  const list = (metrics || []).filter((metric) => metric.categoria === categoria);
  return list.reduce((max, metric) => Math.max(max, Number(metric.orden || 0) + 1), 0);
}

function validateMetric(payload, metrics, editingId) {
  const nombre = cleanText(payload?.nombre, 60);
  const categoria = payload?.categoria;
  const tipoValor = payload?.tipoValor || "numero";
  const unidad = cleanText(payload?.unidad, 16);

  if (!nombre) return { ok: false, error: "Escribe el nombre de la prueba." };
  if (!CATEGORIES.some((item) => item.id === categoria)) {
    return { ok: false, error: "Selecciona RM o Resistencia." };
  }
  if (!VALUE_TYPES.some((item) => item.id === tipoValor)) {
    return { ok: false, error: "Selecciona el tipo de marca." };
  }
  const duplicated = (metrics || []).some(
    (metric) =>
      metric.categoria === categoria &&
      String(metric.nombre).toLowerCase() === nombre.toLowerCase() &&
      String(metric.id) !== String(editingId || ""),
  );
  if (duplicated) {
    return { ok: false, error: "Ya existe una prueba con ese nombre en la categoría." };
  }
  return {
    ok: true,
    metric: { nombre, categoria, tipoValor, unidad },
  };
}

function validateMark(tipoValor, value) {
  const valor = String(value ?? "").replace(/\u0000/g, "").trim();
  if (!valor) return { ok: false, error: "Escribe la marca." };
  if (tipoValor === "numero") {
    if (!NUMERIC_RE.test(valor)) {
      return { ok: false, error: "Solo un número, por ejemplo 62.5 o 60,5." };
    }
    return { ok: true, valor: valor.replace(",", ".") };
  }
  if (tipoValor === "tiempo") {
    if (!TIME_RE.test(valor)) {
      return { ok: false, error: "Usa un tiempo como 18'17\" o 20:28." };
    }
    return { ok: true, valor };
  }
  if (valor.length > 80) {
    return { ok: false, error: "La marca no puede superar 80 caracteres." };
  }
  return { ok: true, valor };
}

function findRecord(records, athleteId, metricId) {
  return (
    (records || []).find(
      (record) =>
        String(record.athleteId) === String(athleteId) &&
        String(record.metricId) === String(metricId),
    ) || null
  );
}

function upsertRecord(records, record) {
  const list = Array.isArray(records) ? records : [];
  const exists = list.some((item) => String(item.id) === String(record.id));
  if (exists) return list.map((item) => (String(item.id) === String(record.id) ? record : item));
  return [...list, record];
}

function removeRecord(records, athleteId, metricId) {
  return (records || []).filter(
    (record) =>
      !(
        String(record.athleteId) === String(athleteId) &&
        String(record.metricId) === String(metricId)
      ),
  );
}

function metricsByCategory(metrics, includeArchived = false) {
  const list = includeArchived ? sortMetrics(metrics) : activeMetrics(metrics);
  return CATEGORIES.map((category) => ({
    ...category,
    metrics: list.filter((metric) => metric.categoria === category.id),
  })).filter((group) => group.metrics.length > 0 || includeArchived);
}

function marksForAthlete(metrics, records, athleteId, includeArchived = false) {
  const list = includeArchived ? sortMetrics(metrics) : activeMetrics(metrics);
  return list.map((metric) => ({
    metric,
    record: findRecord(records, athleteId, metric.id),
  }));
}

function consolidate(athletes, metrics, records, categoria) {
  const list = activeMetrics(metrics).filter(
    (metric) => !categoria || metric.categoria === categoria,
  );
  const allowed = new Set(list.map((metric) => String(metric.id)));
  return (athletes || [])
    .map((athlete) => ({
      athlete,
      marks: list
        .map((metric) => ({
          metric,
          record: findRecord(records, athlete.id, metric.id),
        }))
        .filter((entry) => allowed.has(String(entry.metric.id)) && entry.record),
    }))
    .filter((entry) => entry.marks.length > 0)
    .sort((a, b) => String(a.athlete.nombre).localeCompare(String(b.athlete.nombre), "es"));
}

function countRecords(records, metricId) {
  return (records || []).filter((record) => String(record.metricId) === String(metricId)).length;
}

module.exports = {
  CATEGORIES,
  DEFAULT_METRICS,
  VALUE_TYPES,
  activeMetrics,
  categoryLabel,
  cleanText,
  consolidate,
  countRecords,
  defaultMetrics,
  findRecord,
  marksForAthlete,
  metricsByCategory,
  nextOrder,
  removeRecord,
  sortMetrics,
  upsertRecord,
  validateMark,
  validateMetric,
  valueTypeLabel,
};
