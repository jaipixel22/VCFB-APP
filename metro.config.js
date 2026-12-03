const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// `backend/` y `tv/` son proyectos independientes dentro del monorepo.
// Se excluyen del bundler móvil para evitar colisiones de Haste/duplicados.
function pathPattern(directory) {
  const root = path.resolve(__dirname, directory).replace(/\\/g, "/");
  const segments = root
    .split("/")
    .filter(Boolean)
    .map((segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^[/\\\\]?${segments.join("[\\\\/]")}[\\\\/]`);
}

config.resolver.blockList = ["backend", "tv"].map(pathPattern);

module.exports = config;
