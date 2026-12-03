import React, { useMemo, useState } from "react";
import { FlatList, ScrollView, Text, TextInput, View } from "react-native";
import { Badge, Button, Card, Empty, StylesContext } from "../components/ui.js";
import { PaymentCard, PersonCard, PlanCard, WodCard } from "../components/cards.js";
import { TvSyncButton } from "../tv/TvSyncButton.js";

const C = require("../core.js");
const { formatMoney } = require("../format.js");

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

export function HomeScreen({
  state,
  todayKey,
  onOpenAthlete,
  onOpenPayment,
  onGoAthletes,
  onGoPayments,
  onGoWods,
  onPayment,
  onEdit,
  onDelete,
}) {
  const styles = useStyles();
  const summary = useMemo(() => C.dashboard(state, todayKey), [state, todayKey]);
  const attention = summary.attention.slice(0, 5);
  const recent = useMemo(() => C.sortPayments(state.payments || []).slice(0, 4), [state.payments]);
  const featuredWod = useMemo(() => {
    const sorted = C.sortWods(state.wods || []);
    return sorted.find((w) => w.pinned || w.fecha === todayKey) || sorted[0] || null;
  }, [state.wods, todayKey]);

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
        <Text style={styles.sectionTitle}>WOD destacado</Text>
        <Button label="Ver WODs" variant="ghost" small onPress={onGoWods} />
      </View>
      {featuredWod ? <WodCard wod={featuredWod} /> : <Empty text="Todavía no hay WODs publicados." />}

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

export function AthletesScreen({ state, todayKey, onOpenAthlete, onOpenPayment, onEdit, onDelete }) {
  const styles = useStyles();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const rows = useMemo(() => {
    let result = C.dashboard(state, todayKey).rows;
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
  }, [state, todayKey, filter, search]);

  return (
    <View style={styles.screen}>
      <View style={[styles.content, { paddingBottom: 8 }]}>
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
      <FlatList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, { paddingTop: 6 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={12}
        ListEmptyComponent={<Empty text="No hay atletas que coincidan con el filtro." />}
        renderItem={({ item }) => (
          <PersonCard
            row={item}
            state={state}
            onPayment={onOpenPayment}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        )}
      />
    </View>
  );
}

export function PaymentsScreen({
  state,
  todayKey,
  onOpenPayment,
  onEditPayment,
  onAddPlan,
  onEditPlan,
  onDeletePlan,
  onDeletePayment,
}) {
  const styles = useStyles();
  const [showPlans, setShowPlans] = useState(false);
  const [search, setSearch] = useState("");

  const totals = useMemo(() => C.paymentTotals(state.payments || [], todayKey), [state.payments, todayKey]);
  const athleteNames = useMemo(() => {
    const map = new Map();
    for (const athlete of state.athletes || []) {
      map.set(String(athlete.id), String(athlete.nombre || "").toLowerCase());
    }
    return map;
  }, [state.athletes]);

  const payments = useMemo(() => {
    const sorted = C.sortPayments(state.payments || []);
    const term = search.trim().toLowerCase();
    if (!term) return sorted;
    return sorted.filter((payment) => {
      const name = athleteNames.get(String(payment.athleteId)) || "";
      return (
        name.includes(term) ||
        String(payment.metodoPago || "").toLowerCase().includes(term) ||
        String(payment.referencia || "").toLowerCase().includes(term)
      );
    });
  }, [state.payments, athleteNames, search]);

  const plans = useMemo(
    () => (state.plans || []).slice().sort((a, b) => Number(a.duracionDias) - Number(b.duracionDias)),
    [state.plans],
  );

  const header = (
    <View style={styles.listGap}>
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.eyebrow}>Caja local</Text>
          <Text style={styles.title}>Pagos registrados</Text>
        </View>
        <Button label="+ Pago" variant="success" small onPress={onOpenPayment} />
      </View>

      <View style={styles.statGrid}>
        <StatCard value={formatMoney(totals.todayTotal)} label="Hoy" tone="good" />
        <StatCard value={formatMoney(totals.monthTotal)} label="Este mes" />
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

      <TextInput
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar por atleta, método o referencia"
        placeholderTextColor={styles.muted.color}
        autoCapitalize="none"
      />
      <Text style={styles.muted}>{payments.length} pago{payments.length === 1 ? "" : "s"}</Text>
    </View>
  );

  return (
    <FlatList
      data={payments}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={12}
      ListHeaderComponent={header}
      ListEmptyComponent={<Empty text="No hay pagos que coincidan." />}
      renderItem={({ item }) => (
        <PaymentCard
          payment={item}
          state={state}
          withActions
          onEdit={onEditPayment}
          onDelete={onDeletePayment}
        />
      )}
    />
  );
}

export function WodsScreen({ state, onAddWod, onEdit, onDelete }) {
  const styles = useStyles();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const todaysWod = useMemo(() => {
    const today = C.todayISO();
    const candidates = (state.wods || []).filter((wod) => String(wod.fecha) === today);
    return candidates.find((wod) => Boolean(wod.pinned)) || candidates[0] || null;
  }, [state.wods]);

  const types = useMemo(() => {
    const unique = new Set();
    for (const wod of state.wods || []) {
      if (wod.tipo) unique.add(String(wod.tipo));
    }
    return ["all", ...Array.from(unique)];
  }, [state.wods]);

  const wods = useMemo(() => {
    let list = C.sortWods(state.wods || []);
    if (typeFilter !== "all") {
      list = list.filter((wod) => String(wod.tipo) === typeFilter);
    }
    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter((wod) =>
        [wod.titulo, wod.tipo, wod.descripcion, wod.fecha]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(term)),
      );
    }
    return list;
  }, [state.wods, typeFilter, search]);

  const header = (
    <View style={styles.listGap}>
      <View style={styles.rowBetween}>
        <View>
          <Text style={styles.eyebrow}>Entrenamiento diario</Text>
          <Text style={styles.title}>WODs</Text>
        </View>
        <Button label="+ WOD" small onPress={onAddWod} />
      </View>
      <TvSyncButton wod={todaysWod} />
      <TextInput
        style={styles.input}
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar por título, tipo o fecha"
        placeholderTextColor={styles.muted.color}
        autoCapitalize="none"
      />
      {types.length > 2 ? (
        <View style={styles.wrap}>
          {types.map((item) => (
            <Button
              key={item}
              label={item === "all" ? "Todos" : item}
              variant={typeFilter === item ? "primary" : "ghost"}
              small
              onPress={() => setTypeFilter(item)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={wods}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={10}
      ListHeaderComponent={header}
      ListEmptyComponent={<Empty text="No hay WODs publicados." />}
      renderItem={({ item }) => <WodCard wod={item} onEdit={onEdit} onDelete={onDelete} />}
    />
  );
}

export function BackupScreen({
  state,
  theme,
  encryptionEnabled,
  pinEnabled,
  onToggleTheme,
  onExport,
  onExportEncrypted,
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
          Guarda una copia local con atletas, planes, pagos y WODs. Si vas a almacenar el archivo en el teléfono o en una memoria, usa respaldo cifrado con contraseña.
        </Text>
        <View style={styles.row}>
          <Button label="Exportar cifrado" onPress={onExportEncrypted} style={{ flex: 1 }} />
          <Button label="Exportar JSON" variant="ghost" onPress={onExport} style={{ flex: 1 }} />
        </View>
        <Button label="Importar respaldo" variant="ghost" onPress={onImport} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Seguridad</Text>
        <Text style={styles.muted}>
          Cifrado AES-GCM: {encryptionEnabled ? "activo" : "desactivado"} · PIN local: {pinEnabled ? "activo" : "desactivado"}
        </Text>
        <Text style={[styles.muted, styles.small]}>
          La clave de cifrado se guarda en el almacén seguro del teléfono. El PIN usa PBKDF2-SHA256 con sal y bloqueo temporal tras varios intentos fallidos.
        </Text>
        <View style={styles.wrap}>
          <Button label={encryptionEnabled ? "Desactivar cifrado" : "Activar cifrado"} variant={encryptionEnabled ? "danger" : "primary"} small onPress={onToggleEncryption} />
          <Button label={pinEnabled ? "Desactivar PIN" : "Crear PIN"} variant={pinEnabled ? "danger" : "primary"} small onPress={onTogglePin} />
          <Button label={`Tema: ${theme === "light" ? "claro" : "oscuro"}`} variant="ghost" small onPress={onToggleTheme} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Datos de prueba</Text>
        <Text style={styles.muted}>Puedes restaurar los atletas de ejemplo o vaciar registros conservando tus planes.</Text>
        <View style={styles.row}>
          <Button label="Restaurar demo" variant="ghost" onPress={onResetDemo} style={{ flex: 1 }} />
          <Button label="Borrar registros" variant="danger" onPress={onWipe} style={{ flex: 1 }} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Estado del almacenamiento</Text>
        <Text style={styles.muted}>
          {state.athletes.length} atletas · {state.plans.length} planes · {state.payments.length} pagos · {state.wods.length} WODs guardados en SQLite en este teléfono.
        </Text>
        <Text style={[styles.muted, styles.small]}>
          No hay servidor, login ni envío de datos a internet. Todo permanece exclusivamente en este dispositivo.
        </Text>
      </Card>
    </ScrollView>
  );
}
