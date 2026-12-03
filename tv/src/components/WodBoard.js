import React, { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { colors } from "../theme.js";
import { formatLongDate } from "../format.js";

const { computeBoardLayout, groupBlocks } = require("../layout.js");
const { formatTvAddress, formatTvUrl } = require("../address.js");

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function BlockCard({ block, bodyFontSize, titleFontSize, minHeight }) {
  return (
    <View style={[styles.block, { minHeight }]}>
      <Text
        style={[styles.blockTitle, { fontSize: titleFontSize }]}
        allowFontScaling={false}
      >
        {block.title}
      </Text>
      <Text
        style={[
          styles.blockContent,
          { fontSize: bodyFontSize, lineHeight: Math.round(bodyFontSize * 1.24) },
        ]}
        allowFontScaling={false}
      >
        {block.content}
      </Text>
    </View>
  );
}

export function WodBoard({ wod, address, port, token, serverRunning, onOpenSettings }) {
  const { width, height } = useWindowDimensions();
  const [gearFocused, setGearFocused] = useState(false);

  const blocks = useMemo(() => {
    const list = Array.isArray(wod?.blocks)
      ? wod.blocks.filter((block) => block && String(block.content || "").trim())
      : [];

    if (
      wod?.notes &&
      !list.some((block) => String(block.title || "").toLowerCase() === "notas")
    ) {
      return [...list, { title: "Notas", content: String(wod.notes) }];
    }
    return list;
  }, [wod]);

  const headerHeight = Math.max(104, Math.round(height * 0.13));
  const layout = useMemo(
    () =>
      computeBoardLayout({
        blocks,
        width,
        height,
        headerHeight,
        padding: 28,
        gap: 18,
        cardPadding: 22,
      }),
    [blocks, width, height, headerHeight],
  );
  const columnGroups = useMemo(
    () => groupBlocks(blocks, layout.columns),
    [blocks, layout.columns],
  );

  const brandSize = clamp(Math.round(height * 0.026), 18, 34);
  const subtitleSize = clamp(Math.round(height * 0.014), 11, 18);
  const titleSize = clamp(Math.round(height * 0.032), 22, 42);
  const dateSize = clamp(Math.round(height * 0.018), 13, 24);
  const addressLabelSize = clamp(Math.round(height * 0.012), 10, 16);
  const addressSize = clamp(Math.round(height * 0.017), 13, 22);
  const online = Boolean(serverRunning);
  const tvAddress = formatTvAddress(address, port) || "…";

  return (
    <View style={styles.root}>
      <View style={[styles.header, { height: headerHeight, paddingHorizontal: 28 }]}>
        <View style={styles.brandWrap}>
          <View style={styles.brandMark}>
            <Text style={[styles.brandMarkText, { fontSize: brandSize }]}>V</Text>
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text
              style={[styles.brand, { fontSize: brandSize }]}
              allowFontScaling={false}
              numberOfLines={1}
            >
              VICTORY CROSSFIT BOX
            </Text>
            <Text
              style={[styles.subtitle, { fontSize: subtitleSize }]}
              allowFontScaling={false}
              numberOfLines={1}
            >
              PIZARRA DIGITAL · WOD DEL DÍA
            </Text>
          </View>
        </View>

        <View style={styles.headerCenter}>
          <Text
            style={[styles.wodTitle, { fontSize: titleSize }]}
            allowFontScaling={false}
            numberOfLines={2}
          >
            {wod?.title || "Esperando WOD"}
          </Text>
          <Text
            style={[styles.wodDate, { fontSize: dateSize }]}
            allowFontScaling={false}
            numberOfLines={1}
          >
            {formatLongDate(wod?.date) || "Envía el WOD desde la app del móvil"}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <View style={styles.addressPill}>
            <Text
              style={[styles.addressLabel, { fontSize: addressLabelSize }]}
              allowFontScaling={false}
            >
              RECEPTOR
            </Text>
            <Text
              style={[styles.addressValue, { fontSize: addressSize }]}
              allowFontScaling={false}
              numberOfLines={1}
            >
              {tvAddress}
            </Text>
          </View>
          <View style={[styles.statusDot, online ? styles.dotOnline : styles.dotOffline]} />
        </View>
      </View>

      {blocks.length > 0 ? (
        <View style={[styles.board, { paddingHorizontal: 28, paddingBottom: 28, gap: 18 }]}>
          {columnGroups.map((group, columnIndex) => (
            <View key={`column-${columnIndex}`} style={styles.column}>
              {group.map((block, blockIndex) => (
                <BlockCard
                  key={`${columnIndex}-${blockIndex}-${block.title}`}
                  block={block}
                  bodyFontSize={layout.bodyFontSize}
                  titleFontSize={layout.titleFontSize}
                  minHeight={layout.slotHeight}
                />
              ))}
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.empty}>
          <Text
            style={[styles.emptyTitle, { fontSize: titleSize }]}
            allowFontScaling={false}
          >
            ESPERANDO EL WOD DEL DÍA
          </Text>
          <Text
            style={[styles.emptyText, { fontSize: dateSize }]}
            allowFontScaling={false}
          >
            Abre VCFB-APP → WODs → «📺 Enviar WOD de hoy a TV».
          </Text>
          <View style={styles.emptyAddressPill}>
            <Text style={styles.emptyAddressLabel} allowFontScaling={false}>
              ESCRIBE ESTA DIRECCIÓN EN EL MÓVIL
            </Text>
            <Text
              style={[styles.emptyAddressValue, { fontSize: clamp(Math.round(height * 0.028), 18, 38) }]}
              allowFontScaling={false}
            >
              {formatTvUrl(address, port) || "Conectando…"}
            </Text>
          </View>
          <View style={styles.emptyTokenPill}>
            <Text style={styles.emptyAddressLabel} allowFontScaling={false}>
              CLAVE DE ACCESO (X-VCFB-Token)
            </Text>
            <Text
              style={[styles.emptyAddressValue, styles.tokenValue]}
              allowFontScaling={false}
            >
              {token || "Obteniendo clave…"}
            </Text>
          </View>
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajustes del receptor de la TV"
        onPress={onOpenSettings}
        onFocus={() => setGearFocused(true)}
        onBlur={() => setGearFocused(false)}
        style={[styles.gearButton, gearFocused && styles.gearButtonFocused]}
      >
        <Text style={styles.gearText}>⚙</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  brandWrap: {
    flex: 1.1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  brandMark: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMarkText: {
    color: "#FFFFFF",
    fontWeight: "900",
  },
  brand: {
    color: colors.text,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  subtitle: {
    color: colors.muted,
    fontWeight: "700",
    letterSpacing: 1.8,
    marginTop: 4,
  },
  headerCenter: {
    flex: 1.4,
    alignItems: "center",
    justifyContent: "center",
  },
  wodTitle: {
    color: colors.text,
    fontWeight: "900",
    textAlign: "center",
  },
  wodDate: {
    color: colors.accent,
    fontWeight: "800",
    marginTop: 4,
    textAlign: "center",
  },
  headerRight: {
    flex: 0.9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
  },
  addressPill: {
    flexShrink: 1,
    alignItems: "flex-end",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addressLabel: {
    color: colors.muted,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  addressValue: {
    color: colors.text,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotOnline: {
    backgroundColor: colors.success,
  },
  dotOffline: {
    backgroundColor: colors.warning,
  },
  board: {
    flex: 1,
    flexDirection: "row",
    paddingTop: 22,
  },
  column: {
    flex: 1,
    gap: 18,
    justifyContent: "space-between",
  },
  block: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 7,
    borderLeftColor: colors.accent,
    padding: 22,
    overflow: "hidden",
  },
  blockTitle: {
    color: colors.accent,
    fontWeight: "900",
    letterSpacing: 1.4,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  blockContent: {
    color: colors.text,
    fontWeight: "600",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 48,
    gap: 18,
  },
  emptyTitle: {
    color: colors.text,
    fontWeight: "900",
    letterSpacing: 1.5,
    textAlign: "center",
  },
  emptyText: {
    color: colors.muted,
    fontWeight: "700",
    textAlign: "center",
    maxWidth: 860,
  },
  emptyAddressPill: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 16,
    paddingHorizontal: 28,
    paddingVertical: 16,
    alignItems: "center",
    backgroundColor: colors.accentSoft,
  },
  emptyAddressLabel: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 2,
  },
  emptyAddressValue: {
    color: colors.text,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 1,
    marginTop: 6,
  },
  emptyTokenPill: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 28,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: colors.surface,
  },
  tokenValue: {
    fontSize: 24,
    letterSpacing: 4,
  },
  gearButton: {
    position: "absolute",
    right: 14,
    bottom: 14,
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(23,23,23,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    opacity: 0.35,
  },
  gearButtonFocused: {
    opacity: 1,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  gearText: {
    color: colors.text,
    fontSize: 22,
  },
});
