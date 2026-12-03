import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  isValidTvToken,
  isValidTvUrl,
  loadTvConfig,
  normalizeTvToken,
  normalizeTvUrl,
  saveTvConfig,
} from "./config.js";
import { checkTvServer, sendWodToTv } from "./tvApi.js";

const ACCENT = "#E11D48";
const BG = "#0A0A0A";
const SURFACE = "#171717";
const BORDER = "#2A2A2A";
const TEXT = "#FFFFFF";
const MUTED = "#A3A3A3";
const SUCCESS = "#22C55E";
const DANGER = "#F87171";

function SettingsButton({ label, onPress, variant = "ghost", disabled }) {
  const isPrimary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingsButton,
        isPrimary && styles.settingsButtonPrimary,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={[styles.settingsButtonText, isPrimary && styles.settingsButtonTextPrimary]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function TvSyncButton({ wod }) {
  const [config, setConfig] = useState(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftAddress, setDraftAddress] = useState("");
  const [draftToken, setDraftToken] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const [settingsInfo, setSettingsInfo] = useState("");
  const [testing, setTesting] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    loadTvConfig()
      .then((value) => {
        if (!mounted) return;
        setConfig(value);
        setConfigLoaded(true);
      })
      .catch(() => {
        if (!mounted) return;
        setConfig({ tvUrl: "", token: "" });
        setConfigLoaded(true);
      });

    return () => {
      mounted = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const needsSetup =
    configLoaded && (!isValidTvUrl(config?.tvUrl) || !isValidTvToken(config?.token));

  function openSettings() {
    const current = config || { tvUrl: "", token: "" };
    setDraftAddress(current.tvUrl || "");
    setDraftToken(current.token || "");
    setSettingsError("");
    setSettingsInfo("");
    setSettingsOpen(true);
  }

  async function handleSend() {
    if (status === "loading") return;

    if (!wod) {
      setStatus("error");
      setMessage("No hay un WOD con la fecha de hoy. Crea o edita el WOD de hoy primero.");
      return;
    }

    if (needsSetup) {
      openSettings();
      return;
    }

    setStatus("loading");
    setMessage("Enviando a la TV del box...");

    try {
      await sendWodToTv({ tvUrl: config.tvUrl, token: config.token, wod });
      setStatus("success");
      setMessage("WOD enviado a la TV del box.");

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setStatus((current) => (current === "success" ? "idle" : current));
      }, 7000);
    } catch (error) {
      setStatus("error");
      setMessage(error?.message || "No se pudo enviar el WOD a la TV.");
    }
  }

  async function handleSaveSettings() {
    setSettingsError("");
    setSettingsInfo("");

    const tvUrl = normalizeTvUrl(draftAddress);
    const token = normalizeTvToken(draftToken);
    if (!tvUrl) {
      setSettingsError("Escribe la dirección que aparece en la TV.");
      return;
    }
    if (!isValidTvUrl(tvUrl)) {
      setSettingsError("Debe ser algo como http://192.168.1.80:8765.");
      return;
    }
    if (!isValidTvToken(token)) {
      setSettingsError("Escribe la clave de acceso que aparece en la TV.");
      return;
    }

    try {
      const saved = await saveTvConfig({ tvUrl, token });
      setConfig(saved);
      setSettingsOpen(false);
      setStatus("idle");
      setMessage("");
    } catch (error) {
      setSettingsError(error?.message || "No se pudo guardar la dirección.");
    }
  }

  async function handleTest() {
    setSettingsError("");
    setSettingsInfo("");
    setTesting(true);
    try {
      await checkTvServer(draftAddress, draftToken);
      setSettingsInfo("TV encontrada y clave válida. Lista para recibir el WOD.");
    } catch (error) {
      setSettingsError(error?.message || "No se pudo conectar con la TV.");
    } finally {
      setTesting(false);
    }
  }

  const toneStyle =
    status === "success" ? styles.successText : status === "error" ? styles.dangerText : styles.mutedText;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar el WOD de hoy a la TV del box"
          disabled={status === "loading"}
          onPress={handleSend}
          style={({ pressed }) => [
            styles.sendButton,
            pressed && status !== "loading" && styles.pressed,
            status === "loading" && styles.disabled,
          ]}
        >
          <View style={styles.sendAccent} />
          {status === "loading" ? (
            <ActivityIndicator color={TEXT} size="small" />
          ) : (
            <Text style={styles.sendText}>📺 Enviar WOD de hoy a TV</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Configurar la dirección de la TV"
          onPress={openSettings}
          style={({ pressed }) => [styles.gearButton, pressed && styles.pressed]}
        >
          <Text style={styles.gearText}>⚙</Text>
        </Pressable>
      </View>

      {message ? <Text style={[styles.message, toneStyle]}>{message}</Text> : null}
      {needsSetup && !message ? (
        <Text style={[styles.message, styles.mutedText]}>
          Conecta con la TV: toca ⚙ y escribe la dirección y la clave que aparecen en su pantalla.
        </Text>
      ) : null}

      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.backdrop} onPress={() => setSettingsOpen(false)} />
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Conectar con la TV del box</Text>
              <Text style={styles.modalText}>
                La TV muestra su dirección (por ejemplo http://192.168.1.80:8765) y una
                clave de acceso. Escríbelas aquí una sola vez: el WOD viaja directo del
                teléfono a la TV por el Wi-Fi del box.
              </Text>

              <Text style={styles.label}>Dirección de la TV</Text>
              <TextInput
                style={styles.input}
                value={draftAddress}
                onChangeText={(text) => {
                  setDraftAddress(text);
                  if (settingsError) setSettingsError("");
                }}
                placeholder="http://192.168.1.80:8765"
                placeholderTextColor={MUTED}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />

              <Text style={styles.label}>Clave de acceso</Text>
              <TextInput
                style={styles.input}
                value={draftToken}
                onChangeText={(text) => {
                  setDraftToken(text);
                  if (settingsError) setSettingsError("");
                }}
                placeholder="Clave que aparece en la TV"
                placeholderTextColor={MUTED}
                autoCapitalize="characters"
                autoCorrect={false}
                spellCheck={false}
                maxLength={128}
              />

              {settingsInfo ? <Text style={styles.infoText}>{settingsInfo}</Text> : null}
              {settingsError ? <Text style={styles.dangerText}>{settingsError}</Text> : null}

              <View style={styles.modalActions}>
                <SettingsButton
                  label={testing ? "Probando..." : "Probar"}
                  onPress={handleTest}
                  disabled={testing}
                />
                <SettingsButton label="Cancelar" onPress={() => setSettingsOpen(false)} />
                <SettingsButton label="Guardar" variant="primary" onPress={handleSaveSettings} />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  sendButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ACCENT,
    backgroundColor: BG,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingLeft: 22,
    overflow: "hidden",
  },
  sendAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: ACCENT,
  },
  sendText: {
    color: TEXT,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
    textAlign: "center",
  },
  gearButton: {
    width: 52,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: SURFACE,
    alignItems: "center",
    justifyContent: "center",
  },
  gearText: {
    color: TEXT,
    fontSize: 20,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
  },
  mutedText: {
    color: MUTED,
  },
  successText: {
    color: SUCCESS,
  },
  dangerText: {
    color: DANGER,
  },
  infoText: {
    color: SUCCESS,
    fontSize: 13,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.6,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "center",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.78)",
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: SURFACE,
    padding: 20,
    gap: 10,
  },
  modalTitle: {
    color: TEXT,
    fontSize: 20,
    fontWeight: "900",
  },
  modalText: {
    color: MUTED,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
  },
  label: {
    color: TEXT,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 4,
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
    color: TEXT,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  settingsButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BG,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsButtonPrimary: {
    backgroundColor: ACCENT,
    borderColor: ACCENT,
  },
  settingsButtonText: {
    color: TEXT,
    fontSize: 14,
    fontWeight: "800",
  },
  settingsButtonTextPrimary: {
    color: TEXT,
  },
});
