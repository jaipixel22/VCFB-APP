import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Button, DialogShell, Field, StylesContext } from "./ui.js";
import { PinDots, PinPad } from "./PinPad.js";

const C = require("../core.js");

function useStyles() {
  return React.useContext(StylesContext);
}

function formatMoney(value) {
  return new Intl.NumberFormat("es", { style: "currency", currency: "USD" }).format(Number(value || 0));
}

function Chips({ options, value, onChange, labelFor }) {
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 52 }}>
      {options.map((option) => {
        const id = String(option.id ?? option.value);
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

  useEffect(() => {
    if (!visible) return;
    setNombre(initial?.nombre || "");
    setEmail(initial?.email || "");
    setTelefono(initial?.telefono || "");
    setNotas(initial?.notas || "");
  }, [visible, initial]);

  return (
    <DialogShell visible={visible} title={initial ? "Editar atleta" : "Nuevo atleta"} onClose={onClose}>
      <Field label="Nombre completo">
        <TextInput style={styles.input} value={nombre} onChangeText={setNombre} maxLength={120} placeholder="Ej: Ana Torres" placeholderTextColor={styles.muted.color} />
      </Field>
      <Field label="Correo">
        <TextInput style={styles.input} value={email} onChangeText={setEmail} maxLength={255} keyboardType="email-address" autoCapitalize="none" placeholder="opcional@correo.com" placeholderTextColor={styles.muted.color} />
      </Field>
      <Field label="Teléfono">
        <TextInput style={styles.input} value={telefono} onChangeText={setTelefono} maxLength={30} keyboardType="phone-pad" placeholder="0414-0000000" placeholderTextColor={styles.muted.color} />
      </Field>
      <Field label="Notas">
        <TextInput style={[styles.input, styles.inputMultiline]} value={notas} onChangeText={setNotas} maxLength={255} multiline placeholder="Lesiones, horario, observaciones..." placeholderTextColor={styles.muted.color} />
      </Field>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar atleta" onPress={() => onSave({ nombre, email, telefono, notas })} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function PaymentDialog({ visible, state, initialAthleteId, onSave, onClose }) {
  const styles = useStyles();
  const [athleteId, setAthleteId] = useState("");
  const [planId, setPlanId] = useState("");
  const [fechaInicio, setFechaInicio] = useState(C.todayISO());
  const [metodoPago, setMetodoPago] = useState("Pago Móvil");
  const [referencia, setReferencia] = useState("");
  const methods = ["Pago Móvil", "Zelle", "Efectivo", "Transferencia"];

  useEffect(() => {
    if (!visible) return;
    setAthleteId(initialAthleteId || "");
    setPlanId(state?.plans?.[0] ? String(state.plans[0].id) : "");
    setFechaInicio(C.todayISO());
    setMetodoPago("Pago Móvil");
    setReferencia("");
  }, [visible, initialAthleteId, state?.plans]);

  const plan = (state?.plans || []).find((item) => String(item.id) === String(planId));
  const end = plan && /^\d{4}-\d{2}-\d{2}$/.test(fechaInicio)
    ? C.endDate(fechaInicio, plan.duracionDias)
    : null;

  return (
    <DialogShell visible={visible} title="Registrar pago" onClose={onClose}>
      <Field label="Atleta">
        <Chips options={state?.athletes || []} value={athleteId} onChange={setAthleteId} labelFor={(item) => item.nombre} />
      </Field>
      <Field label={`Plan${plan ? ` · ${formatMoney(plan.precio)}` : ""}`}>
        <Chips options={state?.plans || []} value={planId} onChange={setPlanId} labelFor={(item) => `${item.nombre} · ${item.duracionDias}d`} />
      </Field>
      <Field label="Inicio de la membresía">
        <TextInput style={styles.input} value={fechaInicio} onChangeText={setFechaInicio} maxLength={10} placeholder="AAAA-MM-DD" placeholderTextColor={styles.muted.color} autoCapitalize="none" />
      </Field>
      <Field label="Método">
        <Chips options={methods.map((item) => ({ id: item }))} value={metodoPago} onChange={setMetodoPago} labelFor={(item) => item.id} />
      </Field>
      <Field label="Referencia">
        <TextInput style={styles.input} value={referencia} onChangeText={setReferencia} maxLength={100} placeholder="Opcional" placeholderTextColor={styles.muted.color} />
      </Field>
      <View style={styles.cardSoft}>
        <Text style={styles.muted}>
          {end ? `Cubre del ${fechaInicio} al ${end}` : "Selecciona plan y una fecha válida."}
        </Text>
      </View>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button
          label="Guardar pago"
          variant="success"
          onPress={() => onSave({ athleteId, planId, fechaInicio, metodoPago, referencia })}
          style={{ flex: 1 }}
        />
      </View>
    </DialogShell>
  );
}

export function WodDialog({ visible, initial, onSave, onClose }) {
  const styles = useStyles();
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState("");
  const [fecha, setFecha] = useState(C.todayISO());
  const [descripcion, setDescripcion] = useState("");
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitulo(initial?.titulo || "");
    setTipo(initial?.tipo || "");
    setFecha(initial?.fecha || C.todayISO());
    setDescripcion(initial?.descripcion || "");
    setPinned(Boolean(initial?.pinned));
  }, [visible, initial]);

  return (
    <DialogShell visible={visible} title={initial ? "Editar WOD" : "Nuevo WOD"} onClose={onClose}>
      <Field label="Título">
        <TextInput style={styles.input} value={titulo} onChangeText={setTitulo} maxLength={100} placeholder="Ej: Fuerza + Metcon" placeholderTextColor={styles.muted.color} />
      </Field>
      <View style={styles.row}>
        <Field label="Tipo" style={{ flex: 1 }}>
          <TextInput style={styles.input} value={tipo} onChangeText={setTipo} maxLength={50} placeholder="Fuerza" placeholderTextColor={styles.muted.color} />
        </Field>
        <Field label="Fecha" style={{ flex: 1 }}>
          <TextInput style={styles.input} value={fecha} onChangeText={setFecha} maxLength={10} placeholder="AAAA-MM-DD" placeholderTextColor={styles.muted.color} autoCapitalize="none" />
        </Field>
      </View>
      <Field label="Descripción">
        <TextInput style={[styles.input, styles.inputMultiline]} value={descripcion} onChangeText={setDescripcion} maxLength={1000} multiline placeholder="Detalla el entrenamiento" placeholderTextColor={styles.muted.color} />
      </Field>
      <View style={styles.rowBetween}>
        <Text style={styles.text}>Anclar arriba</Text>
        <Switch value={pinned} onValueChange={setPinned} />
      </View>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar WOD" onPress={() => onSave({ titulo, tipo, fecha, descripcion, pinned })} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function PlanDialog({ visible, initial, onSave, onClose }) {
  const styles = useStyles();
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [duracionDias, setDuracionDias] = useState("");

  useEffect(() => {
    if (!visible) return;
    setNombre(initial?.nombre || "");
    setPrecio(initial ? String(initial.precio) : "");
    setDuracionDias(initial ? String(initial.duracionDias) : "");
  }, [visible, initial]);

  return (
    <DialogShell visible={visible} title={initial ? "Editar plan" : "Nuevo plan"} onClose={onClose}>
      <Field label="Nombre">
        <TextInput style={styles.input} value={nombre} onChangeText={setNombre} maxLength={100} placeholder="Ej: Mensual" placeholderTextColor={styles.muted.color} />
      </Field>
      <View style={styles.row}>
        <Field label="Precio (USD)" style={{ flex: 1 }}>
          <TextInput style={styles.input} value={precio} onChangeText={setPrecio} keyboardType="decimal-pad" placeholder="45" placeholderTextColor={styles.muted.color} />
        </Field>
        <Field label="Duración (días)" style={{ flex: 1 }}>
          <TextInput style={styles.input} value={duracionDias} onChangeText={setDuracionDias} keyboardType="number-pad" placeholder="30" placeholderTextColor={styles.muted.color} />
        </Field>
      </View>
      <View style={styles.row}>
        <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <Button label="Guardar plan" onPress={() => onSave({ nombre, precio, duracionDias })} style={{ flex: 1 }} />
      </View>
    </DialogShell>
  );
}

export function PinDialog({ visible, mode, pinLength, onSubmit, onClose }) {
  const styles = useStyles();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [step, setStep] = useState("enter");

  useEffect(() => {
    if (!visible) return;
    setPin("");
    setConfirm("");
    setStep("enter");
  }, [visible, mode]);

  const creating = mode === "create";
  const confirming = creating && step === "confirm";
  const targetLength = confirming ? pin.length : creating ? 12 : pinLength || 12;
  const value = confirming ? confirm : pin;
  const setValue = confirming ? setConfirm : setPin;

  function complete(next) {
    onSubmit(pin, confirming ? next : confirm);
  }

  return (
    <DialogShell
      visible={visible}
      title={creating ? "Crear PIN local" : "Desactivar PIN"}
      onClose={onClose}
    >
      <Text style={styles.muted}>
        {creating
          ? confirming
            ? "Repite el PIN para confirmarlo."
            : "Elige un PIN de 4 a 12 dígitos. Se guarda una huella SHA-256, no el PIN."
          : "Escribe tu PIN actual para desactivar el bloqueo."}
      </Text>
      <PinDots
        length={confirming ? pin.length : Math.max(pin.length, 4)}
        filled={confirming ? confirm.length : pin.length}
      />
      <PinPad
        value={value}
        onChange={setValue}
        maxLength={targetLength}
        onComplete={
          confirming
            ? complete
            : !creating && pinLength
              ? (next) => onSubmit(next, "")
              : undefined
        }
      />
      {creating && !confirming ? (
        <Button
          label="Continuar"
          onPress={() => {
            setConfirm("");
            setStep("confirm");
          }}
          disabled={pin.length < 4}
        />
      ) : null}
      {!creating && !pinLength ? (
        <Button
          label="Desactivar PIN"
          variant="danger"
          onPress={() => onSubmit(pin, "")}
          disabled={pin.length < 4}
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
                  setStep("enter");
                }
              : onClose
          }
          style={{ flex: 1 }}
        />
        {confirming ? (
          <Button
            label="Crear PIN"
            onPress={() => onSubmit(pin, confirm)}
            disabled={confirm.length !== pin.length}
            style={{ flex: 1 }}
          />
        ) : null}
      </View>
    </DialogShell>
  );
}
