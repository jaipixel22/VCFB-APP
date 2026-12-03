/**
 * Layout puro de la pizarra: columnas y tamaño de fuente adaptativo.
 * Prioriza una letra grande; si no cabe en 1..3 columnas, marca `needsScroll`.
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
  // Estimación conservadora: las fuentes de peso alto ocupan algo más de ancho.
  const charWidth = Math.max(1, fontSize * 0.62);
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
  padding,
  gap,
  cardPadding,
}) {
  const list = Array.isArray(blocks) ? blocks : [];

  const safeWidth = Math.max(320, Number(width) || 0);
  const safeHeight = Math.max(240, Number(height) || 0);
  const base = Math.min(safeWidth, safeHeight);
  const pad = Number.isFinite(padding)
    ? padding
    : clamp(Math.round(base * 0.026), 12, 40);
  const colGap = Number.isFinite(gap)
    ? gap
    : clamp(Math.round(base * 0.017), 8, 24);
  const cardPad = Number.isFinite(cardPadding)
    ? cardPadding
    : clamp(Math.round(base * 0.021), 10, 28);
  const safeHeader = Math.max(56, Number(headerHeight) || 0);
  const usableHeight = Math.max(120, safeHeight - safeHeader - pad * 2);

  // Techo proporcional a la pantalla: evita que un texto corto se muestre
  // gigante en 1080p/4K y mantiene legible el WOD a distancia.
  const maxBodyFontSize = clamp(
    Math.round(Math.min(safeWidth / 48, safeHeight / 30)),
    16,
    52,
  );
  const minReadableFontSize = clamp(Math.round(maxBodyFontSize * 0.55), 12, 20);

  function geometryFor(columns) {
    const rows = Math.max(1, Math.ceil(list.length / columns));
    const columnWidth = (safeWidth - pad * 2 - colGap * (columns - 1)) / columns;
    const slotHeight = (usableHeight - colGap * (rows - 1)) / rows;
    const innerWidth = Math.max(80, columnWidth - cardPad * 2);
    const innerHeight = Math.max(60, slotHeight - cardPad * 2 - 12);
    return { columns, rows, columnWidth, slotHeight, innerWidth, innerHeight };
  }

  function fontSizeFor(innerWidth, innerHeight) {
    for (let size = maxBodyFontSize; size >= 12; size -= 1) {
      const titleSize = Math.min(56, Math.max(14, Math.round(size * 1.1)));
      const fits = list.every((block) => {
        const titleHeight = estimateTextHeight(block?.title || "", innerWidth, titleSize, 1.15);
        const contentHeight = estimateTextHeight(block?.content || "", innerWidth, size, 1.3);
        return titleHeight + contentHeight + 10 <= innerHeight;
      });
      if (fits) return size;
    }
    return 12;
  }

  // Prueba 1..3 columnas y se queda con la que permita la letra más grande.
  // Empata a favor de menos columnas; si ninguna alcanza el mínimo legible,
  // mantiene esa fuente y la pizarra pasa a desplazarse con el control remoto.
  const maxColumns = clamp(list.length, 1, 3);
  let best = null;
  for (let columns = 1; columns <= maxColumns; columns += 1) {
    const geometry = geometryFor(columns);
    const bodyFontSize = fontSizeFor(geometry.innerWidth, geometry.innerHeight);
    if (!best || bodyFontSize > best.bodyFontSize) {
      best = { ...geometry, bodyFontSize };
    }
  }

  const needsScroll = best.bodyFontSize < minReadableFontSize;
  const bodyFontSize = needsScroll ? minReadableFontSize : best.bodyFontSize;

  return {
    ...best,
    bodyFontSize,
    titleFontSize: Math.min(56, Math.max(14, Math.round(bodyFontSize * 1.1))),
    padding: pad,
    gap: colGap,
    cardPadding: cardPad,
    needsScroll,
  };
}

module.exports = {
  chooseColumns,
  computeBoardLayout,
  estimateTextHeight,
  groupBlocks,
  lineCount,
};
