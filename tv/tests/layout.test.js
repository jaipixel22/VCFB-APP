const test = require("node:test");
const assert = require("node:assert/strict");

const {
  chooseColumns,
  computeBoardLayout,
  estimateTextHeight,
  groupBlocks,
  lineCount,
} = require("../src/layout.js");
const { formatLongDate, parseISODate } = require("../src/format.js");

test("elige 2 o 3 columnas según la cantidad de bloques", () => {
  assert.equal(chooseColumns(0), 1);
  assert.equal(chooseColumns(1), 1);
  assert.equal(chooseColumns(2), 2);
  assert.equal(chooseColumns(3), 3);
  assert.equal(chooseColumns(4), 2);
  assert.equal(chooseColumns(6), 3);
});

test("agrupa todos los bloques sin perder ninguno", () => {
  const blocks = Array.from({ length: 5 }, (_, index) => ({ title: `Bloque ${index}` }));
  const groups = groupBlocks(blocks, 3);
  assert.equal(groups.length, 3);
  assert.equal(groups.flat().length, blocks.length);
});

test("reduce la fuente cuando el WOD es más largo", () => {
  const base = { width: 1920, height: 1080, headerHeight: 140 };
  const short = computeBoardLayout({
    ...base,
    blocks: [{ title: "Metcon", content: "21-15-9 thrusters" }],
  });
  const long = computeBoardLayout({
    ...base,
    blocks: [
      {
        title: "Metcon",
        content: "12 min AMRAP de burpees, kettlebell swings y box jumps. ".repeat(40),
      },
    ],
  });

  assert.ok(short.bodyFontSize >= long.bodyFontSize);
  assert.ok(short.bodyFontSize <= 56);
  assert.ok(long.bodyFontSize >= 12);
});

test("adapta el tamaño de fuente y el espaciado al tamaño de la TV", () => {
  const blocks = [{ title: "Metcon", content: "21-15-9 thrusters" }];
  const small = computeBoardLayout({ blocks, width: 960, height: 540, headerHeight: 68 });
  const fullHd = computeBoardLayout({ blocks, width: 1920, height: 1080, headerHeight: 135 });
  const ultraHd = computeBoardLayout({ blocks, width: 3840, height: 2160, headerHeight: 270 });

  assert.ok(fullHd.bodyFontSize > small.bodyFontSize);
  assert.ok(ultraHd.bodyFontSize >= fullHd.bodyFontSize);
  assert.ok(fullHd.bodyFontSize < 56);
  assert.ok(fullHd.padding > small.padding);
  assert.ok(fullHd.gap > small.gap);
  assert.ok(fullHd.cardPadding > small.cardPadding);
  assert.equal(small.columns, 1);
});

test("usa más columnas cuando el texto no cabe a lo alto sin encoger la letra", () => {
  const blocks = Array.from({ length: 6 }, (_, index) => ({
    title: `Bloque ${index + 1}`,
    content: "12 min AMRAP de burpees, kettlebell swings y box jumps. ".repeat(3),
  }));
  const layout = computeBoardLayout({
    blocks,
    width: 1920,
    height: 1080,
    headerHeight: 135,
  });

  assert.ok(layout.columns >= 2);
  assert.ok(layout.columns <= 3);
  assert.ok(layout.bodyFontSize >= 18);
  assert.equal(layout.needsScroll, false);
});

test("mantiene la letra legible y activa el desplazamiento si no cabe", () => {
  const layout = computeBoardLayout({
    blocks: [
      {
        title: "Metcon",
        content: "12 min AMRAP de burpees, kettlebell swings y box jumps. ".repeat(200),
      },
    ],
    width: 1920,
    height: 1080,
    headerHeight: 135,
  });

  assert.equal(layout.needsScroll, true);
  assert.ok(layout.bodyFontSize >= 12);
});

test("estima más líneas y altura para textos largos", () => {
  const shortLines = lineCount("21-15-9 thrusters", 800, 32);
  const longLines = lineCount("burpees y kettlebell swings ".repeat(30), 800, 32);
  assert.ok(longLines > shortLines);
  assert.ok(estimateTextHeight("x".repeat(500), 800, 32) > estimateTextHeight("x", 800, 32));
});

test("formatea la fecha sin corrimiento de zona horaria", () => {
  assert.equal(formatLongDate("2026-12-02"), "Miércoles, 02 de diciembre de 2026");
  assert.equal(formatLongDate("2026-02-31"), "");
  assert.ok(parseISODate("2026-12-02"));
  assert.equal(parseISODate("2026-13-01"), null);
});
