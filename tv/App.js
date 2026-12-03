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
import { loadTvConfig } from "./src/config.js";
import { fetchActiveWod, openWodSocket } from "./src/api.js";
import { colors } from "./src/theme.js";

export default function App() {
  useKeepAwake();

  const [config, setConfig] = useState(null);
  const [wod, setWod] = useState(null);
  const [connection, setConnection] = useState("connecting");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [booting, setBooting] = useState(true);

  const configRef = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const loaded = await loadTvConfig();
      if (!mounted) return;

      setConfig(loaded);
      configRef.current = loaded;

      if (!loaded.configured) {
        setSettingsOpen(true);
        setBooting(false);
        setConnection("disconnected");
        return;
      }

      try {
        const active = await fetchActiveWod({
          serverUrl: loaded.serverUrl,
          roomCode: loaded.roomCode,
        });
        if (active && mounted) setWod(active);
      } catch (error) {
        // Sin red al arrancar: la TV sigue mostrando lo último que tenga.
      }

      if (mounted) {
        setBooting(false);
        socketRef.current?.close();
        socketRef.current = openWodSocket({
          serverUrl: loaded.serverUrl,
          roomCode: loaded.roomCode,
          onStatus: setConnection,
          onWod: (nextWod) => {
            if (nextWod) setWod(nextWod);
          },
        });
      }
    })();

    return () => {
      mounted = false;
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return undefined;

    StatusBar.setHidden(true, "fade");
    NavigationBar.setVisibilityAsync("hidden").catch(() => {});
    NavigationBar.setBehaviorAsync("overlay-swipe").catch(() => {});
    NavigationBar.setBackgroundColorAsync(colors.bg).catch(() => {});

    return () => {
      StatusBar.setHidden(false, "fade");
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (!configRef.current?.configured) return;

      socketRef.current?.close();
      socketRef.current = openWodSocket({
        serverUrl: configRef.current.serverUrl,
        roomCode: configRef.current.roomCode,
        onStatus: setConnection,
        onWod: (nextWod) => {
          if (nextWod) setWod(nextWod);
        },
      });
    });

    return () => subscription.remove();
  }, []);

  const connectTo = useCallback((nextConfig) => {
    if (!nextConfig?.configured) return;
    socketRef.current?.close();
    socketRef.current = openWodSocket({
      serverUrl: nextConfig.serverUrl,
      roomCode: nextConfig.roomCode,
      onStatus: setConnection,
      onWod: (nextWod) => {
        if (nextWod) setWod(nextWod);
      },
    });
  }, []);

  function handleSaved(saved) {
    setConfig(saved);
    configRef.current = saved;
    setSettingsOpen(false);
    setBooting(false);
    connectTo(saved);
  }

  if (booting) {
    return (
      <View style={styles.center}>
        <ExpoStatusBar hidden />
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.bootText}>Conectando con la pizarra…</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ExpoStatusBar hidden />
      <WodBoard
        wod={wod}
        roomCode={config?.roomCode}
        connection={connection}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsOverlay
        visible={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSaved={handleSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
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
