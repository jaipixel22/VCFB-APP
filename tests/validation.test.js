const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../src/validation.js");
const Seed = require("../src/seed.js");

test("normaliza respaldos importados y elimina contenido peligroso", () => {
  const raw = {
    data: {
      athletes: [{
        id: "<script>",
        nombre: "  Ana Torres  ",
        email: "ana@example.com",
        telefono: "0414-1234567",
        notas: "a".repeat(1000),
      }],
      plans: [{ id: "plan_x", nombre: "Mensual", precio: "45.999", duracionDias: "30" }],
      payments: [{
        id: "pay_1",
        athleteId: "ath_1",
        planId: "plan_x",
        monto: 45,
        fechaPago: "2026-12-01",
        fechaInicio: "2026-12-10",
        fechaFin: "2026-12-05",
      }],
      wods: [],
    },
  };
  const clean = V.normalizeImported(raw);
  assert.match(clean.athletes[0].id, /^ath_[A-Za-z0-9_-]+$/);
  assert.equal(clean.athletes[0].nombre, "Ana Torres");
  assert.equal(clean.athletes[0].notas.length, 255);
  assert.equal(clean.plans[0].precio, 46);
  assert.equal(clean.plans[0].duracionDias, 30);
  assert.equal(clean.payments[0].fechaFin, "2026-12-10");
});

test("rechaza formatos inválidos y archivos excesivos", () => {
  assert.throws(() => V.normalizeImported({ athletes: [] }), /Formato inválido/);
  const big = { athletes: new Array(5001).fill({ nombre: "X" }), plans: [], payments: [], wods: [] };
  assert.throws(() => V.normalizeImported(big), /demasiado grande/);
});

test("emptyState conserva planes personalizados cuando se pasan", () => {
  const customPlans = [{ id: "plan_vip", nombre: "VIP", precio: 80, duracionDias: 30 }];
  const wiped = Seed.emptyState(customPlans);
  assert.deepEqual(wiped.athletes, []);
  assert.deepEqual(wiped.payments, []);
  assert.deepEqual(wiped.wods, []);
  assert.deepEqual(wiped.plans, customPlans);
  assert.equal(Seed.emptyState().plans.length, 4);
});

test("la demo tiene pagos y WODs coherentes", () => {
  const seed = Seed.seedState();
  assert.equal(seed.athletes.length, 8);
  assert.equal(seed.payments.length, 6);
  assert.equal(seed.wods.length, 3);
  assert.equal(seed.payments.every((payment) => /^\d{4}-\d{2}-\d{2}$/.test(payment.fechaFin)), true);
});
