const test = require("node:test");
const assert = require("node:assert/strict");

const Rm = require("../src/rm.js");
const V = require("../src/validation.js");
const Seed = require("../src/seed.js");

test("el catálogo base separa levantamientos y resistencia", () => {
  const metrics = Rm.defaultMetrics();
  assert.equal(metrics.length, 14);
  assert.ok(metrics.every((metric) => metric.activo));
  assert.equal(metrics.filter((metric) => metric.categoria === "levantamiento").length, 7);
  assert.equal(metrics.filter((metric) => metric.categoria === "resistencia").length, 7);
  assert.ok(metrics.some((metric) => metric.nombre === "Snatch"));
  assert.ok(metrics.some((metric) => metric.nombre === "5K"));
  assert.equal(new Set(metrics.map((metric) => metric.id)).size, metrics.length);
});

test("valida números, tiempos y anotaciones de pizarra", () => {
  assert.deepEqual(Rm.validateMark("numero", " 62,5 "), { ok: true, valor: "62.5" });
  assert.equal(Rm.validateMark("numero", "59/105").ok, false);
  assert.equal(Rm.validateMark("numero", "").ok, false);
  assert.equal(Rm.validateMark("tiempo", "18'17\"").ok, true);
  assert.equal(Rm.validateMark("tiempo", "20:28").ok, true);
  assert.equal(Rm.validateMark("tiempo", "1:02:30").ok, true);
  assert.equal(Rm.validateMark("tiempo", "rápido").ok, false);
  assert.deepEqual(Rm.validateMark("texto", "59/105"), { ok: true, valor: "59/105" });
  assert.deepEqual(Rm.validateMark("texto", "50 (Snatch)"), {
    ok: true,
    valor: "50 (Snatch)",
  });
  assert.equal(Rm.validateMark("texto", "x".repeat(81)).ok, false);
});

test("valida y ordena el catálogo sin duplicar nombres", () => {
  const metrics = Rm.defaultMetrics();
  const duplicate = Rm.validateMetric(
    { nombre: "  snatch ", categoria: "levantamiento", tipoValor: "numero" },
    metrics,
  );
  assert.equal(duplicate.ok, false);

  const otherCategory = Rm.validateMetric(
    { nombre: "Snatch", categoria: "resistencia", tipoValor: "numero" },
    metrics,
  );
  assert.equal(otherCategory.ok, true);

  const ownName = Rm.validateMetric(
    { nombre: "Snatch", categoria: "levantamiento", tipoValor: "numero" },
    metrics,
    "rm_metric_snatch",
  );
  assert.equal(ownName.ok, true);

  const order = Rm.nextOrder(metrics, "resistencia");
  assert.equal(order, 7);
  const sorted = Rm.sortMetrics(metrics);
  assert.equal(sorted[0].categoria, "levantamiento");
});

test("agrupa, busca y consolida marcas por atleta", () => {
  const metrics = Rm.defaultMetrics();
  const records = [
    { id: "r1", athleteId: "a1", metricId: "rm_metric_snatch", valor: "62.5", updatedAt: "2026-12-01" },
    { id: "r2", athleteId: "a1", metricId: "rm_metric_5k", valor: "20'28\"", updatedAt: "2026-12-02" },
    { id: "r3", athleteId: "a2", metricId: "rm_metric_snatch", valor: "45", updatedAt: "2026-12-03" },
  ];
  const athletes = [
    { id: "a1", nombre: "Ana Torres" },
    { id: "a2", nombre: "Luis Mendoza" },
  ];

  assert.equal(Rm.findRecord(records, "a1", "rm_metric_snatch").valor, "62.5");
  assert.equal(Rm.findRecord(records, "a2", "rm_metric_5k"), null);

  const marks = Rm.marksForAthlete(metrics, records, "a1");
  assert.equal(marks.filter((entry) => entry.record).length, 2);

  const grouped = Rm.metricsByCategory(metrics);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].metrics.length, 7);

  const box = Rm.consolidate(athletes, metrics, records, "levantamiento");
  assert.equal(box.length, 2);
  assert.equal(box[0].athlete.nombre, "Ana Torres");
  assert.equal(box[0].marks[0].record.valor, "62.5");

  const upserted = Rm.upsertRecord(records, { ...records[0], valor: "65" });
  assert.equal(Rm.findRecord(upserted, "a1", "rm_metric_snatch").valor, "65");
  assert.equal(Rm.removeRecord(upserted, "a1", "rm_metric_snatch").length, 2);
});

