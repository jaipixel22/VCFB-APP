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

function StepButton({ label, accessibilityLabel, onPress, disabled }) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      focusable={!disabled}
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
      <Text style={styles.stepButtonText} allowFontScaling={false}>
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
      accessibilityRole="button"
      accessibilityLabel={label}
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
              {ROWS.map((row) => {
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
                hasTVPreferredFocus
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
    padding: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.84)",
  },
  card: {
    width: "76%",
    maxWidth: 820,
    maxHeight: "90%",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  scroll: {
    padding: 28,
    gap: 14,
  },
  eyebrow: {
    color: "#FF1E1E",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 2.4,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  description: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  rows: {
    gap: 10,
    marginTop: 4,
  },
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  rowLabel: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepButton: {
    width: 52,
    height: 52,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  stepButtonFocused: {
    borderWidth: 3,
    borderColor: "#FF1E1E",
    backgroundColor: colors.surface,
  },
  stepButtonDisabled: {
    opacity: 0.35,
  },
  stepButtonText: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 32,
  },
  rowValue: {
    minWidth: 72,
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
    textAlign: "center",
  },
  rowSuffix: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: "800",
  },
  totalBox: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 30, 30, 0.55)",
    backgroundColor: "rgba(255, 30, 30, 0.10)",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  totalTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  totalLabel: {
    color: "#FF1E1E",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 2,
  },
  totalHint: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700",
  },
  totalValue: {
    color: colors.text,
    fontSize: 36,
    fontWeight: "900",
    letterSpacing: 1,
    fontVariant: ["tabular-nums"],
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
  },
  dialogButton: {
    minHeight: 54,
    minWidth: 150,
    paddingHorizontal: 22,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogButtonPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  dialogButtonFocused: {
    borderWidth: 3,
    borderColor: "#FF1E1E",
    backgroundColor: colors.surfaceAlt,
  },
  dialogButtonPrimaryFocused: {
    borderWidth: 3,
    borderColor: "#FFFFFF",
    backgroundColor: "#FF1E1E",
  },
  dialogButtonText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  dialogButtonTextPrimary: {
    color: "#FFFFFF",
  },
});
