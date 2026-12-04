import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import {
  AthleteDialog,
  BackupPasswordDialog,
  MetricDialog,
  PaymentDialog,
  PinDialog,
  PlanDialog,
  RecordDialog,
  WodDialog,
} from "./src/components/Dialogs.js";
import { Button, StylesContext, makeStyles } from "./src/components/ui.js";
import { PinDots, PinPad } from "./src/components/PinPad.js";
import { WelcomeOverlay } from "./src/components/WelcomeOverlay.js";
import {
  AthletesScreen,
  BackupScreen,
  HomeScreen,
  PaymentsScreen,
  RmScreen,
  WodsScreen,
} from "./src/screens/Screens.js";
import { palette } from "./src/theme.js";
import * as DB from "./src/db.js";
import * as Vault from "./src/crypto.js";

const C = require("./src/core.js");
const V = require("./src/validation.js");
const Rm = require("./src/rm.js");
const Seed = require("./src/seed.js");

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

function utf8ByteLength(value) {
  let bytes = 0;
  for (const char of String(value)) {
    const code = char.codePointAt(0);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}
const CLOSED_DIALOGS = {
  athlete: { visible: false, initial: null },
  payment: { visible: false, initial: null, athleteId: "" },
  wod: { visible: false, initial: null },
  plan: { visible: false, initial: null },
  pin: { visible: false, mode: "create" },
  backupPassword: { visible: false, mode: "export", pendingEnvelope: null },
  metric: { visible: false, initial: null },
  record: { visible: false, athlete: null, metric: null, initial: null },
};
const TABS = [
  { id: "home", label: "Inicio", icon: "◉" },
  { id: "athletes", label: "Atletas", icon: "👥" },
  { id: "payments", label: "Pagos", icon: "💵" },
  { id: "wods", label: "WODs", icon: "🏋️" },
  { id: "rm", label: "RM", icon: "🏅" },
  { id: "backup", label: "Respaldo", icon: "🛟" },
];

function useAppStyles(colors) {
  return useMemo(() => {
    const base = makeStyles(colors);
    return {
      ...base,
      app: { flex: 1, backgroundColor: colors.bg },
      header: {
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      },
      headerTitle: { color: colors.text, fontSize: 18, fontWeight: "900", letterSpacing: -0.3 },
      localPill: { color: colors.muted, fontSize: 11, fontWeight: "800", marginTop: 2 },
      themeButton: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
      nav: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-around",
        paddingTop: 8,
        paddingBottom: 8,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      },
      navItem: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 4, opacity: 0.55 },
      navItemActive: { opacity: 1 },
      navIcon: { fontSize: 17 },
      navLabel: { color: colors.text, fontSize: 10, fontWeight: "800" },
      loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: colors.bg },
      lockWrap: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: colors.bg },
      lockCard: { padding: 20, gap: 12, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
      lockTitle: { color: colors.text, fontSize: 21, fontWeight: "900", textAlign: "center" },
      lockText: { color: colors.muted, fontSize: 13, textAlign: "center", lineHeight: 19 },
      toastText: { color: colors.text, fontSize: 13, fontWeight: "800", textAlign: "center" },
    };
  }, [colors]);
}

