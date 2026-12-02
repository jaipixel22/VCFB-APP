import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { Button, StylesContext } from "./ui.js";

export function WelcomeOverlay({ onDone }) {
  const styles = React.useContext(StylesContext);
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.9)).current;
  const titleOffset = useRef(new Animated.Value(20)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const barScale = useRef(new Animated.Value(0.01)).current;
  const doneRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (cancelled || doneRef.current) return;
      doneRef.current = true;
      onDone();
    };

    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 7,
          tension: 70,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleOffset, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(barScale, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(350),
      Animated.timing(fade, {
        toValue: 0,
        duration: 320,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    sequence.start(({ finished }) => {
      if (finished) finish();
    });

    return () => {
      cancelled = true;
      sequence.stop();
    };
  }, [barScale, fade, onDone, scale, titleOffset, titleOpacity]);

  function skip() {
    if (doneRef.current) return;
    doneRef.current = true;
    Animated.timing(fade, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(() => onDone());
  }

  return (
    <Animated.View
      style={[
        local.backdrop,
        { backgroundColor: styles.app.backgroundColor, opacity: fade },
      ]}
    >
      <Animated.View
        style={[
          local.card,
          {
            backgroundColor: styles.card.backgroundColor,
            borderColor: styles.card.borderColor,
            transform: [{ scale }],
          },
        ]}
      >
        <Text style={[styles.brand, local.center]}>
          VICTORY <Text style={styles.accent}>BOX</Text>
        </Text>

        <Animated.View
          style={{
            opacity: titleOpacity,
            transform: [{ translateY: titleOffset }],
            alignItems: "center",
            gap: 8,
          }}
        >
          <Text style={styles.eyebrow}>Primera entrada</Text>
          <Text style={[styles.title, local.welcomeTitle]}>
            BIENVENIDO{"\n"}
            <Text style={styles.accent}>WILLIAM</Text>
          </Text>
          <Text style={[styles.muted, local.center]}>
            Tu Box local está listo en este teléfono.
          </Text>
        </Animated.View>

        <View style={[local.barTrack, { backgroundColor: styles.cardSoft.backgroundColor }]}>
          <Animated.View
            style={[
              local.barFill,
              {
                backgroundColor: styles.accent.color,
                transform: [{ scaleX: barScale }],
              },
            ]}
          />
        </View>

        <Button label="Entrar" variant="ghost" small onPress={skip} />
      </Animated.View>
    </Animated.View>
  );
}

const local = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    justifyContent: "center",
    padding: 24,
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 26,
    gap: 18,
    alignItems: "center",
  },
  center: {
    textAlign: "center",
  },
  welcomeTitle: {
    fontSize: 30,
    lineHeight: 36,
    textAlign: "center",
    letterSpacing: 0.4,
  },
  barTrack: {
    width: "100%",
    height: 4,
    borderRadius: 4,
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    height: "100%",
    borderRadius: 4,
  },
});
