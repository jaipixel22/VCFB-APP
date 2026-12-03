import TvReceiver, { isAvailable } from "../modules/tv-receiver/index.js";
import { DEFAULT_PORT } from "./address.js";

export { DEFAULT_PORT };

export async function startReceiver(port = DEFAULT_PORT) {
  if (!isAvailable) return false;
  try {
    return Boolean(await TvReceiver.start(port));
  } catch (error) {
    return false;
  }
}

export async function stopReceiver() {
  try {
    await TvReceiver.stop();
  } catch (error) {
    // El receptor ya estaba detenido.
  }
}

export async function getReceiverState() {
  try {
    const [running, port, address, token] = await Promise.all([
      TvReceiver.isRunning(),
      TvReceiver.getPort(),
      TvReceiver.getAddress(),
      TvReceiver.getToken(),
    ]);

    return {
      running: Boolean(running),
      port: Number(port) || 0,
      address: String(address || ""),
      token: String(token || ""),
    };
  } catch (error) {
    return { running: false, port: 0, address: "", token: "" };
  }
}

export async function getLatestWodJson() {
  try {
    return await TvReceiver.getLatest();
  } catch (error) {
    return null;
  }
}

export async function clearLatestWod() {
  try {
    await TvReceiver.clear();
  } catch (error) {
    // Ignorado.
  }
}
