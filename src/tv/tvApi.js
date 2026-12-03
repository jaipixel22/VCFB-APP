import { normalizeTvToken, normalizeTvUrl, tvHealthUrl, tvWodUrl } from "./url.js";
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
    if (typeof body?.error === "string") return body.error;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) return body.detail[0].msg;
  } catch (error) {
    // La TV puede responder texto plano o vacío.
  }
  return "";
}

export async function sendWodToTv({ tvUrl, token, wod, timeoutMs = DEFAULT_TIMEOUT }) {
  const base = normalizeTvUrl(tvUrl);
  if (!base) throw new Error("Configura la dirección que muestra la TV.");
  const accessToken = normalizeTvToken(token);
  if (!accessToken) throw new Error("Configura la clave de acceso que muestra la TV.");

  const payload = buildWodPayload(wod);
  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(tvWodUrl(base), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-VCFB-Token": accessToken,
      },
      body: JSON.stringify(payload),
      signal: timeout.signal,
    });

    if (!response.ok) {
      const detail = await readError(response);
      throw new Error(detail || `La TV respondió ${response.status}.`);
    }

    return await response.json().catch(() => ({ ok: true }));
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("La TV no respondió a tiempo. Revisa que esté encendida y en el mismo Wi-Fi.");
    }
    if (error instanceof TypeError) {
      throw new Error(
        "No se pudo conectar con la TV. Revisa la dirección y que ambos estén en el mismo Wi-Fi.",
      );
    }
    throw error;
  } finally {
    timeout.clear();
  }
}

export async function checkTvServer(tvUrl, token, timeoutMs = 7000) {
  const base = normalizeTvUrl(tvUrl);
  if (!base) throw new Error("Escribe la dirección que muestra la TV.");

  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(tvHealthUrl(base), { signal: timeout.signal });
    if (!response.ok) throw new Error(`La TV respondió ${response.status}.`);

    const accessToken = normalizeTvToken(token);
    if (accessToken) {
      const authResponse = await fetch(tvWodUrl(base), {
        headers: { "X-VCFB-Token": accessToken },
        signal: timeout.signal,
      });
      if (authResponse.status === 401) {
        throw new Error("La clave de acceso no es válida.");
      }
      if (!authResponse.ok) {
        throw new Error(`La TV respondió ${authResponse.status}.`);
      }
    }

    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("La TV no respondió a tiempo.");
    }
    if (error instanceof TypeError) {
      throw new Error("No se pudo conectar con esa dirección.");
    }
    throw error;
  } finally {
    timeout.clear();
  }
}
