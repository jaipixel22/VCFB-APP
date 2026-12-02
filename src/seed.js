const C = require("./core.js");

function uid(prefix) {
  const value = typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${value}`;
}

function defaultPlans() {
  return [
    { id: "plan_mensual", nombre: "Mensual", precio: 45, duracionDias: 30 },
    { id: "plan_quincenal", nombre: "Quincenal", precio: 25, duracionDias: 15 },
    { id: "plan_trimestral", nombre: "Trimestral", precio: 120, duracionDias: 90 },
    { id: "plan_diario", nombre: "Día suelto", precio: 5, duracionDias: 1 },
  ];
}

function emptyState(existingPlans) {
  const plans = Array.isArray(existingPlans) && existingPlans.length > 0
    ? existingPlans.map((plan) => ({ ...plan }))
    : defaultPlans();
  return { version: 1, athletes: [], plans, payments: [], wods: [] };
}

function seedState() {
  const today = C.todayISO();
  const athletes = [
    { id: "ath_ana", nombre: "Ana Torres", email: "ana.torres@example.com", telefono: "0414-1234567", notas: "Entrena en la mañana." },
    { id: "ath_carlos", nombre: "Carlos Pérez", email: "carlos.perez@example.com", telefono: "0424-7654321", notas: "Prefiere clases de fuerza." },
    { id: "ath_maria", nombre: "María Gómez", email: "maria.gomez@example.com", telefono: "0412-5550101", notas: "" },
    { id: "ath_jose", nombre: "José Ramírez", email: "jose.ramirez@example.com", telefono: "0416-8880202", notas: "Pendiente de su primer pago." },
    { id: "ath_luis", nombre: "Luis Mendoza", email: "luis.mendoza@example.com", telefono: "0426-3330303", notas: "Plan trimestral." },
    { id: "ath_sofia", nombre: "Sofía Herrera", email: "sofia.herrera@example.com", telefono: "0414-9990404", notas: "" },
    { id: "ath_diego", nombre: "Diego Salas", email: "diego.salas@example.com", telefono: "0424-1110505", notas: "Vence hoy." },
    { id: "ath_valentina", nombre: "Valentina Rojas", email: "valentina.rojas@example.com", telefono: "0412-2220606", notas: "Nueva atleta." },
  ];

  const payments = [
    ["pay_ana", "ath_ana", "plan_mensual", 45, "Pago Móvil", "001245", -12, 30],
    ["pay_carlos", "ath_carlos", "plan_mensual", 45, "Zelle", "Z-4821", -27, 30],
    ["pay_maria", "ath_maria", "plan_mensual", 45, "Efectivo", "", -36, 30],
    ["pay_luis", "ath_luis", "plan_trimestral", 120, "Transferencia", "TR-7782", -20, 90],
    ["pay_sofia", "ath_sofia", "plan_quincenal", 25, "Pago Móvil", "009812", -45, 15],
    ["pay_diego", "ath_diego", "plan_mensual", 45, "Efectivo", "", -29, 30],
  ].map(([id, athleteId, planId, monto, metodoPago, referencia, offset, duration]) => {
    const start = C.addDays(today, offset);
    return {
      id,
      athleteId,
      planId,
      monto,
      metodoPago,
      referencia,
      fechaPago: start,
      fechaInicio: start,
      fechaFin: C.endDate(start, duration),
    };
  });

  const wods = [
    {
      id: "wod_1",
      titulo: "Fuerza + Metcon",
      tipo: "Fuerza",
      fecha: today,
      descripcion: "Back squat 5x5 al 75%.\nLuego 12 min AMRAP: 8 burpees, 10 kettlebell swings, 12 box jumps.",
      pinned: true,
    },
    {
      id: "wod_2",
      titulo: "Remo y core",
      tipo: "Cardio",
      fecha: C.addDays(today, -1),
      descripcion: "5 rondas: 500 m remo, 20 sit-ups, 15 wall balls.",
      pinned: false,
    },
    {
      id: "wod_3",
      titulo: "Técnica de snatch",
      tipo: "Halterofilia",
      fecha: C.addDays(today, -2),
      descripcion: "Trabajo de técnica de snatch por posiciones. Finalizar con 8 min EMOM de 3 repeticiones al 70%.",
      pinned: false,
    },
  ];

  return { version: 1, athletes, plans: defaultPlans(), payments, wods };
}

module.exports = { defaultPlans, emptyState, seedState, uid };