function LockScreen({ styles, pinEnabled, pinLength, onUnlock, onForgot }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const knownLength = pinLength || 0;

  useEffect(() => {
    let alive = true;
    Vault.getPinLockoutSeconds().then((seconds) => {
      if (alive && seconds > 0) setCooldown(seconds);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((current) => (current <= 1 ? 0 : current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function submit(candidate = pin) {
    if (busy || cooldown > 0) return;
    if (!/^\d{6,12}$/.test(candidate)) {
      setError("El PIN debe tener entre 6 y 12 dígitos.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await onUnlock(candidate);
      if (result && result.ok) {
        setPin("");
        setError("");
        setCooldown(0);
      } else {
        setPin("");
        if (result && result.lockedSeconds > 0) {
          setCooldown(result.lockedSeconds);
          setError(`Demasiados intentos fallidos. Espera ${result.lockedSeconds} s.`);
        } else if (result && result.error) {
          setError(result.error);
        } else {
          setError("PIN incorrecto.");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.lockWrap} keyboardShouldPersistTaps="handled">
      <View style={styles.lockCard}>
        <Text style={[styles.brand, { textAlign: "center" }]}>VICTORY <Text style={styles.accent}>BOX</Text></Text>
        <Text style={styles.lockTitle}>App bloqueada</Text>
        <Text style={styles.lockText}>
          {pinEnabled
            ? "Ingresa tu PIN para abrir los datos guardados en este teléfono."
            : "No hay una clave local disponible. Restaura la demo para volver a usar la app."}
        </Text>
        {error || cooldown > 0 ? (
          <View style={styles.errorBanner}>
            <Text style={[styles.errorText, { textAlign: "center" }]}>
              {cooldown > 0 ? `Demasiados intentos. Espera ${cooldown} s.` : error}
            </Text>
          </View>
        ) : null}
        {pinEnabled ? (
          <>
            <PinDots length={knownLength || Math.max(pin.length, 6)} filled={pin.length} />
            <PinPad
              value={pin}
              onChange={(next) => { setPin(next); if (error) setError(""); }}
              maxLength={knownLength || 12}
              disabled={busy || cooldown > 0}
              onComplete={knownLength ? (next) => submit(next) : undefined}
            />
            <Button
              label={busy ? "Abriendo..." : cooldown > 0 ? `Espera ${cooldown} s` : "Desbloquear"}
              onPress={() => submit()}
              disabled={busy || cooldown > 0 || pin.length < 6}
            />
            <Button label="¿Olvidaste tu PIN?" variant="ghost" small onPress={onForgot} />
          </>
        ) : (
          <Button label="Restaurar demo" onPress={onForgot} />
        )}
      </View>
    </ScrollView>
  );
}

export default function App() {
  const [theme, setTheme] = useState("dark");
  const themedColors = useMemo(() => palette(theme), [theme]);
  const styles = useAppStyles(themedColors);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState("");
  const [state, setState] = useState(null);
  const stateRef = useRef(null);
  const rawRef = useRef(null);
  const persistQueueRef = useRef(Promise.resolve());
  const systemPickerActiveRef = useRef(false);
  const [todayKey, setTodayKey] = useState(() => C.todayISO());
  const [showWelcome, setShowWelcome] = useState(false);
  const [locked, setLocked] = useState(false);
  const [encryptionEnabled, setEncryptionEnabled] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinLength, setPinLength] = useState(null);
  const [tab, setTab] = useState("home");
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const [dialogs, setDialogs] = useState(CLOSED_DIALOGS);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    const interval = setInterval(() => {
      const nextDay = C.todayISO();
      setTodayKey((current) => (current === nextDay ? current : nextDay));
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const persist = useCallback((next) => {
    const task = async () => {
      const payload = await Vault.encryptState(next);
      await DB.saveRawState(payload);
      rawRef.current = payload;
      return payload;
    };
    const run = persistQueueRef.current.then(task, task);
    persistQueueRef.current = run.catch(() => {});
    return run;
  }, []);

  const commit = useCallback(async (updater, message) => {
    const previous = stateRef.current;
    if (!previous && typeof updater === "function") {
      return { ok: false, error: "Los datos locales no están cargados." };
    }
    const next = typeof updater === "function" ? updater(previous) : updater;
    stateRef.current = next;
    setState(next);
    try {
      await persist(next);
      if (message) showToast(message);
      return { ok: true };
    } catch (error) {
      stateRef.current = previous;
      setState(previous);
      const errMsg = "No se pudo guardar en este teléfono.";
      showToast(errMsg);
      return { ok: false, error: errMsg };
    }
  }, [persist, showToast]);

  const boot = useCallback(async () => {
    setBooting(true);
    setBootError("");
    try {
      await DB.initDb();
      const [savedTheme, welcomeSeen] = await Promise.all([
        DB.getSetting("theme"),
        DB.getSetting("welcome_seen"),
      ]);
      const [encrypted, pin, pinSize] = await Promise.all([
        Vault.isEncryptionEnabled(),
        Vault.hasPin(),
        Vault.getPinLength(),
      ]);
      setEncryptionEnabled(encrypted);
      setPinEnabled(pin);
      setPinLength(pinSize);
      setShowWelcome(!welcomeSeen);
      if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);

      const raw = await DB.loadRawState();
      rawRef.current = raw;
      let loaded = null;
      if (!raw) {
        loaded = Seed.seedState();
        await persist(loaded);
      } else if (raw.encrypted) {
        if (!encrypted) {
          stateRef.current = null;
          setState(null);
          setLocked(true);
        } else if (pin) {
          stateRef.current = null;
          setState(null);
          setLocked(true);
        } else {
          try {
            loaded = V.normalizeState(await Vault.decryptState(raw));
          } catch (error) {
            stateRef.current = null;
            setState(null);
            setLocked(true);
          }
        }
      } else if (pin) {
        stateRef.current = null;
        setState(null);
        setLocked(true);
      } else {
        try {
          loaded = V.normalizeState(raw);
        } catch (error) {
          loaded = Seed.seedState();
          await persist(loaded);
        }
      }
      if (loaded) {
        stateRef.current = loaded;
        setState(loaded);
        setLocked(false);
      }
    } catch (error) {
      setBootError("No se pudo abrir la base de datos local en este teléfono.");
    } finally {
      setBooting(false);
    }
  }, [persist]);

  useEffect(() => {
    boot();
  }, [boot]);

  const closeAllDialogs = useCallback(() => {
    setDialogs(CLOSED_DIALOGS);
  }, []);

  const finishWelcome = useCallback(() => {
    setShowWelcome(false);
    DB.setSetting("welcome_seen", "1").catch(() => {});
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        const nextDay = C.todayISO();
        setTodayKey((current) => (current === nextDay ? current : nextDay));
        return;
      }
      if (nextState === "background" && pinEnabled && !locked && !systemPickerActiveRef.current) {
        closeAllDialogs();
        stateRef.current = null;
        setState(null);
        setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [pinEnabled, locked, closeAllDialogs]);

  async function unlock(pin) {
    let verification;
    try {
      verification = await Vault.verifyPinDetailed(pin);
    } catch (error) {
      verification = { ok: false, lockedSeconds: 0, attemptsLeft: 0 };
    }
    if (!verification.ok) {
      return {
        ok: false,
        lockedSeconds: verification.lockedSeconds,
        error: verification.attemptsLeft > 0
          ? `PIN incorrecto. Te quedan ${verification.attemptsLeft} intento${verification.attemptsLeft === 1 ? "" : "s"}.`
          : "PIN incorrecto.",
      };
    }
    try {
      const plain = await Vault.decryptState(rawRef.current);
      const clean = V.normalizeState(plain);
      stateRef.current = clean;
      setState(clean);
      setLocked(false);
      showToast("App desbloqueada.");
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        lockedSeconds: 0,
        error: "No se pudo abrir la información. Usa «¿Olvidaste tu PIN?» para restablecer.",
      };
    }
  }

  function resetAccess() {
    Alert.alert(
      "Restablecer acceso",
      "Se quitará el PIN y el cifrado. Si los datos estaban cifrados no se podrán recuperar; si no lo estaban, se conservarán. ¿Continuar?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Restablecer",
          style: "destructive",
          onPress: async () => {
            const raw = rawRef.current;
            let keep = null;
            try {
              if (raw && !raw.encrypted) keep = V.normalizeState(raw);
            } catch (error) {
              keep = null;
            }
            const next = keep || Seed.seedState();
            const plain = { version: 1, ...next };
            const run = persistQueueRef.current.then(async () => {
              await DB.saveRawState(plain);
              rawRef.current = plain;
            });
            persistQueueRef.current = run.catch(() => {});
            try {
              await run;
            } catch (error) {
              showToast("No se pudo guardar. El PIN y el cifrado siguen activos.");
              return;
            }
            await Vault.removePin();
            await Vault.disableEncryption();
            stateRef.current = next;
            setState(next);
            setPinEnabled(false);
            setPinLength(null);
            setEncryptionEnabled(false);
            setLocked(false);
            showToast(keep ? "Acceso restablecido." : "Acceso restablecido con la demo.");
          },
        },
      ],
    );
  }

  async function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      await DB.setSetting("theme", next);
    } catch (error) {
      showToast("No se pudo guardar el tema.");
    }
  }

  function openDialog(name, payload) {
    setDialogs((current) => ({ ...current, [name]: { ...CLOSED_DIALOGS[name], visible: true, ...payload } }));
  }

  function closeDialog(name) {
    setDialogs((current) => ({ ...current, [name]: { ...current[name], visible: false } }));
  }

  const openPayment = useCallback((athleteId = "") => openDialog("payment", { initial: null, athleteId }), []);

  async function saveAthlete(payload) {
    const clean = V.sanitizeAthleteFields(payload);
    if (!clean.nombre) return { error: "Escribe el nombre del atleta." };
    const initial = dialogs.athlete.initial;
    const res = await commit((current) => {
      const athletes = initial
        ? current.athletes.map((item) => (item.id === initial.id ? { ...item, ...clean } : item))
        : [...current.athletes, { id: Seed.uid("ath"), ...clean }];
      return { ...current, athletes };
    }, initial ? "Atleta actualizado." : "Atleta registrado.");
    if (!res.ok) return { error: res.error };
    closeDialog("athlete");
    return { ok: true };
  }

  async function savePayment(payload) {
    if (!stateRef.current) return { error: "Los datos locales no están disponibles." };
    const { id, athleteId, planId, monto, fechaPago, fechaInicio, extendFromLatest, metodoPago, referencia } = payload;
    const plan = stateRef.current.plans.find((item) => String(item.id) === String(planId));
    if (!athleteId || !plan || !C.isValidISODate(fechaInicio)) {
      return { error: "Completa atleta, plan y fecha válida (AAAA-MM-DD)." };
    }
    const cleanMonto = Math.round(V.cleanNumber(monto, 0, 1000000, Number(plan.precio)) * 100) / 100;
    const editingId = id || null;
    const cleanFechaPago = editingId && C.isValidISODate(fechaPago) ? fechaPago : C.todayISO();
    const resolved = C.resolvePaymentWindow(
      stateRef.current.payments,
      athleteId,
      fechaInicio,
      plan.duracionDias,
      { extendFromLatest: !editingId && extendFromLatest, excludePaymentId: editingId },
    );
    if (!resolved.end) return { error: "No se pudo calcular la fecha de vencimiento." };

    const record = {
      id: editingId || Seed.uid("pay"),
      athleteId,
      planId: plan.id,
      monto: cleanMonto,
      metodoPago: V.cleanText(metodoPago, 60) || "Otro",
      referencia: V.cleanText(referencia, 100),
      fechaPago: cleanFechaPago,
      fechaInicio: resolved.start,
      fechaFin: resolved.end,
    };

    const res = await commit((current) => ({
      ...current,
      payments: editingId
        ? current.payments.map((item) => (item.id === editingId ? record : item))
        : [...current.payments, record],
    }), editingId ? "Pago actualizado." : `Pago registrado. Cubre hasta ${resolved.end}.`);
    if (!res.ok) return { error: res.error };
    closeDialog("payment");
    return { ok: true };
  }

  async function savePlan(payload) {
    const clean = V.sanitizePlanFields(payload);
    if (!clean.nombre || !Number.isFinite(Number(payload.precio)) || Number(payload.precio) <= 0 || !Number.isInteger(Number(payload.duracionDias)) || Number(payload.duracionDias) < 1) {
      return { error: "Completa nombre, precio y duración." };
    }
    const initial = dialogs.plan.initial;
    const res = await commit((current) => {
      const plans = initial
        ? current.plans.map((item) => (item.id === initial.id ? { ...item, ...clean } : item))
        : [...current.plans, { id: Seed.uid("plan"), ...clean }];
      return { ...current, plans };
    }, initial ? "Plan actualizado." : "Plan creado.");
    if (!res.ok) return { error: res.error };
    closeDialog("plan");
    return { ok: true };
  }

  async function saveMetric(payload) {
    const initial = dialogs.metric.initial;
    const check = Rm.validateMetric(payload, stateRef.current?.rmMetrics || [], initial?.id);
    if (!check.ok) return { error: check.error };
    const res = await commit((current) => {
      const metrics = current.rmMetrics || [];
      if (initial) {
        return {
          ...current,
          rmMetrics: metrics.map((item) =>
            String(item.id) === String(initial.id) ? { ...item, ...check.metric } : item,
          ),
        };
      }
      return {
        ...current,
        rmMetrics: [
          ...metrics,
          {
            id: Seed.uid("rm_metric"),
            ...check.metric,
            orden: Rm.nextOrder(metrics, check.metric.categoria),
            activo: true,
          },
        ],
      };
    }, initial ? "Prueba actualizada." : "Prueba añadida al catálogo.");
    if (!res.ok) return { error: res.error };
    closeDialog("metric");
    return { ok: true };
  }

  async function toggleMetric(metric) {
    const archiving = metric.activo !== false;
    const res = await commit((current) => ({
      ...current,
      rmMetrics: (current.rmMetrics || []).map((item) =>
        String(item.id) === String(metric.id) ? { ...item, activo: !archiving } : item,
      ),
    }), archiving ? "Prueba archivada." : "Prueba restaurada.");
    if (!res.ok) showToast(res.error);
  }

  async function saveRecord(payload) {
    const athlete = dialogs.record.athlete;
    const metric = dialogs.record.metric;
    if (!athlete || !metric) return { error: "Selecciona un atleta y una prueba." };
    const check = Rm.validateMark(metric.tipoValor, payload.valor);
    if (!check.ok) return { error: check.error };
    if (!C.isValidISODate(payload.fecha)) {
      return { error: "Escribe una fecha válida (AAAA-MM-DD)." };
    }
    const existing = Rm.findRecord(
      stateRef.current?.rmRecords || [],
      athlete.id,
      metric.id,
    );
    const record = {
      id: existing?.id || Seed.uid("rm_record"),
      athleteId: athlete.id,
      metricId: metric.id,
      valor: check.valor,
      nota: V.cleanText(payload.nota, 160),
      fecha: payload.fecha,
      updatedAt: new Date().toISOString(),
    };
    const res = await commit((current) => ({
      ...current,
      rmRecords: [...(current.rmRecords || []).filter((item) => String(item.id) !== String(record.id)), record],
    }), existing ? "Marca actualizada." : "Marca registrada.");
    if (!res.ok) return { error: res.error };
    closeDialog("record");
    return { ok: true };
  }

  function deleteRecord(athlete, metric) {
    confirmDelete(
      "Borrar marca",
      `¿Borrar la marca de ${athlete.nombre} en ${metric.nombre}?`,
      async () => {
        await commit((current) => ({
          ...current,
          rmRecords: Rm.removeRecord(current.rmRecords || [], athlete.id, metric.id),
        }), "Marca eliminada.");
      },
    );
  }

  async function saveWod(payload) {
    if (!C.isValidISODate(payload.fecha)) {
      return { error: "Escribe una fecha válida (AAAA-MM-DD)." };
    }
    const clean = V.sanitizeWodFields(payload);
    if (!clean.titulo || !clean.tipo || !clean.descripcion) {
      return { error: "Completa todos los datos del WOD." };
    }
    const initial = dialogs.wod.initial;
    const res = await commit((current) => {
      const wods = initial
        ? current.wods.map((item) => (item.id === initial.id ? { ...item, ...clean } : item))
        : [...current.wods, { id: Seed.uid("wod"), ...clean }];
      return { ...current, wods };
    }, initial ? "WOD actualizado." : "WOD publicado.");
    if (!res.ok) return { error: res.error };
    closeDialog("wod");
    return { ok: true };
  }

  function confirmDelete(title, message, action) {
    Alert.alert(title, message, [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: action },
    ]);
  }

  function deleteAthlete(row) {
    confirmDelete("Eliminar atleta", `¿Eliminar a ${row.nombre} y todos sus pagos?`, async () => {
      await commit((current) => ({
        ...current,
        athletes: current.athletes.filter((item) => item.id !== row.id),
        payments: current.payments.filter((item) => item.athleteId !== row.id),
      }), "Atleta eliminado.");
    });
  }

  function deletePayment(payment) {
    confirmDelete("Eliminar pago", "La membresía volverá a calcularse.", async () => {
      await commit((current) => ({
        ...current,
        payments: current.payments.filter((item) => item.id !== payment.id),
      }), "Pago eliminado.");
    });
  }

  function deletePlan(plan) {
    if (stateRef.current.payments.some((item) => String(item.planId) === String(plan.id))) {
      return showToast("No puedes eliminar un plan con pagos asociados.");
    }
    confirmDelete("Eliminar plan", `¿Eliminar el plan ${plan.nombre}?`, async () => {
      await commit((current) => ({
        ...current,
        plans: current.plans.filter((item) => item.id !== plan.id),
      }), "Plan eliminado.");
    });
  }

  function deleteWod(wod) {
    confirmDelete("Eliminar WOD", `¿Eliminar "${wod.titulo}"?`, async () => {
      await commit((current) => ({
        ...current,
        wods: current.wods.filter((item) => item.id !== wod.id),
      }), "WOD eliminado.");
    });
  }

  async function writeAndShareBackup(payload, filename) {
    const file = new File(Paths.cache, filename);
    file.create({ overwrite: true });
    await file.write(JSON.stringify(payload, null, 2));
    if (await Sharing.isAvailableAsync()) {
      systemPickerActiveRef.current = true;
      try {
        await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: "Respaldo Victory Box" });
      } finally {
        systemPickerActiveRef.current = false;
      }
    } else {
      showToast("Respaldo creado en el teléfono.");
    }
  }

  async function exportBackup() {
    if (encryptionEnabled) {
      showToast("El cifrado está activo: el respaldo se exportará cifrado.");
      openEncryptedExport();
      return;
    }
    try {
      const payload = {
        app: "victory-box-expo",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: stateRef.current,
      };
      await writeAndShareBackup(payload, `victory-box-${C.todayISO()}.json`);
    } catch (error) {
      showToast("No se pudo exportar el respaldo.");
    }
  }

  function openEncryptedExport() {
    openDialog("backupPassword", { mode: "export", pendingEnvelope: null });
  }

  function confirmImportState(clean) {
    Alert.alert("Importar respaldo", "Se reemplazarán los datos actuales.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Importar",
        style: "destructive",
        onPress: async () => commit(clean, "Respaldo importado."),
      },
    ]);
  }

  async function handleBackupPassword(password) {
    const { mode, pendingEnvelope } = dialogs.backupPassword;
    if (mode === "export") {
      try {
        const plainPayload = {
          app: "victory-box-expo",
          version: 1,
          exportedAt: new Date().toISOString(),
          data: stateRef.current,
        };
        const encryptedPayload = await Vault.encryptBackupWithPassword(plainPayload, password);
        closeDialog("backupPassword");
        await writeAndShareBackup(encryptedPayload, `victory-box-cifrado-${C.todayISO()}.json`);
        return { ok: true };
      } catch (error) {
        return { error: error.message || "No se pudo cifrar el respaldo." };
      }
    }

    try {
      const decrypted = await Vault.decryptBackupWithPassword(pendingEnvelope, password);
      const clean = V.normalizeImported(decrypted);
      closeDialog("backupPassword");
      confirmImportState(clean);
      return { ok: true };
    } catch (error) {
      return { error: "Contraseña incorrecta o respaldo dañado." };
    }
  }

  async function importBackup() {
    systemPickerActiveRef.current = true;
    let result;
    try {
      result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain", "application/octet-stream", "*/*"],
        copyToCacheDirectory: true,
        multiple: false,
      });
    } catch (error) {
      showToast("No se pudo abrir el selector de archivos.");
      return;
    } finally {
      systemPickerActiveRef.current = false;
    }

    try {
      if (result.canceled || !result.assets || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > MAX_IMPORT_BYTES) {
        showToast("El archivo es demasiado grande.");
        return;
      }
      const file = new File(asset.uri);
      if (typeof file.size === "number" && file.size > MAX_IMPORT_BYTES) {
        showToast("El archivo es demasiado grande.");
        return;
      }
      const text = await file.text();
      if (text.length > MAX_IMPORT_BYTES || utf8ByteLength(text) > MAX_IMPORT_BYTES) {
        showToast("El archivo es demasiado grande.");
        return;
      }
      const raw = JSON.parse(text);
      if (raw && raw.encrypted && raw.kdf === "pbkdf2-sha256") {
        openDialog("backupPassword", { mode: "import", pendingEnvelope: raw });
        return;
      }
      const clean = V.normalizeImported(raw);
      confirmImportState(clean);
    } catch (error) {
      showToast("El archivo no tiene un formato válido.");
    }
  }

  function resetDemo() {
    Alert.alert("Restaurar demo", "Se reemplazarán los datos actuales por los de ejemplo.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Restaurar", style: "destructive", onPress: () => commit(Seed.seedState(), "Demo restaurada.") },
    ]);
  }

  function wipeData() {
    Alert.alert("Borrar registros", "Se borrarán atletas, pagos, WODs y marcas RM. Los planes y el catálogo de pruebas se mantienen.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Borrar",
        style: "destructive",
        onPress: () => commit((current) => Seed.emptyState(current?.plans, current?.rmMetrics), "Registros borrados."),
      },
    ]);
  }

  function toggleEncryption() {
    if (encryptionEnabled) {
      Alert.alert("Desactivar cifrado", "Los datos quedarán legibles en SQLite.", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Desactivar",
          style: "destructive",
          onPress: async () => {
            const run = persistQueueRef.current.then(async () => {
              const plain = { version: 1, ...stateRef.current };
              await DB.saveRawState(plain);
              rawRef.current = plain;
              await Vault.disableEncryption();
              setEncryptionEnabled(false);
            });
            persistQueueRef.current = run.catch(() => {});
            try {
              await run;
              showToast("Cifrado desactivado.");
            } catch (error) {
              showToast("No se pudo desactivar el cifrado. Tus datos siguen protegidos.");
            }
          },
        },
      ]);
      return;
    }
    Alert.alert("Activar cifrado", "Se guardará una clave AES en el almacén seguro del teléfono.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Activar",
        onPress: async () => {
          const run = persistQueueRef.current.then(async () => {
            const previousKey = await Vault.getDataKey().catch(() => null);
            const newKey = await Vault.createEncryptionKey();
            const encryptedPayload = await Vault.encryptStateWithKey(stateRef.current, newKey);
            await Vault.saveDataKey(newKey);
            try {
              await DB.saveRawState(encryptedPayload);
              rawRef.current = encryptedPayload;
              setEncryptionEnabled(true);
            } catch (dbError) {
              if (previousKey) {
                await Vault.saveDataKey(previousKey).catch(() => {});
              } else {
                await Vault.disableEncryption();
              }
              throw dbError;
            }
          });
          persistQueueRef.current = run.catch(() => {});
          try {
            await run;
            showToast("Cifrado AES-GCM activado.");
          } catch (error) {
            showToast("No se pudo activar el cifrado en este teléfono.");
          }
        },
      },
    ]);
  }

  function togglePin() {
    openDialog("pin", { mode: pinEnabled ? "disable" : "create" });
  }

  async function submitPin(pin, confirm) {
    const mode = dialogs.pin.mode;
    if (mode === "create") {
      if (!/^\d{6,12}$/.test(pin)) return { error: "El PIN debe tener entre 6 y 12 dígitos." };
      if (pin !== confirm) return { error: "Los PIN no coinciden." };
      try {
        await Vault.setupPin(pin);
      } catch (error) {
        return { error: error.message || "No se pudo guardar el PIN." };
      }
      setPinEnabled(true);
      setPinLength(pin.length);
      showToast("PIN local creado.");
    } else {
      let verification;
      try {
        verification = await Vault.verifyPinDetailed(pin);
      } catch (error) {
        verification = { ok: false, lockedSeconds: 0, attemptsLeft: 0 };
      }
      if (!verification.ok) {
        if (verification.lockedSeconds > 0) {
          return { error: `Demasiados intentos. Espera ${verification.lockedSeconds} s.` };
        }
        return { error: "PIN incorrecto." };
      }
      await Vault.removePin();
      setPinEnabled(false);
      setPinLength(null);
      showToast("PIN desactivado.");
    }
    closeDialog("pin");
    return { ok: true };
  }

  function lockNow() {
    if (!pinEnabled) return showToast("Primero crea un PIN local.");
    closeAllDialogs();
    stateRef.current = null;
    setState(null);
    setLocked(true);
  }

  function renderScreen() {
    if (!state) return null;
    const props = {
      state,
      todayKey,
      onOpenAthlete: () => openDialog("athlete", { initial: null }),
      onOpenPayment: () => openPayment(""),
      onPayment: openPayment,
      onEdit: (row) => openDialog("athlete", { initial: row }),
      onDelete: deleteAthlete,
      onGoAthletes: () => setTab("athletes"),
      onGoPayments: () => setTab("payments"),
      onGoWods: () => setTab("wods"),
    };
    if (tab === "home") return <HomeScreen {...props} />;
    if (tab === "athletes") return <AthletesScreen {...props} />;
    if (tab === "payments") {
      return (
        <PaymentsScreen
          state={state}
          todayKey={todayKey}
          onOpenPayment={() => openPayment("")}
          onEditPayment={(payment) => openDialog("payment", { initial: payment, athleteId: payment.athleteId })}
          onAddPlan={() => openDialog("plan", { initial: null })}
          onEditPlan={(plan) => openDialog("plan", { initial: plan })}
          onDeletePlan={deletePlan}
          onDeletePayment={deletePayment}
        />
      );
    }
    if (tab === "wods") {
      return (
        <WodsScreen
          state={state}
          onAddWod={() => openDialog("wod", { initial: null })}
          onEdit={(wod) => openDialog("wod", { initial: wod })}
          onDelete={deleteWod}
        />
      );
    }
    if (tab === "rm") {
      return (
        <RmScreen
          state={state}
          onAddMetric={() => openDialog("metric", { initial: null })}
          onEditMetric={(metric) => openDialog("metric", { initial: metric })}
          onToggleMetric={toggleMetric}
          onOpenRecord={(athlete, metric, record) =>
            openDialog("record", { athlete, metric, initial: record })
          }
          onDeleteRecord={deleteRecord}
        />
      );
    }
    return (
      <BackupScreen
        state={state}
        theme={theme}
        encryptionEnabled={encryptionEnabled}
        pinEnabled={pinEnabled}
        onToggleTheme={toggleTheme}
        onExport={exportBackup}
        onExportEncrypted={openEncryptedExport}
        onImport={importBackup}
        onResetDemo={resetDemo}
        onWipe={wipeData}
        onToggleEncryption={toggleEncryption}
        onTogglePin={togglePin}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <StylesContext.Provider value={styles}>
        <ExpoStatusBar style={theme === "light" ? "dark" : "light"} />
        <SafeAreaView style={styles.app} edges={["top", "bottom", "left", "right"]}>
          {booting ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color={themedColors.accent} />
              <Text style={styles.muted}>Abriendo tu Box local...</Text>
            </View>
          ) : bootError ? (
            <View style={styles.loading}>
              <Text style={styles.lockTitle}>Error de almacenamiento local</Text>
              <Text style={[styles.muted, { textAlign: "center" }]}>{bootError}</Text>
              <Button label="Reintentar" onPress={boot} />
            </View>
          ) : locked ? (
            <LockScreen
              styles={styles}
              pinEnabled={pinEnabled}
              pinLength={pinLength}
              onUnlock={unlock}
              onForgot={resetAccess}
            />
          ) : (
            <>
              <View style={styles.header}>
                <View>
                  <Text style={styles.headerTitle}>VICTORY <Text style={styles.accent}>BOX</Text></Text>
                  <Text style={styles.localPill}>Local · sin login · sin servidor</Text>
                </View>
                <View style={styles.row}>
                  {pinEnabled ? <Button label="🔒" variant="ghost" small onPress={lockNow} style={{ width: 42, paddingHorizontal: 0 }} /> : null}
                  <Pressable style={styles.themeButton} onPress={toggleTheme} accessibilityRole="button" accessibilityLabel="Cambiar tema">
                    <Text style={{ color: themedColors.text, fontSize: 17 }}>{theme === "light" ? "☀" : "☾"}</Text>
                  </Pressable>
                </View>
              </View>
              <View style={{ flex: 1 }}>{renderScreen()}</View>
              <View style={styles.nav}>
                {TABS.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => setTab(item.id)}
                    style={({ pressed }) => [
                      styles.navItem,
                      tab === item.id && styles.navItemActive,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={styles.navIcon}>{item.icon}</Text>
                    <Text style={styles.navLabel}>{item.label}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {toast ? (
            <View style={styles.toast} pointerEvents="none">
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}

          {!booting && !bootError && !locked && showWelcome ? (
            <WelcomeOverlay onDone={finishWelcome} />
          ) : null}

          <AthleteDialog
            visible={dialogs.athlete.visible}
            initial={dialogs.athlete.initial}
            onSave={saveAthlete}
            onClose={() => closeDialog("athlete")}
          />
          <PaymentDialog
            visible={dialogs.payment.visible}
            state={state}
            initial={dialogs.payment.initial}
            initialAthleteId={dialogs.payment.athleteId}
            onSave={savePayment}
            onClose={() => closeDialog("payment")}
          />
          <WodDialog
            visible={dialogs.wod.visible}
            initial={dialogs.wod.initial}
            onSave={saveWod}
            onClose={() => closeDialog("wod")}
          />
          <PlanDialog
            visible={dialogs.plan.visible}
            initial={dialogs.plan.initial}
            onSave={savePlan}
            onClose={() => closeDialog("plan")}
          />
          <MetricDialog
            visible={dialogs.metric.visible}
            initial={dialogs.metric.initial}
            onSave={saveMetric}
            onClose={() => closeDialog("metric")}
          />
          <RecordDialog
            visible={dialogs.record.visible}
            athleteName={dialogs.record.athlete?.nombre || ""}
            metric={dialogs.record.metric}
            initial={dialogs.record.initial}
            onSave={saveRecord}
            onClose={() => closeDialog("record")}
          />
          <PinDialog
            visible={dialogs.pin.visible}
            mode={dialogs.pin.mode}
            pinLength={pinLength}
            onSubmit={submitPin}
            onClose={() => closeDialog("pin")}
          />
          <BackupPasswordDialog
            visible={dialogs.backupPassword.visible}
            mode={dialogs.backupPassword.mode}
            onSubmit={handleBackupPassword}
            onClose={() => closeDialog("backupPassword")}
          />
        </SafeAreaView>
      </StylesContext.Provider>
    </SafeAreaProvider>
  );
}
