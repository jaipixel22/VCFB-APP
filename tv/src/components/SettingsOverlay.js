import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors } from "../theme.js";
import { formatTvUrl } from "../address.js";

function TvButton({ label, onPress, variant = "ghost", disabled, hasTVPreferredFocus }) {
  const [focused, setFocused] = useState(false);
  const primary = variant === "primary";

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hasTVPreferredFocus={hasTVPreferredFocus}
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

export function SettingsOverlay({ visible, address, port, token, running, onClose, onRestart }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleRestart() {
    setBusy(true);
    setError("");
    try {
      const ok = await onRestart(port);
      if (!ok) {
        setError("No se pudo reiniciar el receptor. Cierra la app de la TV y vuelve a abrirla.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.card}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.eyebrow}>VICTORY CROSSFIT BOX</Text>
            <Text style={styles.title}>Receptor de la TV</Text>
            <Text style={styles.description}>
              Esta TV recibe el WOD directo del teléfono por el Wi-Fi del box, sin PC ni
              internet. En el móvil abre VCFB-APP → WODs → ⚙ y escribe exactamente esta
              dirección y su clave de acceso:
            </Text>

            <View style={styles.addressBox}>
              <Text style={styles.addressLabel}>DIRECCIÓN DE LA TV</Text>
              <Text style={styles.addressText} allowFontScaling={false}>
                {formatTvUrl(address, port) || "Obteniendo IP…"}
              </Text>
            </View>

            <View style={styles.tokenBox}>
              <Text style={styles.addressLabel}>CLAVE DE ACCESO (X-VCFB-Token)</Text>
              <Text style={styles.tokenText} allowFontScaling={false}>
                {token || "Obteniendo clave…"}
              </Text>
            </View>

            <View style={styles.statusRow}>
              <View style={[styles.dot, running ? styles.dotOn : styles.dotOff]} />
              <Text style={styles.statusText}>
                {running ? "Receptor activo, esperando el WOD" : "Receptor detenido"}
              </Text>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.actions}>
              <TvButton label="Cerrar" onPress={onClose} disabled={busy} />
              <TvButton
                label={busy ? "Reiniciando..." : "Reiniciar receptor"}
                variant="primary"
                hasTVPreferredFocus
                onPress={handleRestart}
                disabled={busy}
              />
            </View>

            {busy ? (
              <View style={styles.busyRow}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.busyText}>Reiniciando el receptor…</Text>
              </View>
            ) : null}

            <Text style={styles.hint}>
              Escribe esta dirección una sola vez en el móvil. Consejo: reserva una IP fija
              para la TV en el router para que la dirección no cambie.
            </Text>
            <Text style={styles.hint}>
              Si el router tiene «aislamiento de clientes» (AP isolation), el teléfono no
              podrá ver la TV aunque estén en la misma red.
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
    maxWidth: 860,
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
  addressBox: {
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: "center",
  },
  addressLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
  },
  addressText: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 1,
    marginTop: 6,
  },
  tokenBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignItems: "center",
  },
  tokenText: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 4,
    marginTop: 6,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotOn: {
    backgroundColor: colors.success,
  },
  dotOff: {
    backgroundColor: colors.warning,
  },
  statusText: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: "700",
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
    marginTop: 14,
  },
});
