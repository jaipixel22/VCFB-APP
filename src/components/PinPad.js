import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { StylesContext } from "./ui.js";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "blank", "0", "back"];

export function PinDots({ length = 4, filled = 0 }) {
  const styles = React.useContext(StylesContext);
  const slots = Math.max(length, 1);
  const compact = slots > 8;
  return (
    <View
      style={[local.dots, compact && local.dotsCompact]}
      accessibilityLabel={`${filled} de ${slots} dígitos`}
    >
      {Array.from({ length: slots }).map((_, index) => (
        <View
          key={index}
          style={[
            local.dot,
            compact && local.dotCompact,
            { borderColor: styles.text.color },
            index < filled && { backgroundColor: styles.text.color },
          ]}
        />
      ))}
    </View>
  );
}

export function PinPad({ value = "", onChange, maxLength = 12, disabled = false, onComplete }) {
  const styles = React.useContext(StylesContext);

  function press(key) {
    if (disabled) return;
    if (key === "back") {
      onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= maxLength) return;
    const next = value + key;
    onChange(next);
    if (next.length === maxLength && typeof onComplete === "function") {
      onComplete(next);
    }
  }

  return (
    <View style={local.pad}>
      {KEYS.map((key) => {
        if (key === "blank") return <View key={key} style={[local.key, { borderColor: "transparent" }]} />;
        const isBack = key === "back";
        return (
          <Pressable
            key={key}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={isBack ? "Borrar" : key}
            onPress={() => press(key)}
            style={({ pressed }) => [
              local.key,
              { backgroundColor: styles.surfaceAlt, borderColor: styles.border },
              disabled && { opacity: 0.45 },
              pressed && !disabled && { opacity: 0.55 },
            ]}
          >
            <Text style={[local.keyText, { color: isBack ? styles.muted.color : styles.text.color }]}>
              {isBack ? "⌫" : key}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const local = StyleSheet.create({
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    minHeight: 26,
    marginVertical: 6,
  },
  dotsCompact: {
    gap: 7,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  dotCompact: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pad: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    marginTop: 4,
  },
  key: {
    width: "29%",
    minWidth: 74,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  keyText: {
    fontSize: 24,
    fontWeight: "800",
  },
});
