import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  findNodeHandle,
  useWindowDimensions,
} from "react-native";
import { colors } from "../theme.js";
import { TabataSettingsModal } from "./TabataSettingsModal.js";
import {
  playCountdownBeep,
  playFinishTone,
  playPhaseTone,
  stopAudio,
} from "../audio.js";

const {
  DEFAULT_TIMER_CONFIG,
  PHASE_LABELS,
  advanceTimer,
  createInitialState,
  formatClock,
  normalizeConfig,
  phaseDuration,
} = require("../timer.js");

const WORK_RED = "#FF1E1E";
const TICK_MS = 200;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function phasePalette(phase) {
  if (phase === "work") {
    return {
      time: WORK_RED,
      badgeBg: WORK_RED,
      badgeBorder: WORK_RED,
      badgeText: "#FFFFFF",
    };
  }

  if (phase === "rest") {
    return {
      time: "#FFFFFF",
      badgeBg: "#FFFFFF",
      badgeBorder: "#FFFFFF",
      badgeText: "#0A0A0A",
    };
  }

  if (phase === "done") {
    return {
      time: WORK_RED,
      badgeBg: WORK_RED,
      badgeBorder: WORK_RED,
      badgeText: "#FFFFFF",
    };
  }

  return {
    time: "#E5E5E5",
    badgeBg: "rgba(255, 255, 255, 0.12)",
    badgeBorder: "rgba(255, 255, 255, 0.32)",
    badgeText: "#E5E5E5",
  };
}