test("emptyState conserva el catálogo RM y borra marcas", () => {
  const wiped = Seed.emptyState();
  assert.equal(wiped.rmMetrics.length, 14);
  assert.deepEqual(wiped.rmRecords, []);

  const custom = [{ id: "rm_metric_custom", nombre: "Custom", categoria: "resistencia", tipoValor: "numero", unidad: "reps", orden: 0, activo: true }];
  const preserved = Seed.emptyState(undefined, custom);
  assert.equal(preserved.rmMetrics.length, 1);
  assert.equal(preserved.rmMetrics[0].nombre, "Custom");
  assert.deepEqual(preserved.rmRecords, []);
});

test("la demo incluye marcas RM válidas y coherentes", () => {
  const seed = Seed.seedState();
  const clean = V.normalizeState(seed);
  assert.equal(clean.rmMetrics.length, 14);
  assert.equal(clean.rmRecords.length, seed.rmRecords.length);
  const metricIds = new Set(clean.rmMetrics.map((metric) => metric.id));
  const athleteIds = new Set(clean.athletes.map((athlete) => athlete.id));
  for (const record of clean.rmRecords) {
    assert.ok(metricIds.has(record.metricId));
    assert.ok(athleteIds.has(record.athleteId));
    const metric = clean.rmMetrics.find((item) => item.id === record.metricId);
    assert.equal(Rm.validateMark(metric.tipoValor, record.valor).ok, true);
  }
});

test("normaliza respaldos antiguos sin sección RM", () => {
  const clean = V.normalizeImported({
    athletes: [{ id: "ath_1", nombre: "Ana" }],
    plans: [{ id: "plan_x", nombre: "Mensual", precio: 45, duracionDias: 30 }],
    payments: [],
    wods: [],
  });
  assert.equal(clean.rmMetrics.length, 14);
  assert.deepEqual(clean.rmRecords, []);
});

test("remapea marcas importadas y descarta referencias inválidas", () => {
  const clean = V.normalizeImported({
    athletes: [{ id: "ath_1", nombre: "Ana" }],
    plans: [],
    payments: [],
    wods: [],
    rmMetrics: [
      { id: "rm_old", nombre: "Snatch", categoria: "levantamiento", tipoValor: "numero", unidad: "kg", orden: 0, activo: true },
      { id: "rm_bad", nombre: "", categoria: "levantamiento", tipoValor: "numero" },
    ],
    rmRecords: [
      { id: "rec_1", athleteId: "ath_1", metricId: "rm_old", valor: "60,5", nota: "PR", fecha: "2026-12-01" },
      { id: "rec_2", athleteId: "ath_1", metricId: "rm_bad", valor: "50", fecha: "2026-12-01" },
      { id: "rec_3", athleteId: "ath_1", metricId: "rm_old", valor: "62", fecha: "2026-12-02" },
      { id: "rec_4", athleteId: "ath_1", metricId: "rm_old", valor: "no-numero", fecha: "2026-12-03" },
      { id: "rec_5", athleteId: "ath_missing", metricId: "rm_old", valor: "40", fecha: "2026-12-01" },
    ],
  });

  assert.equal(clean.rmMetrics.length, 1);
  assert.equal(clean.rmMetrics[0].nombre, "Snatch");
  assert.equal(clean.rmRecords.length, 1);
  assert.equal(clean.rmRecords[0].metricId, clean.rmMetrics[0].id);
  assert.equal(clean.rmRecords[0].valor, "62");
});

test("normaliza el estado actual con marcas editables", () => {
  const seed = Seed.seedState();
  const next = {
    ...seed,
    rmRecords: [
      ...seed.rmRecords,
      { id: "rm_new", athleteId: "ath_ana", metricId: "rm_metric_deadlift", valor: "140", nota: "", fecha: "2026-12-03", updatedAt: "2026-12-03" },
    ],
  };
  const clean = V.normalizeState(next);
  assert.equal(clean.rmRecords.length, seed.rmRecords.length + 1);
  const mark = Rm.findRecord(clean.rmRecords, "ath_ana", "rm_metric_deadlift");
  assert.equal(mark.valor, "140");
  assert.equal(clean.rmMetrics.find((metric) => metric.id === "rm_metric_deadlift").activo, true);
});
