import React, { useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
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

function BlockCard({
  block,
  bodyFontSize,
  titleFontSize,
  minHeight,
  padding,
  radius,
  fill,
  focused,
  onFocus,
  onPress,
  onLayout,
}) {
  return (
    <Pressable
      focusable
      onFocus={onFocus}
      onPress={onPress}
      onLayout={onLayout}
      style={[
        styles.block,
        {
          minHeight,
          padding,
          borderRadius: radius,
          flex: fill ? 1 : undefined,
        },
        focused && styles.blockFocused,
      ]}
    >
      <Text
        style={[
          styles.blockTitle,
          { fontSize: titleFontSize, marginBottom: Math.round(titleFontSize * 0.35) },
        ]}
        allowFontScaling={false}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {block.title}
      </Text>
      <Text
        style={[
          styles.blockContent,
          { fontSize: bodyFontSize, lineHeight: Math.round(bodyFontSize * 1.3) },
        ]}
        allowFontScaling={false}
      >
        {block.content}
      </Text>
    </Pressable>
  );
}

function HeaderButton({ label, accessibilityLabel, onPress, size, disabled }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      focusable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.headerButton,
        { width: size, height: size, borderRadius: Math.round(size * 0.28) },
        focused && styles.headerButtonFocused,
        disabled && styles.headerButtonDisabled,
      ]}
    >
      <Text
        style={[styles.headerButtonText, { fontSize: Math.round(size * 0.45) }]}
        allowFontScaling={false}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function WodBoard({
  wod,
  address,
  port,
  token,
  serverRunning,
  onOpenSettings,
  onClearWod,
}) {
  const { width, height } = useWindowDimensions();
  const [activeKey, setActiveKey] = useState(null);
  const [zoom, setZoom] = useState(1);
  const scrollRef = useRef(null);
  const offsetsRef = useRef({});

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

  const shortSide = Math.min(width, height);
  const headerHeight = clamp(Math.round(height * 0.125), 64, 170);
  const boardPadding = clamp(Math.round(shortSide * 0.026), 12, 40);
  const boardGap = clamp(Math.round(shortSide * 0.017), 8, 24);
  const cardPadding = clamp(Math.round(shortSide * 0.021), 10, 28);
  const cardRadius = clamp(Math.round(shortSide * 0.019), 10, 28);
  const layout = useMemo(
    () =>
      computeBoardLayout({
        blocks,
        width,
        height,
        headerHeight,
        padding: boardPadding,
        gap: boardGap,
        cardPadding,
      }),
    [blocks, width, height, headerHeight, boardPadding, boardGap, cardPadding],
  );
  const columnGroups = useMemo(
    () => groupBlocks(blocks, layout.columns),
    [blocks, layout.columns],
  );
  const perColumn = Math.max(
    1,
    Math.ceil(blocks.length / Math.max(1, layout.columns)),
  );

  function focusBlock(key, index) {
    setActiveKey(key);
    const fallbackRow = Math.floor(index / Math.max(1, layout.columns));
    const y =
      offsetsRef.current[index] ??
      Math.max(0, fallbackRow * (layout.slotHeight + boardGap));
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  }

  function changeZoom(delta) {
    setZoom((current) => clamp(Math.round((current + delta) * 10) / 10, 0.6, 2));
  }

  function handleClearWod() {
    setActiveKey(null);
    offsetsRef.current = {};
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    onClearWod?.();
  }

  const brandSize = clamp(Math.round(Math.min(width / 52, height * 0.028)), 13, 30);
  const subtitleSize = clamp(Math.round(brandSize * 0.52), 8, 15);
  const titleSize = clamp(Math.round(height * 0.03), 17, 36);
  const dateSize = clamp(Math.round(height * 0.016), 10, 21);
  const addressLabelSize = clamp(Math.round(height * 0.011), 8, 15);
  const addressSize = clamp(Math.round(height * 0.016), 10, 21);
  const markSize = clamp(Math.round(shortSide * 0.058), 24, 52);
  const markFontSize = clamp(Math.round(markSize * 0.55), 12, 28);
  const headerGap = clamp(Math.round(shortSide * 0.02), 10, 26);
  const headerButtonSize = clamp(Math.round(shortSide * 0.05), 30, 48);
  const bodyFontSize = Math.max(10, Math.round(layout.bodyFontSize * zoom));
  const titleFontSize = Math.max(12, Math.round(layout.titleFontSize * zoom));
  const scrollable = layout.needsScroll || zoom > 1;
  const online = Boolean(serverRunning);
  const tvAddress = formatTvAddress(address, port) || "…";

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.header,
          { height: headerHeight, paddingHorizontal: boardPadding, gap: headerGap },
        ]}
      >
        <View style={styles.brandWrap}>
          <View
            style={[
              styles.brandMark,
              { width: markSize, height: markSize, borderRadius: Math.round(markSize * 0.26) },
            ]}
          >
            <Text
              style={[styles.brandMarkText, { fontSize: markFontSize }]}
              allowFontScaling={false}
            >
              V
            </Text>
          </View>
          <View style={styles.brandTextWrap}>
            <Text
              style={[styles.brand, { fontSize: brandSize }]}
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
            >
              VICTORY CROSSFIT BOX
            </Text>
            <Text
              style={[styles.subtitle, { fontSize: subtitleSize, marginTop: Math.round(subtitleSize * 0.25) }]}
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.65}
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
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {wod?.title || "Esperando WOD"}
          </Text>
          <Text
            style={[styles.wodDate, { fontSize: dateSize, marginTop: Math.round(dateSize * 0.2) }]}
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {formatLongDate(wod?.date) || "Envía el WOD desde la app del móvil"}
          </Text>
        </View>

        <View style={styles.headerRight}>
          {width >= 1100 ? (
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
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {tvAddress}
              </Text>
            </View>
          ) : null}
          <View style={[styles.headerActions, { gap: Math.round(headerGap * 0.5) }]}>
            <HeaderButton
              label="−"
              accessibilityLabel="Reducir el texto del WOD"
              size={headerButtonSize}
              onPress={() => changeZoom(-0.1)}
              disabled={zoom <= 0.6}
            />
            <HeaderButton
              label="+"
              accessibilityLabel="Aumentar el texto del WOD"
              size={headerButtonSize}
              onPress={() => changeZoom(0.1)}
              disabled={zoom >= 2}
            />
            <HeaderButton
              label="✕"
              accessibilityLabel="Borrar el WOD de la pizarra"
              size={headerButtonSize}
              onPress={handleClearWod}
              disabled={!wod}
            />
            <HeaderButton
              label="⚙"
              accessibilityLabel="Configuración del receptor"
              size={headerButtonSize}
              onPress={onOpenSettings}
            />
          </View>
          <View style={[styles.statusDot, online ? styles.dotOnline : styles.dotOffline]} />
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.boardScroll}
        contentContainerStyle={[
          styles.boardContent,
          blocks.length > 0
            ? { paddingHorizontal: boardPadding, paddingVertical: boardPadding }
            : { padding: boardPadding * 2, justifyContent: "center", alignItems: "center" },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {blocks.length > 0 ? (
          <View
            style={[
              styles.boardRow,
              { gap: boardGap, alignItems: scrollable ? "flex-start" : "stretch" },
            ]}
          >
            {columnGroups.map((group, columnIndex) => (
              <View key={`column-${columnIndex}`} style={[styles.column, { gap: boardGap }]}>
                {group.map((block, blockIndex) => {
                  const key = `${columnIndex}-${blockIndex}-${block.title}`;
                  const index = columnIndex * perColumn + blockIndex;
                  return (
                    <BlockCard
                      key={key}
                      block={block}
                      bodyFontSize={bodyFontSize}
                      titleFontSize={titleFontSize}
                      minHeight={layout.slotHeight}
                      padding={layout.cardPadding}
                      radius={cardRadius}
                      fill={!scrollable}
                      focused={activeKey === key}
                      onFocus={() => focusBlock(key, index)}
                      onPress={() => focusBlock(key, index)}
                      onLayout={(event) => {
                        offsetsRef.current[index] = event.nativeEvent.layout.y;
                      }}
                    />
                  );
                })}
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.empty, { gap: boardGap }]}>
            <Text
              style={[styles.emptyTitle, { fontSize: titleSize }]}
              allowFontScaling={false}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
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
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {formatTvUrl(address, port) || "Conectando…"}
              </Text>
            </View>
            <View style={styles.emptyTokenPill}>
              <Text style={styles.emptyAddressLabel} allowFontScaling={false}>
                CLAVE DE ACCESO (X-VCFB-Token)
              </Text>
              <Text
                style={[
                  styles.emptyAddressValue,
                  styles.tokenValue,
                  { fontSize: clamp(Math.round(height * 0.024), 14, 32) },
                ]}
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {token || "Obteniendo clave…"}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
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
    backgroundColor: "transparent",
  },
  brandWrap: {
    flex: 1.15,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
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
    flex: 1.25,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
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
    flex: 1.15,
    minWidth: 0,
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerButtonFocused: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
  },
  headerButtonDisabled: {
    opacity: 0.4,
  },
  headerButtonText: {
    color: colors.text,
    fontWeight: "900",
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
  boardScroll: {
    flex: 1,
  },
  boardContent: {
    flexGrow: 1,
  },
  boardRow: {
    flexGrow: 1,
    flexDirection: "row",
  },
  column: {
    flex: 1,
    justifyContent: "space-between",
  },
  block: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 7,
    borderLeftColor: colors.accent,
    padding: 22,
    overflow: "hidden",
  },
  blockFocused: {
    borderColor: colors.accent,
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
});