function WidgetButton({
  label,
  accessibilityLabel,
  onPress,
  primary,
  height,
  fontSize,
  onFocusChange,
  buttonRef,
  hasTVPreferredFocus,
  nextFocusUp,
  nextFocusDown,
  nextFocusLeft,
  nextFocusRight,
}) {
  const [focused, setFocused] = useState(false);

  const handleFocus = () => {
    setFocused(true);
    if (onFocusChange) onFocusChange(true);
  };

  const handleBlur = () => {
    setFocused(false);
    if (onFocusChange) onFocusChange(false);
  };

  return (
    <Pressable
      ref={buttonRef}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      focusable
      hasTVPreferredFocus={hasTVPreferredFocus}
      nextFocusUp={nextFocusUp}
      nextFocusDown={nextFocusDown}
      nextFocusLeft={nextFocusLeft}
      nextFocusRight={nextFocusRight}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={[
        styles.controlButton,
        { height },
        primary && styles.controlButtonPrimary,
        focused && (primary ? styles.controlButtonPrimaryFocused : styles.controlButtonFocused),
      ]}
    >
      <Text
        style={[
          styles.controlButtonText,
          { fontSize },
          primary && styles.controlButtonTextPrimary,
          focused && styles.controlButtonTextFocused,
        ]}
        allowFontScaling={false}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function GearButton({
  onPress,
  size,
  onFocusChange,
  buttonRef,
  hasTVPreferredFocus,
  nextFocusUp,
  nextFocusDown,
  nextFocusLeft,
  nextFocusRight,
}) {
  const [focused, setFocused] = useState(false);

  const handleFocus = () => {
    setFocused(true);
    if (onFocusChange) onFocusChange(true);
  };

  const handleBlur = () => {
    setFocused(false);
    if (onFocusChange) onFocusChange(false);
  };

  return (
    <Pressable
      ref={buttonRef}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Configurar el temporizador Tabata"
      focusable
      hasTVPreferredFocus={hasTVPreferredFocus}
      nextFocusUp={nextFocusUp}
      nextFocusDown={nextFocusDown}
      nextFocusLeft={nextFocusLeft}
      nextFocusRight={nextFocusRight}
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={[
        styles.gearButton,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
        },
        focused && styles.gearButtonFocused,
      ]}
    >
      <Text style={[styles.gearButtonText, { fontSize: Math.round(size * 0.52) }]} allowFontScaling={false}>
        ⚙
      </Text>
    </Pressable>
  );
}

export function TabataTimerWidget() {
  const { width, height } = useWindowDimensions();

  const [config, setConfig] = useState(DEFAULT_TIMER_CONFIG);
  const [timer, setTimer] = useState(() => createInitialState(DEFAULT_TIMER_CONFIG));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusedCount, setFocusedCount] = useState(0);
  const [preferGearFocus, setPreferGearFocus] = useState(false);
  const [focusTags, setFocusTags] = useState({ play: null, restart: null, gear: null });

  const playRef = useRef(null);
  const restartRef = useRef(null);
  const gearRef = useRef(null);

  useEffect(() => {
    const handles = {
      play: findNodeHandle(playRef.current),
      restart: findNodeHandle(restartRef.current),
      gear: findNodeHandle(gearRef.current),
    };

    setFocusTags(handles);
  }, []);

  const configRef = useRef(config);
  const timerRef = useRef(timer);
  const deadlineRef = useRef(null);
  const lastBeepSecondRef = useRef(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const commit = useCallback((next) => {
    timerRef.current = next;
    setTimer(next);
  }, []);

  useEffect(() => () => stopAudio(), []);

  useEffect(() => {
    if (!timer.running) {
      deadlineRef.current = null;
      return undefined;
    }

    if (deadlineRef.current == null) {
      deadlineRef.current = Date.now() + timer.remaining * 1000;
    }

    let cancelled = false;

    const tick = () => {
      if (cancelled) return;

      const current = timerRef.current;
      if (!current.running) return;

      const activeConfig = configRef.current;
      let deadline = deadlineRef.current;

      if (deadline == null) {
        deadline = Date.now() + current.remaining * 1000;
        deadlineRef.current = deadline;
      }

      const now = Date.now();
      const msLeft = deadline - now;

      if (msLeft > 0) {
        const remaining = Math.max(1, Math.ceil(msLeft / 1000));

        if (remaining !== current.remaining) {
          if (
            remaining <= 3 &&
            remaining >= 1 &&
            lastBeepSecondRef.current !== remaining
          ) {
            lastBeepSecondRef.current = remaining;
            playCountdownBeep();
          }
          commit({ ...current, remaining });
        }
        return;
      }

      // El intervalo terminó. El while cubre el caso de que la TV haya estado
      // bloqueada y hayan pasado varias fases de golpe.
      let next = advanceTimer(current, activeConfig);
      let boundary = deadline;
      let nextDeadline = boundary + next.remaining * 1000;

      while (next.phase !== "done" && nextDeadline <= now) {
        boundary = nextDeadline;
        next = advanceTimer(next, activeConfig);
        nextDeadline = boundary + next.remaining * 1000;
      }

      lastBeepSecondRef.current = null;

      if (next.phase === "done") {
        deadlineRef.current = null;
        commit({ ...next, running: false });
        playFinishTone();
        return;
      }

      deadlineRef.current = nextDeadline;
      commit(next);
      playPhaseTone();
    };

    tick();
    const interval = setInterval(tick, TICK_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [timer.running, commit]);

  const toggleRunning = useCallback(() => {
    const current = timerRef.current;

    if (current.phase === "done") {
      lastBeepSecondRef.current = null;
      deadlineRef.current = null;
      commit({ ...createInitialState(configRef.current), running: true });
      return;
    }

    deadlineRef.current = null;
    commit({ ...current, running: !current.running });
  }, [commit]);

  const resetTimer = useCallback(() => {
    lastBeepSecondRef.current = null;
    deadlineRef.current = null;
    commit(createInitialState(configRef.current));
  }, [commit]);

  const openSettings = useCallback(() => {
    const current = timerRef.current;

    if (current.running) {
      deadlineRef.current = null;
      commit({ ...current, running: false });
    }
    setSettingsOpen(true);
  }, [commit]);

  const applySettings = useCallback(
    (nextConfig) => {
      const target = normalizeConfig(nextConfig);
      configRef.current = target;
      setConfig(target);

      lastBeepSecondRef.current = null;
      deadlineRef.current = null;
      commit(createInitialState(target));
      setSettingsOpen(false);
    },
    [commit],
  );

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    setPreferGearFocus(true);
  }, []);

  const handleChildFocusChange = useCallback((isFocused) => {
    setFocusedCount((current) => Math.max(0, current + (isFocused ? 1 : -1)));
  }, []);

  const widgetFocused = focusedCount > 0;

  const palette = phasePalette(timer.phase);
  const duration = phaseDuration(timer.phase, config);
  const progress =
    timer.phase === "done" || duration <= 0
      ? timer.phase === "done"
        ? 1
        : 0
      : clamp(1 - timer.remaining / duration, 0, 1);

  const rounds = Math.max(1, config.rounds);
  const currentRound = clamp(timer.round, 1, rounds);
  const widgetWidth = clamp(Math.round(width * 0.34), 340, 560);
  const timeFontSize = clamp(Math.round(widgetWidth * 0.2), 64, 118);
  const badgeFontSize = clamp(Math.round(widgetWidth * 0.05), 16, 26);
  const roundFontSize = clamp(Math.round(widgetWidth * 0.042), 15, 22);
  const gearSize = clamp(Math.round(widgetWidth * 0.15), 52, 84);
  const controlHeight = clamp(Math.round(height * 0.1), 64, 100);
  const controlFontSize = clamp(Math.round(controlHeight * 0.5), 26, 46);

  return (
    <View style={styles.root}>
      <View
        style={[styles.widget, { maxWidth: widgetWidth }, widgetFocused && styles.widgetFocused]}
      >
        <View style={styles.topRow}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: palette.badgeBg,
                borderColor: palette.badgeBorder,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: palette.badgeText, fontSize: badgeFontSize },
              ]}
              allowFontScaling={false}
              numberOfLines={1}
            >
              {PHASE_LABELS[timer.phase] || "PREPARACIÓN"}
            </Text>
          </View>

          <Text
            style={[styles.rounds, { fontSize: roundFontSize }]}
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            RONDA {currentRound} / {rounds}
          </Text>

          <GearButton
            size={gearSize}
            onPress={openSettings}
            onFocusChange={handleChildFocusChange}
            buttonRef={gearRef}
            hasTVPreferredFocus={preferGearFocus}
            nextFocusDown={focusTags.play}
            nextFocusLeft={focusTags.restart}
          />
        </View>

        <Text
          style={[
            styles.time,
            {
              color: palette.time,
              fontSize: timeFontSize,
              lineHeight: Math.round(timeFontSize * 1.04),
            },
          ]}
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
        >
          {formatClock(timer.remaining)}
        </Text>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: palette.time,
              },
            ]}
          />
        </View>

        <View style={styles.controls}>
          <WidgetButton
            label={timer.running ? "❚❚" : "▶"}
            accessibilityLabel={
              timer.running ? "Pausar el temporizador" : "Iniciar el temporizador"
            }
            onPress={toggleRunning}
            primary
            height={controlHeight}
            fontSize={controlFontSize}
            onFocusChange={handleChildFocusChange}
            buttonRef={playRef}
            hasTVPreferredFocus={!preferGearFocus}
            nextFocusUp={focusTags.gear}
            nextFocusRight={focusTags.restart}
          />
          <WidgetButton
            label="↺"
            accessibilityLabel="Reiniciar el temporizador"
            onPress={resetTimer}
            height={controlHeight}
            fontSize={controlFontSize}
            onFocusChange={handleChildFocusChange}
            buttonRef={restartRef}
            nextFocusUp={focusTags.gear}
            nextFocusLeft={focusTags.play}
          />
        </View>
      </View>

      <TabataSettingsModal
        visible={settingsOpen}
        config={config}
        onApply={applySettings}
        onCancel={closeSettings}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    paddingHorizontal: 28,
  },
  widget: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 3,
    borderColor: "#2A2A2A",
    backgroundColor: "#0A0A0A",
    padding: 22,
    gap: 14,
    shadowColor: "#000000",
    shadowOpacity: 0.9,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
  },
  widgetFocused: {
    borderColor: WORK_RED,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  badge: {
    minWidth: 0,
    flexShrink: 1,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  badgeText: {
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  rounds: {
    flex: 1,
    minWidth: 0,
    color: colors.muted,
    fontWeight: "900",
    letterSpacing: 0.8,
    textAlign: "right",
  },
  gearButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: "#2A2A2A",
  },
  gearButtonFocused: {
    borderColor: WORK_RED,
    backgroundColor: colors.surfaceAlt,
  },
  gearButtonText: {
    color: colors.text,
    fontWeight: "900",
  },
  time: {
    fontWeight: "900",
    letterSpacing: 1,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  controls: {
    flexDirection: "row",
    gap: 14,
  },
  controlButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#2A2A2A",
    backgroundColor: colors.surface,
  },
  controlButtonPrimary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  controlButtonFocused: {
    borderColor: WORK_RED,
    backgroundColor: colors.surfaceAlt,
  },
  controlButtonPrimaryFocused: {
    borderColor: "#FFFFFF",
    backgroundColor: WORK_RED,
  },
  controlButtonText: {
    color: colors.text,
    fontWeight: "900",
  },
  controlButtonTextFocused: {
    color: "#FFFFFF",
  },
  controlButtonTextPrimary: {
    color: "#FFFFFF",
  },
});
