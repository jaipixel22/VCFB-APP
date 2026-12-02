import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export function makeStyles(c) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    content: { padding: 16, paddingBottom: 28, gap: 14 },
    card: {
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 18,
      padding: 16,
      gap: 10,
    },
    cardSoft: {
      backgroundColor: c.surfaceAlt,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
    wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    title: { color: c.text, fontSize: 22, fontWeight: "900", letterSpacing: -0.4 },
    sectionTitle: { color: c.text, fontSize: 17, fontWeight: "900" },
    eyebrow: { color: c.accent, fontSize: 11, fontWeight: "900", letterSpacing: 1.2, textTransform: "uppercase" },
    text: { color: c.text, fontSize: 14, lineHeight: 20 },
    muted: { color: c.muted, fontSize: 13, lineHeight: 19 },
    small: { fontSize: 12, lineHeight: 17 },
    bold: { fontWeight: "800" },
    brand: { color: c.text, fontSize: 26, fontWeight: "900", letterSpacing: -0.6 },
    accent: { color: c.accent },
    button: {
      minHeight: 46,
      paddingHorizontal: 16,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 6,
    },
    buttonPrimary: { backgroundColor: c.accent },
    buttonSuccess: { backgroundColor: c.green },
    buttonGhost: { backgroundColor: c.surfaceAlt, borderColor: c.border, borderWidth: 1 },
    buttonDanger: { backgroundColor: "transparent", borderColor: c.danger, borderWidth: 1 },
    buttonSmall: { minHeight: 36, paddingHorizontal: 12, borderRadius: 11 },
    buttonText: { color: c.onAccent, fontSize: 14, fontWeight: "900" },
    buttonTextSuccess: { color: c.mode === "light" ? "#FFFFFF" : "#081F1C", fontSize: 14, fontWeight: "900" },
    buttonTextGhost: { color: c.text, fontSize: 14, fontWeight: "800" },
    buttonTextDanger: { color: c.danger, fontSize: 14, fontWeight: "800" },
    disabled: { opacity: 0.45 },
    badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
    badgeText: { fontSize: 11, fontWeight: "900" },
    badgeGreen: c.green,
    badgeWarm: c.warm,
    badgeRed: c.danger,
    badgeNeutral: c.muted,
    statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    statCard: { flexGrow: 1, flexBasis: "44%", minWidth: 140 },
    statValue: { color: c.text, fontSize: 28, fontWeight: "900" },
    statLabel: { color: c.muted, fontSize: 12, fontWeight: "700" },
    input: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      backgroundColor: c.surfaceAlt,
      color: c.text,
      paddingHorizontal: 12,
      fontSize: 14,
    },
    inputMultiline: { minHeight: 88, textAlignVertical: "top", paddingTop: 12 },
    label: { color: c.text, fontSize: 12, fontWeight: "800", marginBottom: 6 },
    field: { marginBottom: 12 },
    divider: { height: 1, backgroundColor: c.border },
    modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
    modalTouch: { flex: 1 },
    modalCard: {
      maxHeight: "90%",
      backgroundColor: c.surface,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      gap: 12,
    },
    modalHandle: { alignSelf: "center", width: 42, height: 4, borderRadius: 4, backgroundColor: c.border },
    modalTitle: { color: c.text, fontSize: 19, fontWeight: "900" },
    errorBanner: {
      backgroundColor: c.surfaceAlt,
      borderColor: c.danger,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    errorText: { color: c.danger, fontSize: 13, fontWeight: "800" },
    toast: {
      position: "absolute",
      left: 16,
      right: 16,
      bottom: 88,
      backgroundColor: c.surface,
      borderColor: c.border,
      borderWidth: 1,
      borderRadius: 14,
      padding: 12,
      alignItems: "center",
      zIndex: 30,
    },
    filterChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.border },
    filterChipActive: { backgroundColor: c.accent, borderColor: c.accent },
    filterText: { color: c.muted, fontSize: 12, fontWeight: "800" },
    filterTextActive: { color: c.onAccent, fontSize: 12, fontWeight: "900" },
    pickerList: {
      maxHeight: 156,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      backgroundColor: c.surfaceAlt,
      marginTop: 8,
    },
    pickerItem: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    pickerItemActive: { backgroundColor: c.accent },
    avatar: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.accentDeep },
    avatarText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
    listGap: { gap: 10 },
  });
}

export function Button({ label, onPress, variant = "primary", small, disabled, style }) {
  const styles = React.useContext(StylesContext);
  const variantStyle = {
    primary: styles.buttonPrimary,
    success: styles.buttonSuccess,
    ghost: styles.buttonGhost,
    danger: styles.buttonDanger,
  }[variant] || styles.buttonPrimary;
  const textStyle = {
    primary: styles.buttonText,
    success: styles.buttonTextSuccess,
    ghost: styles.buttonTextGhost,
    danger: styles.buttonTextDanger,
  }[variant] || styles.buttonText;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variantStyle,
        small && styles.buttonSmall,
        disabled && styles.disabled,
        pressed && !disabled && { opacity: 0.82 },
        style,
      ]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}

export const StylesContext = React.createContext(null);

export function Card({ children, style }) {
  const styles = React.useContext(StylesContext);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({ label, tone = "neutral" }) {
  const styles = React.useContext(StylesContext);
  const paletteByTone = {
    green: { color: styles.badgeGreen },
    warm: { color: styles.badgeWarm },
    red: { color: styles.badgeRed },
    neutral: { color: styles.badgeNeutral },
  };
  const toneColor = (paletteByTone[tone] || paletteByTone.neutral).color;
  return (
    <View style={[styles.badge, { borderColor: toneColor }]}>
      <Text style={[styles.badgeText, { color: toneColor }]}>{label}</Text>
    </View>
  );
}

export function Empty({ text }) {
  const styles = React.useContext(StylesContext);
  return (
    <View style={styles.cardSoft}>
      <Text style={styles.muted}>{text}</Text>
    </View>
  );
}

export function Field({ label, children, style }) {
  const styles = React.useContext(StylesContext);
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

export function DialogShell({ visible, title, error, onClose, children }) {
  const styles = React.useContext(StylesContext);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.modalBackdrop}
      >
        <Pressable style={styles.modalTouch} onPress={onClose} />
        <View style={styles.modalCard}>
          <View style={styles.modalHandle} />
          <View style={styles.rowBetween}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Button label="✕" variant="ghost" small onPress={onClose} style={{ minWidth: 42, paddingHorizontal: 0 }} />
          </View>
          {error ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 2 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
