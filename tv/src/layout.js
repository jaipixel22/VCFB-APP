/**
 * Layout puro de la pizarra: columnas y tamaño de fuente adaptativo.
 * Sin scroll: se elige la fuente más grande que hace caber todos los bloques.
 */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function chooseColumns(blockCount) {
  const count = Math.max(0, Math.floor(Number(blockCount) || 0));
  if (count <= 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  if (count === 4) return 2;
  return 3;
}

function groupBlocks(blocks, columns) {
  const list = Array.isArray(blocks) ? blocks : [];
  const count = clamp(
    Math.floor(Number(columns) || 1),
    1,
    Math.max(1, list.length || 1),
  );

  if (count <= 1) return list.length ? [list] : [];

  const perColumn = Math.ceil(list.length / count);
  const groups = [];
  for (let index = 0; index < count; index += 1) {
    const group = list.slice(index * perColumn, (index + 1) * perColumn);
    if (group.length) groups.push(group);
  }
  return groups;
}

function lineCount(text, width, fontSize) {
  const content = String(text || "");
  const usableWidth = Math.max(24, width);
  const charWidth = Math.max(1, fontSize * 0.58);
  const charsPerLine = Math.max(4, Math.floor(usableWidth / charWidth));

  return content.split("\n").reduce((total, line) => {
    const length = Math.max(1, line.trim().length);
    return total + Math.max(1, Math.ceil(length / charsPerLine));
  }, 0);
}

function estimateTextHeight(text, width, fontSize, lineHeightFactor = 1.22) {
  return lineCount(text, width, fontSize) * fontSize * lineHeightFactor;
}

function computeBoardLayout({
  blocks,
  width,
  height,
  headerHeight,
  padding = 28,
  gap = 18,
  cardPadding = 22,
}) {
  const list = Array.isArray(blocks) ? blocks : [];
  const columns = chooseColumns(list.length);
  const rows = Math.max(1, Math.ceil(list.length / columns));

  const safeWidth = Math.max(320, Number(width) || 0);
  const safeHeight = Math.max(240, Number(height) || 0);
  const usableHeight = Math.max(120, safeHeight - headerHeight - padding * 2);
  const columnWidth = (safeWidth - padding * 2 - gap * (columns - 1)) / columns;
  const slotHeight = (usableHeight - gap * (rows - 1)) / rows;
  const innerWidth = Math.max(80, columnWidth - cardPadding * 2);
  const innerHeight = Math.max(60, slotHeight - cardPadding * 2 - 14);

  let bodyFontSize = 12;
  for (let size = 56; size >= 12; size -= 1) {
    const titleSize = Math.min(64, Math.max(16, Math.round(size * 1.18)));
    const fits = list.every((block) => {
      const titleHeight = estimateTextHeight(block?.title || "", innerWidth, titleSize, 1.12);
      const contentHeight = estimateTextHeight(block?.content || "", innerWidth, size, 1.24);
      return titleHeight + contentHeight + 10 <= innerHeight;
    });
    if (fits) {
      bodyFontSize = size;
      break;
    }
  }

  return {
    columns,
    rows,
    bodyFontSize,
    titleFontSize: Math.min(64, Math.max(16, Math.round(bodyFontSize * 1.18))),
    columnWidth,
    slotHeight,
    innerWidth,
    innerHeight,
  };
}

module.exports = {
  chooseColumns,
  computeBoardLayout,
  estimateTextHeight,
  groupBlocks,
  lineCount,
};
