const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/core.js");

test("calcula vencimientos de membresía", () => {
  assert.equal(C.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(C.endDate("2026-12-01", 30), "2026-12-30");
  assert.equal(C.diffDays("2026-12-01", "2026-12-31"), 30);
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

test("resume el panel y ordena WODs con anclados primero", () => {
  const state = {
    athletes: [{ id: "a" }, { id: "b" }],
    payments: [{ id: "p", athleteId: "a", fechaFin: "2026-12-30", fechaPago: "2026-12-01" }],
  };
  const summary = C.dashboard(state, "2026-12-01");
  assert.equal(summary.total, 2);
  assert.equal(summary.active, 1);
  assert.equal(summary.owing, 1);
  assert.deepEqual(C.sortWods([
    { id: "w1", fecha: "2026-12-01", pinned: false },
    { id: "w2", fecha: "2026-11-20", pinned: true },
  ]).map((item) => item.id), ["w2", "w1"]);
});
