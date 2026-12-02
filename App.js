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
import { AthleteDialog, PaymentDialog, PinDialog, PlanDialog, WodDialog } from "./src/components/Dialogs.js";
import { Button, StylesContext, makeStyles } from "./src/components/ui.js";
import { PinDots, PinPad } from "./src/components/PinPad.js";
import {
  AthletesScreen,
  BackupScreen,
  HomeScreen,
  PaymentsScreen,
  WodsScreen,
} from "./src/screens/Screens.js";
import { palette } from "./src/theme.js";

const C = require("./src/core.js");
const V = require("./src/validation.js");
const DB = require("./src/db.js");
const Vault = require("./src/crypto.js");
const Seed = require("./src/seed.js");

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const TABS = [
  { id: "home", label: "Inicio", icon: "◉" },
  { id: "athletes", label: "Atletas", icon: "👥" },
  { id: "payments", label: "Pagos", icon: "💵" },
  { id: "wods", label: "WODs", icon: "🏋️" },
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
      loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: colors.bg },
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
  const knownLength = pinLength || 0;

  async function submit(candidate = pin) {
    if (!/^\d{4,12}$/.test(candidate)) {
      Alert.alert("PIN inválido", "Debe tener entre 4 y 12 dígitos.");
      return;
    }
    setBusy(true);
    try {
      await onUnlock(candidate);
      setPin("");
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
        {pinEnabled ? (
          <>
            <PinDots length={knownLength || Math.max(pin.length, 4)} filled={pin.length} />
            <PinPad
              value={pin}
              onChange={setPin}
              maxLength={knownLength || 12}
              onComplete={knownLength ? (next) => submit(next) : undefined}
            />
            <Button
              label={busy ? "Abriendo..." : "Desbloquear"}
              onPress={() => submit()}
              disabled={busy || pin.length < 4}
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
  const [state, setState] = useState(null);
  const stateRef = useRef(null);
  const rawRef = useRef(null);
  const [locked, setLocked] = useState(false);
  const [encryptionEnabled, setEncryptionEnabled] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinLength, setPinLength] = useState(null);
  const [tab, setTab] = useState("home");
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const [dialogs, setDialogs] = useState({
    athlete: { visible: false, initial: null },
    payment: { visible: false, athleteId: "" },
    wod: { visible: false, initial: null },
    plan: { visible: false, initial: null },
    pin: { visible: false, mode: "create" },
  });

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const persist = useCallback(async (next) => {
    const payload = await Vault.encryptState(next);
    await DB.saveRawState(payload);
    rawRef.current = payload;
  }, []);

  const commit = useCallback(async (updater, message) => {
    const next = typeof updater === "function" ? updater(stateRef.current) : updater;
    stateRef.current = next;
    setState(next);
    try {
      await persist(next);
      if (message) showToast(message);
    } catch (error) {
      showToast("No se pudo guardar en este teléfono.");
    }
  }, [persist, showToast]);

  const loadDemo = useCallback(async () => {
    const next = Seed.seedState();
    stateRef.current = next;
    setState(next);
    await persist(next);
  }, [persist]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await DB.initDb();
        const savedTheme = await DB.getSetting("theme");
        const [encrypted, pin, pinSize] = await Promise.all([
          Vault.isEncryptionEnabled(),
          Vault.hasPin(),
          Vault.getPinLength(),
        ]);
        if (alive) {
          setEncryptionEnabled(encrypted);
          setPinEnabled(pin);
          setPinLength(pinSize);
          if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);
        }

        const raw = await DB.loadRawState();
        rawRef.current = raw;
        let loaded = null;
        if (!raw) {
          loaded = Seed.seedState();
          await persist(loaded);
        } else if (raw.encrypted) {
          if (!encrypted) {
            setLocked(true);
          } else if (pin) {
            stateRef.current = null;
            setState(null);
            setLocked(true);
          } else {
            try {
              loaded = V.normalizeState(await Vault.decryptState(raw));
            } catch (error) {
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
        if (alive && loaded) {
          stateRef.current = loaded;
          setState(loaded);
        }
      } catch (error) {
        if (alive) {
          await loadDemo().catch(() => {});
          showToast("No se pudo leer el almacenamiento local.");
        }
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => { alive = false; };
  }, [loadDemo, persist, showToast]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if ((nextState === "background" || nextState === "inactive") && pinEnabled && !locked) {
        stateRef.current = null;
        setState(null);
        setLocked(true);
      }
    });
    return () => subscription.remove();
  }, [pinEnabled, locked]);

  async function unlock(pin) {
    let valid = false;
    try {
      valid = await Vault.verifyPin(pin);
    } catch (error) {
      valid = false;
    }
    if (!valid) {
      showToast("PIN incorrecto.");
      return false;
    }
    try {
      const plain = await Vault.decryptState(rawRef.current);
      const clean = V.normalizeState(plain);
      stateRef.current = clean;
      setState(clean);
      setLocked(false);
      showToast("App desbloqueada.");
      return true;
    } catch (error) {
      showToast("No se pudo abrir la información. Usa «¿Olvidaste tu PIN?» para restablecer.");
      return false;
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
            await Vault.removePin();
            await Vault.disableEncryption();
            const next = keep || Seed.seedState();
            stateRef.current = next;
            setState(next);
            setPinEnabled(false);
            setPinLength(null);
            setEncryptionEnabled(false);
            setLocked(false);
            try {
              await persist(next);
            } catch (error) {
              // Sin acceso a almacenamiento igualmente se puede usar la app en memoria.
            }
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
    setDialogs((current) => ({ ...current, [name]: { visible: true, ...payload } }));
  }

  function closeDialog(name) {
    setDialogs((current) => ({ ...current, [name]: { ...current[name], visible: false } }));
  }

  const openPayment = useCallback((athleteId = "") => openDialog("payment", { athleteId }), []);

  async function saveAthlete(payload) {
    const clean = {
      nombre: String(payload.nombre || "").trim(),
      email: String(payload.email || "").trim(),
      telefono: String(payload.telefono || "").trim(),
      notas: String(payload.notas || "").trim(),
    };
    if (!clean.nombre) return showToast("Escribe el nombre del atleta.");
    const initial = dialogs.athlete.initial;
    await commit((current) => {
      const athletes = initial
        ? current.athletes.map((item) => (item.id === initial.id ? { ...item, ...clean } : item))
        : [...current.athletes, { id: Seed.uid("ath"), ...clean }];
      return { ...current, athletes };
    }, initial ? "Atleta actualizado." : "Atleta registrado.");
    closeDialog("athlete");
  }

  async function savePayment(payload) {
    const { athleteId, planId, fechaInicio, metodoPago, referencia } = payload;
    const plan = stateRef.current.plans.find((item) => String(item.id) === String(planId));
    if (!athleteId || !plan || !/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio)) {
      return showToast("Completa atleta, plan y fecha válida.");
    }
    const payments = stateRef.current.payments;
    const latest = C.latestPaymentFor(payments, athleteId);
    const start = latest && latest.fechaFin >= fechaInicio ? C.addDays(latest.fechaFin, 1) : fechaInicio;
    const end = C.endDate(start, plan.duracionDias);
    await commit((current) => ({
      ...current,
      payments: [...current.payments, {
        id: Seed.uid("pay"),
        athleteId,
        planId: plan.id,
        monto: Number(plan.precio),
        metodoPago: String(metodoPago || "Otro"),
        referencia: String(referencia || "").trim(),
        fechaPago: C.todayISO(),
        fechaInicio: start,
        fechaFin: end,
      }],
    }), `Pago registrado. Cubre hasta ${end}.`);
    closeDialog("payment");
  }

  async function savePlan(payload) {
    const clean = {
      nombre: String(payload.nombre || "").trim(),
      precio: Number(payload.precio),
      duracionDias: Number(payload.duracionDias),
    };
    if (!clean.nombre || !Number.isFinite(clean.precio) || clean.precio <= 0 || !Number.isInteger(clean.duracionDias) || clean.duracionDias < 1) {
      return showToast("Completa nombre, precio y duración.");
    }
    const initial = dialogs.plan.initial;
    await commit((current) => {
      const plans = initial
        ? current.plans.map((item) => (item.id === initial.id ? { ...item, ...clean } : item))
        : [...current.plans, { id: Seed.uid("plan"), ...clean }];
      return { ...current, plans };
    }, initial ? "Plan actualizado." : "Plan creado.");
    closeDialog("plan");
  }

  async function saveWod(payload) {
    const clean = {
      titulo: String(payload.titulo || "").trim(),
      tipo: String(payload.tipo || "").trim(),
      fecha: String(payload.fecha || "").trim(),
      descripcion: String(payload.descripcion || "").trim(),
      pinned: Boolean(payload.pinned),
    };
    if (!clean.titulo || !clean.tipo || !/^\d{4}-\d{2}-\d{2}$/.test(clean.fecha) || !clean.descripcion) {
      return showToast("Completa todos los datos del WOD.");
    }
    const initial = dialogs.wod.initial;
    await commit((current) => {
      const wods = initial
        ? current.wods.map((item) => (item.id === initial.id ? { ...item, ...clean } : item))
        : [...current.wods, { id: Seed.uid("wod"), ...clean }];
      return { ...current, wods };
    }, initial ? "WOD actualizado." : "WOD publicado.");
    closeDialog("wod");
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

  async function exportBackup() {
    try {
      const payload = {
        app: "victory-box-expo",
        version: 1,
        exportedAt: new Date().toISOString(),
        data: stateRef.current,
      };
      const file = new File(Paths.cache, `victory-box-${C.todayISO()}.json`);
      file.create({ overwrite: true });
      file.write(JSON.stringify(payload, null, 2));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: "Respaldo Victory Box" });
      } else {
        showToast("Respaldo creado en el teléfono.");
      }
    } catch (error) {
      showToast("No se pudo exportar el respaldo.");
    }
  }

  async function importBackup() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > MAX_IMPORT_BYTES) {
        showToast("El archivo es demasiado grande.");
        return;
      }
      const raw = JSON.parse(await new File(asset.uri).text());
      const clean = V.normalizeImported(raw);
      Alert.alert("Importar respaldo", "Se reemplazarán los datos actuales.", [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Importar",
          style: "destructive",
          onPress: async () => commit(clean, "Respaldo importado."),
        },
      ]);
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
    Alert.alert("Borrar registros", "Se borrarán atletas, pagos y WODs. Los planes se mantienen.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Borrar", style: "destructive", onPress: () => commit(Seed.emptyState(), "Registros borrados.") },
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
            await Vault.disableEncryption();
            setEncryptionEnabled(false);
            await persist(stateRef.current);
            showToast("Cifrado desactivado.");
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
          await Vault.enableEncryption();
          setEncryptionEnabled(true);
          await persist(stateRef.current);
          showToast("Cifrado AES-GCM activado.");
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
      if (!/^\d{4,12}$/.test(pin)) return showToast("El PIN debe tener entre 4 y 12 dígitos.");
      if (pin !== confirm) return showToast("Los PIN no coinciden.");
      try {
        await Vault.setupPin(pin);
      } catch (error) {
        return showToast(error.message || "No se pudo guardar el PIN.");
      }
      setPinEnabled(true);
      setPinLength(pin.length);
      showToast("PIN local creado.");
    } else {
      let valid = false;
      try {
        valid = await Vault.verifyPin(pin);
      } catch (error) {
        valid = false;
      }
      if (!valid) return showToast("PIN incorrecto.");
      await Vault.removePin();
      setPinEnabled(false);
      setPinLength(null);
      showToast("PIN desactivado.");
    }
    closeDialog("pin");
  }

  function lockNow() {
    if (!pinEnabled) return showToast("Primero crea un PIN local.");
    stateRef.current = null;
    setState(null);
    setLocked(true);
  }

  function renderScreen() {
    if (!state) return null;
    const props = {
      state,
      onOpenAthlete: () => openDialog("athlete", { initial: null }),
      onOpenPayment: () => openPayment(""),
      onPayment: openPayment,
      onEdit: (row) => openDialog("athlete", { initial: row }),
      onDelete: deleteAthlete,
      onGoAthletes: () => setTab("athletes"),
      onGoPayments: () => setTab("payments"),
    };
    if (tab === "home") return <HomeScreen {...props} />;
    if (tab === "athletes") return <AthletesScreen {...props} />;
    if (tab === "payments") {
      return (
        <PaymentsScreen
          state={state}
          onOpenPayment={() => openPayment("")}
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
    return (
      <BackupScreen
        state={state}
        theme={theme}
        encryptionEnabled={encryptionEnabled}
        pinEnabled={pinEnabled}
        onToggleTheme={toggleTheme}
        onExport={exportBackup}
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
        <SafeAreaView style={styles.app} edges={["top", "left", "right"]}>
          {booting ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color={themedColors.accent} />
              <Text style={styles.muted}>Abriendo tu Box local...</Text>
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

          <AthleteDialog
            visible={dialogs.athlete.visible}
            initial={dialogs.athlete.initial}
            onSave={saveAthlete}
            onClose={() => closeDialog("athlete")}
          />
          <PaymentDialog
            visible={dialogs.payment.visible}
            state={state}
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
          <PinDialog
            visible={dialogs.pin.visible}
            mode={dialogs.pin.mode}
            pinLength={pinLength}
            onSubmit={submitPin}
            onClose={() => closeDialog("pin")}
          />
        </SafeAreaView>
      </StylesContext.Provider>
    </SafeAreaProvider>
  );
}
