import { normalizeServerUrl } from "./config.js";
import { buildWodPayload } from "./wodPayload.js";

const DEFAULT_TIMEOUT = 10000;

function withTimeout(timeoutMs) {
  if (typeof AbortController === "undefined") return { signal: undefined, clear: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timer),
  };
}

async function readError(response) {
  try {
    const body = await response.json();
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg;
  } catch (error) {
    // El backend puede responder texto plano o vacío.
  }
  return "";
}

export async function sendWodToTv({ serverUrl, roomCode, wod, timeoutMs = DEFAULT_TIMEOUT }) {
  const base = normalizeServerUrl(serverUrl);
  if (!base) throw new Error("Configura la dirección del servidor de la TV.");

  const payload = buildWodPayload(wod, roomCode);
  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(`${base}/api/tv/wod`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: timeout.signal,
    });

    if (!response.ok) {
      const detail = await readError(response);
      throw new Error(detail || `El servidor respondió ${response.status}.`);
    }

    return await response.json().catch(() => ({ ok: true }));
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("La TV no respondió a tiempo. Revisa la red del box.");
    }
    if (error instanceof TypeError) {
      throw new Error("No se pudo conectar. Revisa la IP del servidor y el Wi-Fi.");
    }
    throw error;
  } finally {
    timeout.clear();
  }
}

export async function checkTvServer(serverUrl, timeoutMs = 7000) {
  const base = normalizeServerUrl(serverUrl);
  if (!base) throw new Error("Escribe la dirección del servidor.");

  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(`${base}/api/health`, { signal: timeout.signal });
    if (!response.ok) throw new Error(`El servidor respondió ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("El servidor no respondió a tiempo.");
    }
    if (error instanceof TypeError) {
      throw new Error("No se pudo conectar con esa dirección.");
    }
    throw error;
  } finally {
    timeout.clear();
  }
}
