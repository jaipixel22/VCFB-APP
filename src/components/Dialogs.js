import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { Button, DialogShell, Empty, Field, StylesContext, useDialogScroll } from "./ui.js";
import { PinDots, PinPad } from "./PinPad.js";

const C = require("../core.js");
const { formatDate, formatMoney } = require("../format.js");

const WOD_TYPES = ["Fuerza", "Metcon", "Cardio", "Halterofilia", "Gimnasia", "Otros"];
const PAYMENT_METHODS = ["Pago Móvil", "Zelle", "Efectivo", "Transferencia", "Otro"];

function useStyles() {
  return React.useContext(StylesContext);
}

function DialogTextInput({ onFocus, onContentSizeChange, multiline, ...props }) {
  const inputRef = useRef(null);
  const dialogScroll = useDialogScroll();

  return (
    <TextInput
      ref={inputRef}
      multiline={multiline}
      onFocus={(event) => {
        dialogScroll?.scrollToTarget(inputRef);
        onFocus?.(event);
      }}
      onContentSizeChange={(event) => {
        if (multiline) dialogScroll?.scrollToTarget(inputRef);
        onContentSizeChange?.(event);
      }}
      {...props}
    />
  );
}

function Chips({ options, value, onChange, labelFor }) {
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 52 }} contentContainerStyle={{ gap: 6 }}>
      {options.map((option) => {
        const id = String(option.id ?? option.value ?? option);
        const active = String(value) === id;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            style={({ pressed }) => [
              styles.filterChip,
              active && styles.filterChipActive,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={[styles.filterText, active && styles.filterTextActive]}>
              {labelFor(option)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function AthleteDialog({ visible, initial, onSave, onClose }) {
  const styles = useStyles();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setNombre(initial?.nombre || "");
    setEmail(initial?.email || "");
    setTelefono(initial?.telefono || "");
    setNotas(initial?.notas || "");
    setError("");
  }, [visible, initial]);

  async function handleSave() {
    if (!String(nombre || "").trim()) {
      setError("Escribe el nombre del atleta.");
      return;
    }
    setError("");
    const result = await onSave({ nombre, email, telefono, notas });
    if (result && result.error) setError(result.error);
  }

  return (
    <DialogShell visible={visible} title={initial ? "Editar atleta" : "Nuevo atleta"} error={error} onClose={onClose}>
      <Field label="Nombre completo">
        <DialogTextInput
          style={styles.input}
          value={nombre}
          onChangeText={(text) => { setNombre(text); if (error) setError(""); }}
          maxLength={120}
          placeholder="Ej: Ana Torres"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Correo">
        <DialogTextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          maxLength={255}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="opcional@correo.com"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Teléfono">
        <DialogTextInput
          style={styles.input}
          value={telefono}
          onChangeText={setTelefono}
          maxLength={30}
          keyboardType="phone-pad"
          placeholder="0414-0000000"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Notas">
        <DialogTextInput
          style={[styles.input, styles.inputMultiline]}
          value={notas}
          onChangeText={setNotas}
          maxLength={255}
          multiline
          placeholder="Lesiones, horario, observaciones..."
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar atleta" onPress={handleSave} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function PaymentDialog({ visible, state, initial, initialAthleteId, onSave, onClose }) {
  const styles = useStyles();
  const [athleteId, setAthleteId] = useState("");
  const [athleteSearch, setAthleteSearch] = useState("");
  const [planId, setPlanId] = useState("");
  const [monto, setMonto] = useState("");
  const [fechaPago, setFechaPago] = useState(C.todayISO());
  const [fechaInicio, setFechaInicio] = useState(C.todayISO());
  const [extendFromLatest, setExtendFromLatest] = useState(true);
  const [metodoPago, setMetodoPago] = useState("Pago Móvil");
  const [referencia, setReferencia] = useState("");
  const [error, setError] = useState("");

  const editing = Boolean(initial);

  useEffect(() => {
    if (!visible) return;
    const defaultPlan = state?.plans?.[0];
    if (initial) {
      setAthleteId(String(initial.athleteId || ""));
      setPlanId(String(initial.planId || (defaultPlan ? defaultPlan.id : "")));
      setMonto(String(initial.monto ?? (defaultPlan ? defaultPlan.precio : "")));
      setFechaPago(initial.fechaPago || C.todayISO());
      setFechaInicio(initial.fechaInicio || C.todayISO());
      setExtendFromLatest(false);
      setMetodoPago(initial.metodoPago || "Pago Móvil");
      setReferencia(initial.referencia || "");
    } else {
      setAthleteId(initialAthleteId || "");
      setPlanId(defaultPlan ? String(defaultPlan.id) : "");
      setMonto(defaultPlan ? String(defaultPlan.precio) : "");
      const today = C.todayISO();
      setFechaPago(today);
      setFechaInicio(today);
      setExtendFromLatest(true);
      setMetodoPago("Pago Móvil");
      setReferencia("");
    }
    setAthleteSearch("");
    setError("");
  }, [visible, initial, initialAthleteId, state?.plans]);

  const athletes = useMemo(
    () => [...(state?.athletes || [])].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es")),
    [state?.athletes],
  );

  const filteredAthletes = useMemo(() => {
    const term = athleteSearch.trim().toLowerCase();
    if (!term) return athletes;
    return athletes.filter((item) =>
      [item.nombre, item.telefono, item.email].filter(Boolean).some((v) => String(v).toLowerCase().includes(term)),
    );
  }, [athletes, athleteSearch]);

  const selectedAthlete = athletes.find((item) => String(item.id) === String(athleteId));
  const plan = (state?.plans || []).find((item) => String(item.id) === String(planId));

  const resolvedWindow = useMemo(() => {
    if (!plan || !C.isValidISODate(fechaInicio)) return null;
    return C.resolvePaymentWindow(
      state?.payments || [],
      athleteId,
      fechaInicio,
      plan.duracionDias,
      { extendFromLatest: !editing && extendFromLatest, excludePaymentId: initial?.id },
    );
  }, [plan, fechaInicio, state?.payments, athleteId, editing, extendFromLatest, initial?.id]);

  const hasOverlappingPayment = Boolean(
    !editing &&
      athleteId &&
      C.isValidISODate(fechaInicio) &&
      (() => {
        const latest = C.latestPaymentFor(state?.payments || [], athleteId);
        return latest && C.isValidISODate(latest.fechaFin) && latest.fechaFin >= fechaInicio;
      })(),
  );

  function selectPlan(nextPlanId) {
    setPlanId(nextPlanId);
    const nextPlan = (state?.plans || []).find((item) => String(item.id) === String(nextPlanId));
    if (nextPlan && !editing) setMonto(String(nextPlan.precio));
    if (error) setError("");
  }

  async function handleSave() {
    if (!athleteId) return setError("Selecciona un atleta.");
    if (!plan) return setError("Selecciona o crea un plan primero.");
    if (!C.isValidISODate(fechaInicio)) return setError("Escribe una fecha de inicio válida (AAAA-MM-DD).");
    if (editing && !C.isValidISODate(fechaPago)) return setError("Escribe una fecha de pago válida (AAAA-MM-DD).");
    const parsedMonto = Number(monto);
    if (!Number.isFinite(parsedMonto) || parsedMonto < 0) {
      return setError("El monto debe ser un número mayor o igual a 0.");
    }
    setError("");
    const result = await onSave({
      id: initial?.id,
      athleteId,
      planId,
      monto: parsedMonto,
      fechaPago: editing ? fechaPago : C.todayISO(),
      fechaInicio,
      extendFromLatest: !editing && extendFromLatest,
      metodoPago,
      referencia,
    });
    if (result && result.error) setError(result.error);
  }

  return (
    <DialogShell visible={visible} title={editing ? "Editar pago" : "Registrar pago"} error={error} onClose={onClose}>
      <Field label={`Atleta${selectedAthlete ? ` · ${selectedAthlete.nombre}` : ""}`}>
        {athletes.length === 0 ? (
          <Empty text="Primero registra al menos un atleta." />
        ) : (
          <>
            {athletes.length > 5 ? (
              <DialogTextInput
                style={styles.input}
                value={athleteSearch}
                onChangeText={setAthleteSearch}
                placeholder="Buscar atleta por nombre o teléfono..."
                placeholderTextColor={styles.muted.color}
                autoCapitalize="none"
              />
            ) : null}
            <ScrollView nestedScrollEnabled style={styles.pickerList} keyboardShouldPersistTaps="handled">
              {filteredAthletes.length === 0 ? (
                <View style={{ padding: 12 }}>
                  <Text style={styles.muted}>Sin coincidencias.</Text>
                </View>
              ) : (
                filteredAthletes.map((item) => {
                  const active = String(item.id) === String(athleteId);
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => { setAthleteId(String(item.id)); if (error) setError(""); }}
                      style={[styles.pickerItem, active && styles.pickerItemActive]}
                    >
                      <Text style={[styles.text, styles.bold, active && { color: styles.buttonText.color }]} numberOfLines={1}>
                        {item.nombre}
                      </Text>
                      {item.telefono ? (
                        <Text style={[styles.small, active ? { color: styles.buttonText.color } : styles.muted]}>
                          {item.telefono}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </>
        )}
      </Field>

      <Field label={`Plan${plan ? ` · ${formatMoney(plan.precio)}` : ""}`}>
        {(state?.plans || []).length === 0 ? (
          <Empty text="No hay planes disponibles." />
        ) : (
          <Chips options={state?.plans || []} value={planId} onChange={selectPlan} labelFor={(item) => `${item.nombre} · ${item.duracionDias}d`} />
        )}
      </Field>

      <View style={styles.row}>
        <Field label="Monto cobrado (USD)" style={{ flex: 1 }}>
          <DialogTextInput
            style={styles.input}
            value={monto}
            onChangeText={(text) => { setMonto(text); if (error) setError(""); }}
            keyboardType="decimal-pad"
            maxLength={12}
            placeholder="45"
            placeholderTextColor={styles.muted.color}
          />
        </Field>
        <Field label="Inicio de membresía" style={{ flex: 1 }}>
          <DialogTextInput
            style={styles.input}
            value={fechaInicio}
            onChangeText={(text) => { setFechaInicio(text); if (error) setError(""); }}
            maxLength={10}
            placeholder="AAAA-MM-DD"
            placeholderTextColor={styles.muted.color}
            autoCapitalize="none"
          />
        </Field>
      </View>

      {editing ? (
        <Field label="Fecha en que se recibió el pago">
          <DialogTextInput
            style={styles.input}
            value={fechaPago}
            onChangeText={(text) => { setFechaPago(text); if (error) setError(""); }}
            maxLength={10}
            placeholder="AAAA-MM-DD"
            placeholderTextColor={styles.muted.color}
            autoCapitalize="none"
          />
        </Field>
      ) : null}

      {hasOverlappingPayment ? (
        <View style={[styles.rowBetween, { marginBottom: 10 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.text}>Continuar tras último vencimiento</Text>
            <Text style={[styles.muted, styles.small]}>
              Si está activo, empieza al día siguiente de su cobertura actual.
            </Text>
          </View>
          <Switch value={extendFromLatest} onValueChange={setExtendFromLatest} />
        </View>
      ) : null}

      <Field label="Método">
        <Chips options={PAYMENT_METHODS.map((item) => ({ id: item }))} value={metodoPago} onChange={setMetodoPago} labelFor={(item) => item.id} />
      </Field>

      <Field label="Referencia">
        <DialogTextInput
          style={styles.input}
          value={referencia}
          onChangeText={setReferencia}
          maxLength={100}
          placeholder="Opcional"
          placeholderTextColor={styles.muted.color}
        />
      </Field>

      <View style={styles.cardSoft}>
        <Text style={styles.muted}>
          {resolvedWindow && resolvedWindow.end
            ? `Cubre del ${formatDate(resolvedWindow.start)} al ${formatDate(resolvedWindow.end)}${resolvedWindow.extended ? " (extendido automáticamente)" : ""}`
            : "Selecciona plan y una fecha válida (AAAA-MM-DD)."}
        </Text>
      </View>

      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button
          label={editing ? "Guardar cambios" : "Guardar pago"}
          variant="success"
          onPress={handleSave}
          style={{ flex: 1 }}
        />
      </View>
    </DialogShell>
  );
}

export function WodDialog({ visible, initial, onSave, onClose }) {
  const styles = useStyles();
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState("Fuerza");
  const [fecha, setFecha] = useState(C.todayISO());
  const [descripcion, setDescripcion] = useState("");
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setTitulo(initial?.titulo || "");
    setTipo(initial?.tipo || "Fuerza");
    setFecha(initial?.fecha || C.todayISO());
    setDescripcion(initial?.descripcion || "");
    setPinned(Boolean(initial?.pinned));
    setError("");
  }, [visible, initial]);

  async function handleSave() {
    if (!String(titulo || "").trim()) return setError("Escribe el título del WOD.");
    if (!String(tipo || "").trim()) return setError("Indica el tipo de entrenamiento.");
    if (!C.isValidISODate(fecha)) return setError("Escribe una fecha válida (AAAA-MM-DD).");
    if (!String(descripcion || "").trim()) return setError("Escribe la descripción del WOD.");
    setError("");
    const result = await onSave({ titulo, tipo, fecha, descripcion, pinned });
    if (result && result.error) setError(result.error);
  }

  return (
    <DialogShell visible={visible} title={initial ? "Editar WOD" : "Nuevo WOD"} error={error} onClose={onClose}>
      <Field label="Título">
        <DialogTextInput
          style={styles.input}
          value={titulo}
          onChangeText={(text) => { setTitulo(text); if (error) setError(""); }}
          maxLength={100}
          placeholder="Ej: Fuerza + Metcon"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Categoría rápida">
        <Chips options={WOD_TYPES.map((item) => ({ id: item }))} value={tipo} onChange={setTipo} labelFor={(item) => item.id} />
      </Field>
      <View style={styles.row}>
        <Field label="Tipo" style={{ flex: 1 }}>
          <DialogTextInput
            style={styles.input}
            value={tipo}
            onChangeText={(text) => { setTipo(text); if (error) setError(""); }}
            maxLength={50}
            placeholder="Fuerza"
            placeholderTextColor={styles.muted.color}
          />
        </Field>
        <Field label="Fecha" style={{ flex: 1 }}>
          <DialogTextInput
            style={styles.input}
            value={fecha}
            onChangeText={(text) => { setFecha(text); if (error) setError(""); }}
            maxLength={10}
            placeholder="AAAA-MM-DD"
            placeholderTextColor={styles.muted.color}
            autoCapitalize="none"
          />
        </Field>
      </View>
      <Field label="Descripción">
        <DialogTextInput
          style={[styles.input, styles.inputMultiline]}
          value={descripcion}
          onChangeText={(text) => { setDescripcion(text); if (error) setError(""); }}
          maxLength={1000}
          multiline
          placeholder="Detalla el entrenamiento"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <View style={styles.rowBetween}>
        <Text style={styles.text}>Anclar arriba</Text>
        <Switch value={pinned} onValueChange={setPinned} />
      </View>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar WOD" onPress={handleSave} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function PlanDialog({ visible, initial, onSave, onClose }) {
  const styles = useStyles();
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [duracionDias, setDuracionDias] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setNombre(initial?.nombre || "");
    setPrecio(initial ? String(initial.precio) : "");
    setDuracionDias(initial ? String(initial.duracionDias) : "");
    setError("");
  }, [visible, initial]);

  async function handleSave() {
    const parsedPrice = Number(precio);
    const parsedDays = Number(duracionDias);
    if (!String(nombre || "").trim()) return setError("Escribe el nombre del plan.");
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) return setError("El precio debe ser mayor que 0.");
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
      return setError("La duración debe ser un entero entre 1 y 3650 días.");
    }
    setError("");
    const result = await onSave({ nombre, precio: parsedPrice, duracionDias: parsedDays });
    if (result && result.error) setError(result.error);
  }

  return (
    <DialogShell visible={visible} title={initial ? "Editar plan" : "Nuevo plan"} error={error} onClose={onClose}>
      <Field label="Nombre">
        <DialogTextInput
          style={styles.input}
          value={nombre}
          onChangeText={(text) => { setNombre(text); if (error) setError(""); }}
          maxLength={100}
          placeholder="Ej: Mensual"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <View style={styles.row}>
        <Field label="Precio (USD)" style={{ flex: 1 }}>
          <DialogTextInput
            style={styles.input}
            value={precio}
            onChangeText={(text) => { setPrecio(text); if (error) setError(""); }}
            keyboardType="decimal-pad"
            maxLength={12}
            placeholder="45"
            placeholderTextColor={styles.muted.color}
          />
        </Field>
        <Field label="Duración (días)" style={{ flex: 1 }}>
          <DialogTextInput
            style={styles.input}
            value={duracionDias}
            onChangeText={(text) => { setDuracionDias(text); if (error) setError(""); }}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="30"
            placeholderTextColor={styles.muted.color}
          />
        </Field>
      </View>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar plan" onPress={handleSave} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function PinDialog({ visible, mode, pinLength, onSubmit, onClose }) {
  const styles = useStyles();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [step, setStep] = useState("enter");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPin("");
    setConfirm("");
    setStep("enter");
    setError("");
    setBusy(false);
  }, [visible, mode]);

  const creating = mode === "create";
  const confirming = creating && step === "confirm";
  const targetLength = confirming ? pin.length : creating ? 12 : pinLength || 12;
  const value = confirming ? confirm : pin;
  const setValue = confirming
    ? (next) => { setConfirm(next); if (error) setError(""); }
    : (next) => { setPin(next); if (error) setError(""); };

  async function submitValues(pinValue, confirmValue) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await onSubmit(pinValue, confirmValue);
      if (result && result.error) {
        setError(result.error);
        if (creating && confirming) {
          setConfirm("");
        } else if (!creating) {
          setPin("");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogShell
      visible={visible}
      title={creating ? "Crear PIN local" : "Desactivar PIN"}
      error={error}
      onClose={onClose}
    >
      <Text style={styles.muted}>
        {creating
          ? confirming
            ? "Repite el PIN para confirmarlo."
            : "Elige un PIN de 6 a 12 dígitos. Se guarda con PBKDF2-SHA256 y sal."
          : "Escribe tu PIN actual para desactivar el bloqueo."}
      </Text>
      <PinDots
        length={confirming ? pin.length : Math.max(pin.length, 6)}
        filled={confirming ? confirm.length : pin.length}
      />
      <PinPad
        value={value}
        onChange={setValue}
        maxLength={targetLength}
        disabled={busy}
        onComplete={
          confirming
            ? (next) => submitValues(pin, next)
            : !creating && pinLength
              ? (next) => submitValues(next, "")
              : undefined
        }
      />
      {creating && !confirming ? (
        <Button
          label="Continuar"
          onPress={() => {
            setConfirm("");
            setError("");
            setStep("confirm");
          }}
          disabled={pin.length < 6 || busy}
        />
      ) : null}
      {!creating && !pinLength ? (
        <Button
          label={busy ? "Verificando..." : "Desactivar PIN"}
          variant="danger"
          onPress={() => submitValues(pin, "")}
          disabled={pin.length < 6 || busy}
        />
      ) : null}
      <View style={styles.row}>
        <Button
          label={confirming ? "Atrás" : "Cancelar"}
          variant="ghost"
          onPress={
            confirming
              ? () => {
                  setConfirm("");
                  setError("");
                  setStep("enter");
                }
              : onClose
          }
          style={{ flex: 1 }}
        />
        {confirming ? (
          <Button
            label={busy ? "Guardando..." : "Crear PIN"}
            onPress={() => submitValues(pin, confirm)}
            disabled={confirm.length !== pin.length || busy}
            style={{ flex: 1 }}
          />
        ) : null}
      </View>
    </DialogShell>
  );
}

export function BackupPasswordDialog({ visible, mode, onSubmit, onClose }) {
  const styles = useStyles();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const exporting = mode === "export";

  useEffect(() => {
    if (!visible) return;
    setPassword("");
    setConfirm("");
    setError("");
    setBusy(false);
  }, [visible, mode]);

  async function handleSubmit() {
    if (busy) return;
    if (password.length < 4) {
      setError("La contraseña debe tener al menos 4 caracteres.");
      return;
    }
    if (exporting && password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await onSubmit(password);
      if (result && result.error) setError(result.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogShell
      visible={visible}
      title={exporting ? "Exportar respaldo cifrado" : "Abrir respaldo cifrado"}
      error={error}
      onClose={onClose}
    >
      <Text style={styles.muted}>
        {exporting
          ? "El archivo saldrá cifrado con AES-GCM usando esta contraseña. Guárdala: sin ella no se podrá abrir."
          : "Este respaldo está cifrado. Ingresa la contraseña con la que fue creado."}
      </Text>
      <Field label="Contraseña">
        <DialogTextInput
          style={styles.input}
          value={password}
          onChangeText={(text) => { setPassword(text); if (error) setError(""); }}
          secureTextEntry
          autoCapitalize="none"
          maxLength={128}
          placeholder="Mínimo 4 caracteres"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      {exporting ? (
        <Field label="Confirmar contraseña">
          <DialogTextInput
            style={styles.input}
            value={confirm}
            onChangeText={(text) => { setConfirm(text); if (error) setError(""); }}
            secureTextEntry
            autoCapitalize="none"
            maxLength={128}
            placeholder="Repite la contraseña"
            placeholderTextColor={styles.muted.color}
          />
        </Field>
      ) : null}
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button
          label={busy ? "Procesando..." : exporting ? "Exportar cifrado" : "Desbloquear respaldo"}
          onPress={handleSubmit}
          disabled={busy}
          style={{ flex: 1 }}
        />
      </View>
    </DialogShell>
  );
}

export function MetricDialog({ visible, initial, onSave, onClose }) {
  const styles = useStyles();
  const Rm = require("../rm.js");
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("levantamiento");
  const [tipoValor, setTipoValor] = useState("numero");
  const [unidad, setUnidad] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setNombre(initial?.nombre || "");
    setCategoria(initial?.categoria || "levantamiento");
    setTipoValor(initial?.tipoValor || "numero");
    setUnidad(initial?.unidad || "");
    setError("");
  }, [visible, initial]);

  async function handleSave() {
    if (!String(nombre || "").trim()) {
      setError("Escribe el nombre de la prueba.");
      return;
    }
    setError("");
    const result = await onSave({ nombre, categoria, tipoValor, unidad });
    if (result && result.error) setError(result.error);
  }

  return (
    <DialogShell
      visible={visible}
      title={initial ? "Editar prueba" : "Nueva prueba"}
      error={error}
      onClose={onClose}
    >
      <Field label="Nombre de la prueba">
        <DialogTextInput
          style={styles.input}
          value={nombre}
          onChangeText={(text) => { setNombre(text); if (error) setError(""); }}
          maxLength={60}
          placeholder="Ej: Snatch o 5K"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Categoría">
        <Chips
          options={Rm.CATEGORIES}
          value={categoria}
          onChange={setCategoria}
          labelFor={(option) => option.label}
        />
      </Field>
      <Field label="Tipo de marca">
        <Chips
          options={Rm.VALUE_TYPES}
          value={tipoValor}
          onChange={setTipoValor}
          labelFor={(option) => option.label}
        />
        <Text style={[styles.muted, styles.small, { marginTop: 6 }]}>
          {Rm.VALUE_TYPES.find((item) => item.id === tipoValor)?.hint || ""}
        </Text>
      </Field>
      <Field label="Unidad (opcional)">
        <DialogTextInput
          style={styles.input}
          value={unidad}
          onChangeText={setUnidad}
          maxLength={16}
          placeholder="kg, reps, min…"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar prueba" onPress={handleSave} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function RecordDialog({ visible, athleteName, metric, initial, onSave, onClose }) {
  const styles = useStyles();
  const Rm = require("../rm.js");
  const [valor, setValor] = useState("");
  const [nota, setNota] = useState("");
  const [fecha, setFecha] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setValor(initial?.valor || "");
    setNota(initial?.nota || "");
    setFecha(initial?.fecha || C.todayISO());
    setError("");
  }, [visible, initial]);

  async function handleSave() {
    const check = Rm.validateMark(metric?.tipoValor, valor);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    if (!C.isValidISODate(fecha)) {
      setError("Escribe una fecha válida (AAAA-MM-DD).");
      return;
    }
    setError("");
    const result = await onSave({ valor: check.valor, nota, fecha });
    if (result && result.error) setError(result.error);
  }

  const hint = Rm.VALUE_TYPES.find((item) => item.id === metric?.tipoValor)?.hint || "";
  const keyboardType = metric?.tipoValor === "numero" ? "decimal-pad" : "default";

  return (
    <DialogShell
      visible={visible}
      title={metric?.nombre ? `${metric.nombre}${athleteName ? ` · ${athleteName}` : ""}` : "Marca"}
      error={error}
      onClose={onClose}
    >
      <Field label={`Marca${metric?.unidad ? ` (${metric.unidad})` : ""}`}>
        <DialogTextInput
          style={styles.input}
          value={valor}
          onChangeText={(text) => { setValor(text); if (error) setError(""); }}
          maxLength={80}
          keyboardType={keyboardType}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={hint}
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Nota (opcional)">
        <DialogTextInput
          style={styles.input}
          value={nota}
          onChangeText={setNota}
          maxLength={160}
          placeholder="Ej: PR del ciclo o 50 (Snatch)"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <Field label="Fecha (AAAA-MM-DD)">
        <DialogTextInput
          style={styles.input}
          value={fecha}
          onChangeText={(text) => { setFecha(text); if (error) setError(""); }}
          maxLength={10}
          autoCapitalize="none"
          placeholder="2026-12-03"
          placeholderTextColor={styles.muted.color}
        />
      </Field>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar marca" onPress={handleSave} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}
