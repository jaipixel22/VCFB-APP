const dark = {
  mode: "dark",
  bg: "#0B0B0D",
  surface: "#1F1F24",
  surfaceAlt: "#151519",
  border: "rgba(242,242,242,0.14)",
  text: "#F2F2F2",
  muted: "rgba(242,242,242,0.62)",
  accent: "#FF4D4D",
  accentDeep: "#C1121F",
  onAccent: "#0B0B0D",
  green: "#2DD4BF",
  warm: "#FBBF24",
  danger: "#FF6B6B",
};

const light = {
  mode: "light",
  bg: "#F2F2F2",
  surface: "#FFFFFF",
  surfaceAlt: "#E9E9EC",
  border: "rgba(11,11,13,0.14)",
  text: "#0B0B0D",
  muted: "rgba(11,11,13,0.62)",
  accent: "#D90429",
  accentDeep: "#C1121F",
  onAccent: "#FFFFFF",
  green: "#0F766E",
  warm: "#B45309",
  danger: "#B42318",
};

function palette(mode) {
  return mode === "light" ? light : dark;
}

module.exports = { dark, light, palette };
