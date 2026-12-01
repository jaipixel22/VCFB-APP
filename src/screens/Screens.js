import React, { useMemo, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { Badge, Button, Card, Empty, StylesContext } from "../components/ui.js";
import { PaymentCard, PersonCard, PlanCard, WodCard } from "../components/cards.js";

const C = require("../core.js");

function useStyles() {
  return React.useContext(StylesContext);
}

function StatCard({ value, label, tone }) {
  const styles = useStyles();
  const colors = { good: styles.badgeGreen, warn: styles.badgeWarm, bad: styles.badgeRed };
  return (
    <Card style={[styles.statCard, { padding: 13 }]}>
      <Text style={[styles.statValue, { color: colors[tone] || styles.text }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );
}

export function HomeScreen({ state, onOpenAthlete, onOpenPayment, onGoAthletes, onGoPayments, onPayment, onEdit, onDelete }) {
  const styles = useStyles();
  const summary = useMemo(() => C.dashboard(state), [state]);
  const attention = summary.attention.slice(0, 5);
  const recent = C.sortPayments(state.payments || []).slice(0, 4);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={styles.eyebrow}>Panel del coach</Text>
        <Text style={styles.title}>Tu Box, solo en este teléfono.</Text>
        <Text style={styles.muted}>
          Registra atletas, cobros y vencimientos. Todo queda guardado localmente y funciona sin internet.
        </Text>
        <View style={[styles.row, { marginTop: 4 }]}>
          <Button label="+ Atleta" onPress={onOpenAthlete} style={{ flex: 1 }} />
          <Button label="+ Pago" variant="success" onPress={onOpenPayment} style={{ flex: 1 }} />
        </View>
      </Card>

      <View style={styles.statGrid}>
        <StatCard value={summary.total} label="Atletas" />
        <StatCard value={summary.active} label="Al día" tone="good" />
        <StatCard value={summary.owing} label="Deben" tone="bad" />
        <StatCard value={summary.expiring} label="Vencen pronto" tone="warn" />
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>Requieren atención</Text>
        <Button label="Ver atletas" variant="ghost" small onPress={onGoAthletes} />
      </View>
      <View style={styles.listGap}>
        {attention.length === 0 ? (
          <Empty text="Todo al día. No hay vencimientos cercanos." />
        ) : (
          attention.map((row) => (
            <PersonCard key={row.id} row={row} state={state} compact onPayment={onPayment} onEdit={onEdit} onDelete={onDelete} />
          ))
        )}
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>Últimos pagos</Text>
        <Button label="Ver pagos" variant="ghost" small onPress={onGoPayments} />
      </View>
      <View style={styles.listGap}>
        {recent.length === 0 ? (
          <Empty text="Todavía no hay pagos registrados." />
        ) : (
          recent.map((payment) => <PaymentCard key={payment.id} payment={payment} state={state} />)
        )}
      </View>
    </ScrollView>
  );
}

const FILTERS = [
  { id: "all", label: "Todos" },
  { id: "active", label: "Al día" },
  { id: "owing", label: "Deben" },
  { id: "soon", label: "Vencen pronto" },
];

export function AthletesScreen({ state, onOpenAthlete, onOpenPayment, onEdit, onDelete }) {
  const styles = useStyles();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const rows = useMemo(() => {
    let result = C.dashboard(state).rows;
    if (filter === "active") result = result.filter((row) => !row.status.owing);
    if (filter === "owing") result = result.filter((row) => row.status.owing);
    if (filter === "soon") {
      result = result.filter((row) => !row.status.owing && row.status.days !== null && row.status.days <= 7);
    }
    const term = search.trim().toLowerCase();
    if (term) {
      result = result.filter((row) =>
        [row.nombre, row.email, row.telefono].filter(Boolean).some((value) => String(value).toLowerCase().includes(term)),
      );
    }
    return result;
  }, [state, filter, search]);

  return (
    <View style={styles.screen}>
      <View style={[styles.content, { paddingBottom: 0 }]}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.eyebrow}>Registro del Box</Text>
            <Text style={styles.title}>Atletas registrados</Text>
          </View>
          <Button label="+ Nuevo" small onPress={onOpenAthlete} />
        </View>
        <TextInput
          style={styles.input}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar nombre, correo o teléfono"
          placeholderTextColor={styles.muted.color}
          autoCapitalize="none"
        />
        <View style={styles.wrap}>
          {FILTERS.map((item) => (
            <Button
              key={item.id}
              label={item.label}
              variant={filter === item.id ? "primary" : "ghost"}
              small
              onPress={() => setFilter(item.id)}
            />
          ))}
        </View>
        <Text style={styles.muted}>{rows.length} atleta{rows.length === 1 ? "" : "s"}</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 6 }]} keyboardShouldPersistTaps="handled">
        <View style={styles.listGap}>
          {rows.length === 0 ? (
            <Empty text="No hay atletas que coincidan con el filtro." />
          ) : (
            rows.map((row) => (
              <PersonCard
                key={row.id}
                row={row}
                state={state}
                onPayment={onOpenPayment}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

export function PaymentsScreen({ state, onOpenPayment, onAddPlan, onEditPlan, onDeletePlan, onDeletePayment }) {
  const styles = useStyles();
  const [showPlans, setShowPlans] = useState(false);
  const payments = C.sortPayments(state.payments || []);
  const plans = (state.plans || []).slice().sort((a, b) => Number(a.duracionDias) - Number(b.duracionDias));

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.eyebrow}>Caja local</Text>
          <Text style={styles.title}>Pagos registrados</Text>
        </View>
        <Button label="+ Pago" variant="success" small onPress={onOpenPayment} />
      </View>

      <Card>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Planes</Text>
          <Badge label={`${plans.length}`} tone="neutral" />
        </View>
        <Button label={showPlans ? "Ocultar planes" : "Gestionar planes"} variant="ghost" onPress={() => setShowPlans((value) => !value)} />
        {showPlans ? (
          <View style={styles.listGap}>
            <Button label="+ Nuevo plan" small onPress={onAddPlan} />
            {plans.length === 0 ? (
              <Empty text="No hay planes. Crea uno para registrar pagos." />
            ) : (
              plans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} onEdit={onEditPlan} onDelete={onDeletePlan} />
              ))
            )}
          </View>
        ) : null}
      </Card>

      <View style={styles.listGap}>
        {payments.length === 0 ? (
          <Empty text="Todavía no hay pagos registrados." />
        ) : (
          payments.map((payment) => (
            <PaymentCard key={payment.id} payment={payment} state={state} withDelete onDelete={onDeletePayment} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

export function WodsScreen({ state, onAddWod, onEdit, onDelete }) {
  const styles = useStyles();
  const wods = C.sortWods(state.wods || []);
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.eyebrow}>Entrenamiento diario</Text>
          <Text style={styles.title}>WODs</Text>
        </View>
        <Button label="+ WOD" small onPress={onAddWod} />
      </View>
      <View style={styles.listGap}>
        {wods.length === 0 ? (
          <Empty text="No hay WODs publicados." />
        ) : (
          wods.map((wod) => <WodCard key={wod.id} wod={wod} onEdit={onEdit} onDelete={onDelete} />)
        )}
      </View>
    </ScrollView>
  );
}

export function BackupScreen({
  state,
  theme,
  encryptionEnabled,
  pinEnabled,
  onToggleTheme,
  onExport,
  onImport,
  onResetDemo,
  onWipe,
  onToggleEncryption,
  onTogglePin,
}) {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View>
        <Text style={styles.eyebrow}>Seguridad local</Text>
        <Text style={styles.title}>Respaldo y datos</Text>
      </View>

      <Card>
        <Text style={styles.sectionTitle}>Respaldo del Box</Text>
        <Text style={styles.muted}>
          Exporta un JSON con atletas, planes, pagos y WODs. Si el cifrado está activo, el archivo exportado sale sin cifrar: guárdalo en un lugar seguro.
        </Text>
        <View style={styles.row}>
          <Button label="Exportar JSON" onPress={onExport} style={{ flex: 1 }} />
          <Button label="Importar JSON" variant="ghost" onPress={onImport} style={{ flex: 1 }} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Seguridad</Text>
        <Text style={styles.muted}>
          Cifrado AES-GCM: {encryptionEnabled ? "activo" : "desactivado"} · PIN local: {pinEnabled ? "activo" : "desactivado"}
        </Text>
        <Text style={[styles.muted, styles.small]}>
          La clave de cifrado se guarda en el almacén seguro del teléfono. El PIN solo guarda una huella SHA-256 con sal.
        </Text>
        <View style={styles.wrap}>
          <Button label={encryptionEnabled ? "Desactivar cifrado" : "Activar cifrado"} variant={encryptionEnabled ? "danger" : "primary"} small onPress={onToggleEncryption} />
          <Button label={pinEnabled ? "Desactivar PIN" : "Crear PIN"} variant={pinEnabled ? "danger" : "primary"} small onPress={onTogglePin} />
          <Button label={`Tema: ${theme === "light" ? "claro" : "oscuro"}`} variant="ghost" small onPress={onToggleTheme} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Datos de prueba</Text>
        <Text style={styles.muted}>Puedes restaurar los atletas de ejemplo para ver cómo funciona todo.</Text>
        <View style={styles.row}>
          <Button label="Restaurar demo" variant="ghost" onPress={onResetDemo} style={{ flex: 1 }} />
          <Button label="Borrar registros" variant="danger" onPress={onWipe} style={{ flex: 1 }} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Estado del almacenamiento</Text>
        <Text style={styles.muted}>
          {state.athletes.length} atletas · {state.payments.length} pagos · {state.wods.length} WODs guardados en SQLite en este teléfono.
        </Text>
        <Text style={[styles.muted, styles.small]}>
          No hay servidor, login ni envío de datos a internet. Si alguien desbloquea el teléfono y exporta un respaldo sin cifrar, podrá leer los datos.
        </Text>
      </Card>
    </ScrollView>
  );
}
