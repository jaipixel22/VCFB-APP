import * as SecureStore from "expo-secure-store";
import {
  DEFAULT_TV_PORT,
  isValidTvToken,
  isValidTvUrl,
  normalizeTvToken,
  normalizeTvUrl,
} from "./url.js";

const ADDRESS_KEY = "vcfb_tv_address";
const TOKEN_KEY = "vcfb_tv_token";

export const EMPTY_TV_URL = "";
export const EMPTY_TV_TOKEN = "";
export {
  DEFAULT_TV_PORT,
  isValidTvToken,
  isValidTvUrl,
  normalizeTvToken,
  normalizeTvUrl,
};

export async function loadTvConfig() {
  const [storedAddress, storedToken] = await Promise.all([
    SecureStore.getItemAsync(ADDRESS_KEY).catch(() => null),
    SecureStore.getItemAsync(TOKEN_KEY).catch(() => null),
  ]);
  const normalized = normalizeTvUrl(storedAddress);
  const token = normalizeTvToken(storedToken);

  return {
    tvUrl: isValidTvUrl(normalized) ? normalized : EMPTY_TV_URL,
    token: isValidTvToken(token) ? token : EMPTY_TV_TOKEN,
  };
}

export async function saveTvConfig({ tvUrl, token }) {
  const normalized = normalizeTvUrl(tvUrl);
  const normalizedToken = normalizeTvToken(token);

  if (!normalized) {
    throw new Error("Escribe la dirección que muestra la TV.");
  }
  if (!isValidTvUrl(normalized)) {
    throw new Error("La dirección debe ser algo como http://192.168.1.80:8765.");
  }
  if (!isValidTvToken(normalizedToken)) {
    throw new Error("Escribe la clave de acceso que muestra la TV.");
  }

  await Promise.all([
    SecureStore.setItemAsync(ADDRESS_KEY, normalized),
    SecureStore.setItemAsync(TOKEN_KEY, normalizedToken),
  ]);
  return { tvUrl: normalized, token: normalizedToken };
}
