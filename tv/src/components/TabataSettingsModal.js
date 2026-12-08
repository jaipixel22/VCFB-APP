import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors } from "../theme.js";

const {
  TIMER_LIMITS,
  formatClock,
  normalizeConfig,
  totalDuration,
} = require("../timer.js");

const ROWS = [
  { key: "preparation", label: "PREPARACIÓN", suffix: "s" },
  { key: "work", label: "TRABAJO", suffix: "s" },
  { key: "rest", label: "DESCANSO", suffix: "s" },
  { key: "rounds", label: "RONDAS", suffix: "" },
];

function StepButton({ label, accessibilityLabel, onPress, disabled, hasTVPreferredFocus }) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      focusable={!disabled}
      hasTVPreferredFocus={hasTVPreferredFocus}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.stepButton,
        focused && styles.stepButtonFocused,
        disabled && styles.stepButtonDisabled,
      ]}
    >
      <Text
        style={[styles.stepButtonText, focused && styles.stepButtonTextFocused]}
        allowFontScaling={false}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function DialogButton({ label, onPress, variant = "ghost", hasTVPreferredFocus }) {
  const [focused, setFocused] = useState(false);
  const primary = variant === "primary";

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      focusable
      hasTVPreferredFocus={hasTVPreferredFocus}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.dialogButton,
        primary && styles.dialogButtonPrimary,
        focused && (primary ? styles.dialogButtonPrimaryFocused : styles.dialogButtonFocused),
      ]}
    >
      <Text
        style={[styles.dialogButtonText, primary && styles.dialogButtonTextPrimary]}
        allowFontScaling={false}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function TabataSettingsModal({ visible, config, onApply, onCancel }) {
  const [draft, setDraft] = useState(() => normalizeConfig(config));

  useEffect(() => {
    if (visible) setDraft(normalizeConfig(config));
  }, [visible, config]);

  function adjust(key, direction) {
    setDraft((current) => {
      const limit = TIMER_LIMITS[key];
      const next = Math.min(
        limit.max,
        Math.max(limit.min, current[key] + direction * limit.step),
      );
      return { ...current, [key]: next };
    });
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar configuración del temporizador"
          focusable={false}
          style={styles.backdrop}
          onPress={onCancel}
        />

        <View style={styles.card}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.eyebrow}>VICTORY CROSSFIT BOX</Text>
            <Text style={styles.title}>Temporizador Tabata / HIIT</Text>
            <Text style={styles.description}>
              Ajusta los intervalos con la cruceta del control remoto. La última ronda
              termina al acabar el trabajo, sin descanso final.
            </Text>

            <View style={styles.rows}>
              {ROWS.map((row, rowIndex) => {
                const limit = TIMER_LIMITS[row.key];
                const value = draft[row.key];

                return (
                  <View key={row.key} style={styles.row}>
                    <Text style={styles.rowLabel} allowFontScaling={false}>
                      {row.label}
                    </Text>

                    <View style={styles.stepper}>
                      <StepButton
                        label="−"
                        accessibilityLabel={`Reducir ${row.label.toLowerCase()}`}
                        onPress={() => adjust(row.key, -1)}
                        disabled={value <= limit.min}
                        hasTVPreferredFocus={rowIndex === 0}
                      />

                      <Text style={styles.rowValue} allowFontScaling={false}>
                        {value}
                        {row.suffix ? <Text style={styles.rowSuffix}> {row.suffix}</Text> : null}
                      </Text>

                      <StepButton
                        label="+"
                        accessibilityLabel={`Aumentar ${row.label.toLowerCase()}`}
                        onPress={() => adjust(row.key, 1)}
                        disabled={value >= limit.max}
                      />
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.totalBox}>
              <View style={styles.totalTextWrap}>
                <Text style={styles.totalLabel} allowFontScaling={false}>
                  DURACIÓN TOTAL
                </Text>
                <Text style={styles.totalHint} allowFontScaling={false}>
                  {draft.rounds} rondas · {draft.work}s trabajo · {draft.rest}s descanso
                </Text>
              </View>
              <Text style={styles.totalValue} allowFontScaling={false}>
                {formatClock(totalDuration(draft))}
              </Text>
            </View>

            <View style={styles.actions}>
              <DialogButton label="Cancelar" onPress={onCancel} />
              <DialogButton
                label="Guardar y aplicar"
                variant="primary"
                onPress={() => onApply(draft)}
              />
            </View>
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
    padding: 32,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
  },
  card: {
    width: "82%",
    maxWidth: 900,
    maxHeight: "92%",
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "#2A2A2A",
    backgroundColor: "#0A0A0A",
    overflow: "hidden",
  },
  scroll: {
    padding: 34,
    gap: 18,
  },
  eyebrow: {
    color: "#FF1E1E",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 2.6,
  },
  title: {
    color: colors.text,
    fontSize: 38,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  description: {
    color: colors.muted,
    fontSize: 19,
    lineHeight: 28,
  },
  rows: {
    gap: 14,
    marginTop: 6,
  },
  row: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  rowLabel: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  stepButton: {
    width: 68,
    height: 68,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#2A2A2A",
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  stepButtonFocused: {
    borderColor: "#FF1E1E",
    backgroundColor: colors.surface,
  },
  stepButtonDisabled: {
    opacity: 0.35,
  },
  stepButtonText: {
    color: colors.text,
    fontSize: 36,
    fontWeight: "900",
    lineHeight: 42,
  },
  stepButtonTextFocused: {
    color: "#FFFFFF",
  },
  rowValue: {
    minWidth: 90,
    color: colors.text,
    fontSize: 34,
    fontWeight: "900",
    textAlign: "center",
  },
  rowSuffix: {
    color: colors.muted,
    fontSize: 20,
    fontWeight: "800",
  },
  totalBox: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "rgba(255, 30, 30, 0.55)",
    backgroundColor: "rgba(255, 30, 30, 0.10)",
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  totalTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  totalLabel: {
    color: "#FF1E1E",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 2,
  },
  totalHint: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 16,
    fontWeight: "700",
  },
  totalValue: {
    color: colors.text,
    fontSize: 46,
    fontWeight: "900",
    letterSpacing: 1,
    fontVariant: ["tabular-nums"],
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 16,
    marginTop: 10,
  },
  dialogButton: {
    minHeight: 70,
    minWidth: 200,
    paddingHorizontal: 30,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#2A2A2A",
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogButtonPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dialogButtonFocused: {
    borderColor: "#FF1E1E",
    backgroundColor: colors.surfaceAlt,
  },
  dialogButtonPrimaryFocused: {
    borderColor: "#FFFFFF",
    backgroundColor: "#FF1E1E",
  },
  dialogButtonText: {
    color: colors.text,
    fontSize: 21,
    fontWeight: "900",
  },
  dialogButtonTextPrimary: {
    color: "#FFFFFF",
  },
});
