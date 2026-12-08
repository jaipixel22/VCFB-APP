import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import * as NavigationBar from "expo-navigation-bar";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { WodBoard } from "./src/components/WodBoard.js";
import { SettingsOverlay } from "./src/components/SettingsOverlay.js";
import { TabataTimerWidget } from "./src/components/TabataTimerWidget.js";
import {
  DEFAULT_PORT,
  clearLatestWod,
  getLatestWodJson,
  getReceiverState,
  startReceiver,
  stopReceiver,
} from "./src/receiver.js";
import { colors } from "./src/theme.js";

const POLL_MS = 500;

export default function App() {
  useKeepAwake();

  const [wod, setWod] = useState(null);
  const [receiver, setReceiver] = useState({
    running: false,
    port: DEFAULT_PORT,
    address: "",
    token: "",
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [booting, setBooting] = useState(true);

  const mountedRef = useRef(true);
  const lastRawRef = useRef(null);
  const portRef = useRef(DEFAULT_PORT);

  const refreshReceiver = useCallback(async () => {
    const state = await getReceiverState();
    if (mountedRef.current) setReceiver(state);
    return state;
  }, []);

  const boot = useCallback(
    async (port) => {
      const target = Number(port) || DEFAULT_PORT;
      portRef.current = target;
      await startReceiver(target);
      await refreshReceiver();
      if (mountedRef.current) setBooting(false);
    },
    [refreshReceiver],
  );

  useEffect(() => {
    mountedRef.current = true;
    boot(DEFAULT_PORT);

    return () => {
      mountedRef.current = false;
      stopReceiver();
    };
  }, [boot]);

  useEffect(() => {
    let active = true;

    const poll = async () => {
      const raw = await getLatestWodJson();
      if (!active) return;

      if (raw === null || raw === "") {
        if (lastRawRef.current !== null) {
          lastRawRef.current = null;
          if (mountedRef.current) setWod(null);
        }
        return;
      }

      if (raw === lastRawRef.current) return;

      try {
        const parsed = JSON.parse(raw);
        lastRawRef.current = raw;
        if (mountedRef.current) setWod(parsed);
      } catch (error) {
        // Ignora payloads corruptos o incompletos.
      }
    };

    const timer = setInterval(poll, POLL_MS);
    poll();

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return undefined;

    StatusBar.setHidden(true, "fade");
    NavigationBar.setVisibilityAsync("hidden").catch(() => {});
    NavigationBar.setStyle("dark");

    return () => {
      StatusBar.setHidden(false, "fade");
      NavigationBar.setVisibilityAsync("visible").catch(() => {});
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;

      (async () => {
        const current = await getReceiverState();
        if (!current.running) {
          await startReceiver(portRef.current);
        }
        await refreshReceiver();
      })();
    });

    return () => subscription.remove();
  }, [refreshReceiver]);

  const restartReceiver = useCallback(
    async (port) => {
      const target = Number(port) || DEFAULT_PORT;
      portRef.current = target;
      await stopReceiver();
      const ok = await startReceiver(target);
      await refreshReceiver();
      return ok;
    },
    [refreshReceiver],
  );

  const clearWod = useCallback(async () => {
    await clearLatestWod();
    lastRawRef.current = null;
    if (mountedRef.current) setWod(null);
  }, []);

  if (booting) {
    return (
      <View style={styles.center}>
        <ExpoStatusBar hidden />
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.bootText}>Iniciando receptor de la pizarra…</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ExpoStatusBar hidden />
      <View style={styles.boardZone}>
        <WodBoard
          wod={wod}
          address={receiver.address}
          port={receiver.port || DEFAULT_PORT}
          token={receiver.token}
          serverRunning={receiver.running}
          onOpenSettings={() => setSettingsOpen(true)}
          onClearWod={clearWod}
        />
      </View>
      <View style={styles.timerZone}>
        <TabataTimerWidget />
      </View>
      <SettingsOverlay
        visible={settingsOpen}
        address={receiver.address}
        port={receiver.port || DEFAULT_PORT}
        token={receiver.token}
        running={receiver.running}
        onClose={() => setSettingsOpen(false)}
        onRestart={restartReceiver}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: colors.bg,
  },
  boardZone: {
    flex: 1,
    minWidth: 0,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  timerZone: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  bootText: {
    color: colors.muted,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 1,
  },
});
