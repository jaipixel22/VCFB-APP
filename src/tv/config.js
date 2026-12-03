import * as SecureStore from "expo-secure-store";

const SERVER_KEY = "vcfb_tv_server_url";
const ROOM_KEY = "vcfb_tv_room_code";

export const DEFAULT_SERVER_URL = "http://192.168.1.100:8000";
export const EMPTY_ROOM_CODE = "";

export function normalizeServerUrl(value) {
  let text = String(value || "").trim();
  if (!text) return "";
  if (!/^https?:\/\//i.test(text)) text = `http://${text}`;
  return text.replace(/\/+$/, "");
}

export function isValidRoomCode(value) {
  return /^\d{4}$/.test(String(value || "").trim());
}

export async function loadTvConfig() {
  const [serverUrl, roomCode] = await Promise.all([
    SecureStore.getItemAsync(SERVER_KEY).catch(() => null),
    SecureStore.getItemAsync(ROOM_KEY).catch(() => null),
  ]);

  return {
    serverUrl: normalizeServerUrl(serverUrl) || DEFAULT_SERVER_URL,
    roomCode: isValidRoomCode(roomCode) ? String(roomCode).trim() : EMPTY_ROOM_CODE,
  };
}

export async function saveTvConfig({ serverUrl, roomCode }) {
  const normalizedUrl = normalizeServerUrl(serverUrl);
  const normalizedRoom = String(roomCode || "").trim();

  if (!normalizedUrl) {
    throw new Error("Escribe la dirección del servidor.");
  }
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    throw new Error("La dirección debe empezar por http:// o https://.");
  }
  if (!isValidRoomCode(normalizedRoom)) {
    throw new Error("El código de sala debe tener 4 dígitos.");
  }

  await Promise.all([
    SecureStore.setItemAsync(SERVER_KEY, normalizedUrl),
    SecureStore.setItemAsync(ROOM_KEY, normalizedRoom),
  ]);

  return { serverUrl: normalizedUrl, roomCode: normalizedRoom };
}
