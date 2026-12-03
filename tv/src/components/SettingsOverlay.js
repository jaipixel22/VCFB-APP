import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors } from "../theme.js";
import { isValidRoomCode, normalizeServerUrl, saveTvConfig } from "../config.js";
import { checkServer } from "../api.js";

function TvButton({ label, onPress, variant = "ghost", disabled }) {
  const [focused, setFocused] = useState(false);
  const primary = variant === "primary";

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        primary && styles.buttonPrimary,
        focused && (primary ? styles.buttonPrimaryFocused : styles.buttonFocused),
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, primary && styles.buttonTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

export function SettingsOverlay({ visible, config, onClose, onSaved }) {
  const [serverUrl, setServerUrl] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [focusedField, setFocusedField] = useState("");

  useEffect(() => {
    if (!visible) return;
    setServerUrl(config?.serverUrl || "");
    setRoomCode(config?.roomCode || "");
    setError("");
    setInfo("");
    setFocusedField("");
  }, [visible, config]);

  async function handleSave() {
    setError("");
    setInfo("");

    const normalized = normalizeServerUrl(serverUrl);
    if (!normalized) {
      setError("Escribe la IP o dirección del servidor FastAPI.");
      return;
    }
    if (!/^https?:\/\//i.test(normalized)) {
      setError("La dirección debe empezar por http:// o https://.");
      return;
    }
    if (!isValidRoomCode(roomCode)) {
      setError("El código de sala debe tener 4 dígitos.");
      return;
    }

    setBusy(true);
    try {
      const saved = await saveTvConfig({ serverUrl: normalized, roomCode });
      onSaved?.(saved);
      onClose?.();
    } catch (saveError) {
      setError(saveError?.message || "No se pudo guardar la configuración.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setError("");
    setInfo("");
    setTesting(true);
    try {
      await checkServer(serverUrl);
      setInfo("Conexión correcta con el servidor.");
    } catch (testError) {
      setError(testError?.message || "No se pudo conectar con el servidor.");
    } finally {
      setTesting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.card}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.eyebrow}>VICTORY CROSSFIT BOX</Text>
            <Text style={styles.title}>
              {config?.configured ? "Configuración de la TV" : "Configurar la TV"}
            </Text>
            <Text style={styles.description}>
              Escribe la IP de la PC que ejecuta el backend FastAPI y el código de sala de 4
              dígitos que aparece en la esquina de la pizarra. No necesitas recompilar el APK.
            </Text>

            <Text style={styles.label}>Servidor FastAPI</Text>
            <TextInput
              style={[styles.input, focusedField === "server" && styles.inputFocused]}
              value={serverUrl}
              onChangeText={(text) => {
                setServerUrl(text);
                if (error) setError("");
              }}
              onFocus={() => setFocusedField("server")}
              onBlur={() => setFocusedField("")}
              placeholder="http://192.168.1.50:8000"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />

            <Text style={styles.label}>Código de sala</Text>
            <TextInput
              style={[styles.input, focusedField === "room" && styles.inputFocused]}
              value={roomCode}
              onChangeText={(text) => {
                setRoomCode(text.replace(/\D/g, "").slice(0, 4));
                if (error) setError("");
              }}
              onFocus={() => setFocusedField("room")}
              onBlur={() => setFocusedField("")}
              placeholder="4821"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              maxLength={4}
            />

            {info ? <Text style={styles.infoText}>{info}</Text> : null}
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.actions}>
              <TvButton
                label={testing ? "Probando..." : "Probar conexión"}
                onPress={handleTest}
                disabled={testing || busy}
              />
              <TvButton label="Cancelar" onPress={onClose} disabled={busy} />
              <TvButton
                label={busy ? "Guardando..." : "Guardar y conectar"}
                variant="primary"
                onPress={handleSave}
                disabled={busy || testing}
              />
            </View>

            {busy ? (
              <View style={styles.busyRow}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.busyText}>Guardando configuración…</Text>
              </View>
            ) : null}

            <Text style={styles.hint}>
              Consejo: para volver a abrir este menú con el control remoto, navega hasta el
              engranaje ⚙ de la esquina inferior derecha.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.82)",
  },
  card: {
    width: "92%",
    maxWidth: 820,
    maxHeight: "88%",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  scroll: {
    padding: 32,
    gap: 12,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 2.4,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  description: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 6,
  },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginTop: 8,
  },
  input: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    color: colors.text,
    paddingHorizontal: 18,
    fontSize: 19,
  },
  inputFocused: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
  },
  infoText: {
    color: colors.success,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 4,
  },
  errorText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 4,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 18,
  },
  button: {
    minHeight: 52,
    minWidth: 150,
    paddingHorizontal: 22,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  buttonFocused: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
  },
  buttonPrimaryFocused: {
    backgroundColor: "#F43F5E",
    borderColor: "#FFFFFF",
  },
  buttonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  buttonTextPrimary: {
    color: "#FFFFFF",
  },
  disabled: {
    opacity: 0.55,
  },
  busyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  busyText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  hint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 18,
  },
});
