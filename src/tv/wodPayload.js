/**
 * Convierte el WOD local del móvil en el payload que consume el backend/TV.
 * Se mantiene en CommonJS puro para poder probarlo con `node --test`.
 */

const HEADING_RE =
  /^\s*(warm[\s-]?up|calentamiento|movilidad|strength|fuerza|halterofilia|weightlifting|metcon|wod|acondicionamiento|cardio|gimnasia|gymnastics|accessory|accesorio|core|finisher|notas?|notes?)\s*(?:[:\-–]\s*(.*))?$/i;

const HEADING_MAP = {
  "warm up": "Warm-up",
  warmup: "Warm-up",
  calentamiento: "Warm-up",
  movilidad: "Warm-up",
  strength: "Strength",
  fuerza: "Strength",
  halterofilia: "Halterofilia",
  weightlifting: "Halterofilia",
  metcon: "Metcon",
  wod: "Metcon",
  acondicionamiento: "Metcon",
  cardio: "Cardio",
  gimnasia: "Gimnasia",
  gymnastics: "Gimnasia",
  accessory: "Accesorio",
  accesorio: "Accesorio",
  core: "Core",
  finisher: "Finisher",
  nota: "Notas",
  notas: "Notas",
  note: "Notas",
  notes: "Notas",
};

function normalizeHeading(raw) {
  const key = String(raw || "")
    .toLowerCase()
    .replace(/[\s-]+/g, " ")
    .trim();
  if (HEADING_MAP[key]) return HEADING_MAP[key];
  return String(raw || "")
    .trim()
    .replace(/^\w/, (char) => char.toUpperCase());
}

function parseBlocks(descripcion, fallbackTitle) {
  const text = String(descripcion || "")
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .trim();

  if (!text) return [];

  const fallback = String(fallbackTitle || "Entrenamiento").trim() || "Entrenamiento";
  const lines = text.split("\n");
  const blocks = [];
  let current = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const heading = line.match(HEADING_RE);
    const inlineContent = heading?.[2]?.trim() || "";
    const isExplicitHeading = Boolean(heading && heading[2] !== undefined);

    // Una palabra como "Movilidad" solo es encabezado si le sigue contenido.
    // Si la siguiente línea ya es otro encabezado, se trata como contenido.
    let nextIsHeading = false;
    if (heading && !inlineContent) {
      for (let probe = index + 1; probe < lines.length; probe += 1) {
        if (!lines[probe].trim()) continue;
        nextIsHeading = HEADING_RE.test(lines[probe]);
        break;
      }
    }

    const treatAsHeading = Boolean(heading) && (isExplicitHeading || !nextIsHeading);

    if (treatAsHeading) {
      if (current && current.content.trim()) blocks.push(current);
      current = {
        title: normalizeHeading(heading[1]),
        content: inlineContent,
      };
    } else if (current) {
      current.content += `${current.content ? "\n" : ""}${line}`;
    } else {
      current = { title: fallback, content: line };
    }
  }

  if (current) {
    current.content = current.content.trim();
    if (current.content) blocks.push(current);
  }

  const cleaned = blocks
    .filter((block) => block.content)
    .slice(0, 24)
    .map((block) => ({
      title: block.title.slice(0, 80),
      content: block.content.slice(0, 5000),
    }));

  if (cleaned.length > 0) return cleaned;

  return [{ title: fallback.slice(0, 80), content: text.slice(0, 5000) }];
}

function findWodForToday(wods, todayISO) {
  const today = String(todayISO || "");
  const candidates = (Array.isArray(wods) ? wods : []).filter(
    (wod) => String(wod?.fecha || "") === today,
  );
  if (candidates.length === 0) return null;
  return candidates.find((wod) => Boolean(wod.pinned)) || candidates[0];
}

function buildWodPayload(wod, roomCode) {
  const title = String(wod?.titulo || "").trim();
  if (!title) throw new Error("El WOD no tiene título.");

  const date = String(wod?.fecha || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("El WOD no tiene una fecha válida.");
  }

  const room = String(roomCode || "").trim();
  if (!/^\d{4}$/.test(room)) {
    throw new Error("El código de sala debe tener 4 dígitos.");
  }

  const blocks = parseBlocks(wod?.descripcion, wod?.tipo || "Entrenamiento");
  if (blocks.length === 0) {
    throw new Error("El WOD no tiene contenido para enviar.");
  }

  return {
    roomCode: room,
    title: title.slice(0, 200),
    date,
    type: wod?.tipo ? String(wod.tipo).slice(0, 80) : null,
    blocks,
    notes: null,
    sentAt: new Date().toISOString(),
    source: "VCFB-APP",
  };
}

module.exports = {
  HEADING_RE,
  buildWodPayload,
  findWodForToday,
  normalizeHeading,
  parseBlocks,
};
