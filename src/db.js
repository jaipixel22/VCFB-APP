import * as SQLite from "expo-sqlite";

let databasePromise = null;
let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => {});
  return run;
}

export async function getDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync("victory-box.db").then(async (database) => {
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS app_state (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
      return database;
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export const initDb = getDatabase;

export async function getSetting(key) {
  const database = await getDatabase();
  const row = await database.getFirstAsync("SELECT value FROM app_settings WHERE key = ?", key);
  return row ? row.value : null;
}

export async function setSetting(key, value) {
  return enqueueWrite(async () => {
    const database = await getDatabase();
    await database.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
      key,
      String(value),
    );
  });
}

export async function deleteSetting(key) {
  return enqueueWrite(async () => {
    const database = await getDatabase();
    await database.runAsync("DELETE FROM app_settings WHERE key = ?", key);
  });
}

export async function loadRawState() {
  const database = await getDatabase();
  const row = await database.getFirstAsync("SELECT value FROM app_state WHERE key = ?", "state");
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch (error) {
    return null;
  }
}

export async function saveRawState(value) {
  const serialized = JSON.stringify(value);
  return enqueueWrite(async () => {
    const database = await getDatabase();
    await database.withTransactionAsync(async () => {
      await database.runAsync(
        "INSERT OR REPLACE INTO app_state (key, value) VALUES (?, ?)",
        "state",
        serialized,
      );
    });
  });
}
