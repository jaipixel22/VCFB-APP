import { normalizeServerUrl } from "./config.js";

const RETRY_MS = 3000;
const PING_MS = 20000;

function withTimeout(timeoutMs) {
  if (typeof AbortController === "undefined") return { signal: undefined, clear: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timer),
  };
}

export function buildWsUrl(serverUrl, roomCode) {
  const base = normalizeServerUrl(serverUrl);
  if (!base) return "";
  const wsBase = base.replace(/^http/i, "ws");
  return `${wsBase}/ws/tv?room=${encodeURIComponent(String(roomCode || ""))}`;
}

export async function fetchActiveWod({ serverUrl, roomCode, timeoutMs = 8000 }) {
  const base = normalizeServerUrl(serverUrl);
  if (!base) return null;

  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(
      `${base}/api/tv/wod?room=${encodeURIComponent(String(roomCode || ""))}`,
      { signal: timeout.signal },
    );

    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`El servidor respondió ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") return null;
    throw error;
  } finally {
    timeout.clear();
  }
}

export async function checkServer(serverUrl, timeoutMs = 7000) {
  const base = normalizeServerUrl(serverUrl);
  if (!base) throw new Error("Escribe la dirección del servidor.");

  const timeout = withTimeout(timeoutMs);

  try {
    const response = await fetch(`${base}/api/health`, { signal: timeout.signal });
    if (!response.ok) throw new Error(`El servidor respondió ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("El servidor no respondió a tiempo.");
    if (error instanceof TypeError) throw new Error("No se pudo conectar con esa dirección.");
    throw error;
  } finally {
    timeout.clear();
  }
}

/**
 * Abre el WebSocket de la sala y reconecta cada 3 s si se cae el Wi-Fi.
 * Nunca limpia el último WOD: eso lo decide el consumidor.
 */
export function openWodSocket({ serverUrl, roomCode, onWod, onStatus }) {
  const url = buildWsUrl(serverUrl, roomCode);
  let socket = null;
  let retryTimer = null;
  let pingTimer = null;
  let closed = false;

  function clearRetry() {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  }

  function clearPing() {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  }

  function scheduleReconnect() {
    if (closed) return;
    clearRetry();
    retryTimer = setTimeout(connect, RETRY_MS);
  }

  function connect() {
    if (closed) return;
    onStatus?.("connecting");

    try {
      socket = new WebSocket(url);
    } catch (error) {
      scheduleReconnect();
      return;
    }

    socket.onopen = () => {
      if (closed) return;
      onStatus?.("connected");
      clearPing();
      pingTimer = setInterval(() => {
        try {
          socket?.send("ping");
        } catch (error) {
          // El onclose se encarga de reconectar.
        }
      }, PING_MS);
    };

    socket.onmessage = (event) => {
      let message = null;
      try {
        message = JSON.parse(event.data);
      } catch (error) {
        return;
      }

      if (message?.type === "wod" && message.data) {
        onWod?.(message.data);
      } else if (message?.type === "clear") {
        onWod?.(null);
      }
    };

    socket.onerror = () => {
      // onclose programa el reintento.
    };

    socket.onclose = () => {
      clearPing();
      if (closed) return;
      onStatus?.("disconnected");
      scheduleReconnect();
    };
  }

  connect();

  return {
    close() {
      closed = true;
      clearRetry();
      clearPing();
      try {
        socket?.close();
      } catch (error) {
        // Ignorado a propósito.
      }
    },
  };
}
