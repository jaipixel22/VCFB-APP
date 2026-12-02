const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/core.js");

test("calcula vencimientos de membresía", () => {
  assert.equal(C.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(C.endDate("2026-12-01", 30), "2026-12-30");
  assert.equal(C.diffDays("2026-12-01", "2026-12-31"), 30);
});

test("rechaza fechas de calendario imposibles", () => {
  assert.equal(C.isValidISODate("2026-02-28"), true);
  assert.equal(C.isValidISODate("2024-02-29"), true);
  assert.equal(C.isValidISODate("2026-02-29"), false);
  assert.equal(C.isValidISODate("2026-02-31"), false);
  assert.equal(C.isValidISODate("2026-13-01"), false);
  assert.equal(C.parseISO("2026-04-31"), null);
});

test("resuelve la ventana de pago respetando extensión o fecha exacta", () => {
  const payments = [
    { id: "p1", athleteId: "a1", fechaPago: "2026-11-20", fechaInicio: "2026-11-20", fechaFin: "2026-12-19" },
  ];
  const extended = C.resolvePaymentWindow(payments, "a1", "2026-12-02", 30, { extendFromLatest: true });
  assert.equal(extended.extended, true);
  assert.equal(extended.start, "2026-12-20");
  assert.equal(extended.end, "2027-01-18");

  const exact = C.resolvePaymentWindow(payments, "a1", "2026-10-01", 30, { extendFromLatest: false });
  assert.equal(exact.extended, false);
  assert.equal(exact.start, "2026-10-01");
  assert.equal(exact.end, "2026-10-30");
});

test("detecta atletas al día, vencidos y sin pago", () => {
  const payments = [
    { id: "p1", athleteId: "activo", fechaFin: "2026-12-20", fechaPago: "2026-11-21" },
    { id: "p2", athleteId: "vencido", fechaFin: "2026-11-25", fechaPago: "2026-10-27" },
  ];
  assert.equal(C.statusFor({ id: "activo" }, payments, "2026-12-01").key, "activo");
  assert.equal(C.statusFor({ id: "vencido" }, payments, "2026-12-01").key, "vencido");
  assert.equal(C.statusFor({ id: "nuevo" }, payments, "2026-12-01").key, "sin");
});

test("resume el panel, totales de caja y ordena WODs con anclados primero", () => {
  const state = {
    athletes: [{ id: "a", nombre: "Ana" }, { id: "b", nombre: "Luis" }],
    payments: [
      { id: "p1", athleteId: "a", monto: 45, fechaFin: "2026-12-30", fechaPago: "2026-12-01" },
      { id: "p2", athleteId: "a", monto: 25, fechaFin: "2026-11-15", fechaPago: "2026-11-01" },
    ],
  };
  const summary = C.dashboard(state, "2026-12-01");
  assert.equal(summary.total, 2);
  assert.equal(summary.active, 1);
  assert.equal(summary.owing, 1);

  const totals = C.paymentTotals(state.payments, "2026-12-01");
  assert.equal(totals.todayTotal, 45);
  assert.equal(totals.monthTotal, 45);

  assert.deepEqual(C.sortWods([
    { id: "w1", fecha: "2026-12-01", pinned: false },
    { id: "w2", fecha: "2026-11-20", pinned: true },
  ]).map((item) => item.id), ["w2", "w1"]);
});
