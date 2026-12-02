import React from "react";
import { Text, View } from "react-native";
import { Badge, Button, Card, StylesContext } from "./ui.js";

const { formatDate, formatMoney, initials } = require("../format.js");

function useStyles() {
  return React.useContext(StylesContext);
}

function statusBadge(status) {
  if (status.key === "activo") {
    if (status.days !== null && status.days <= 7) {
      return { label: status.days === 0 ? "Vence hoy" : "Vence pronto", tone: "warm" };
    }
    return { label: "Al día", tone: "green" };
  }
  if (status.key === "vencido") return { label: "Vencida", tone: "red" };
  return { label: "Debe mensualidad", tone: "red" };
}

function statusDetail(row, state) {
  const status = row.status;
  if (!status.payment) return "Sin pagos registrados";
  const plan = (state.plans || []).find((item) => String(item.id) === String(status.payment.planId));
  const planLabel = plan ? plan.nombre : "Plan";
  if (status.key === "activo") {
    const days = status.days === 0 ? "vence hoy" : `${status.days} día${status.days === 1 ? "" : "s"}`;
    return `${planLabel} · Vence ${formatDate(status.payment.fechaFin)} · ${days}`;
  }
  const days = Math.abs(status.days || 0);
  return `${planLabel} · Venció ${formatDate(status.payment.fechaFin)} · hace ${days} día${days === 1 ? "" : "s"}`;
}

export function PersonCard({ row, state, compact, onPayment, onEdit, onDelete }) {
  const styles = useStyles();
  const badge = statusBadge(row.status);
  return (
    <Card style={compact ? { padding: 12 } : undefined}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(row.nombre)}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.text, styles.bold]}>{row.nombre}</Text>
          <Text style={styles.muted}>
            {[row.email, row.telefono].filter(Boolean).join(" · ") || "Sin contacto registrado"}
          </Text>
        </View>
      </View>
      {row.notas && !compact ? (
        <Text style={[styles.muted, styles.small]} numberOfLines={2}>{row.notas}</Text>
      ) : null}
      <View style={styles.rowBetween}>
        <Badge label={badge.label} tone={badge.tone} />
        <Text style={[styles.muted, styles.small, { flex: 1, textAlign: "right" }]} numberOfLines={2}>
          {statusDetail(row, state)}
        </Text>
      </View>
      {!compact ? (
        <View style={[styles.wrap, { marginTop: 2 }]}>
          <Button label="Registrar pago" variant="success" small onPress={() => onPayment(row.id)} />
          <Button label="Editar" variant="ghost" small onPress={() => onEdit(row)} />
          <Button label="Eliminar" variant="danger" small onPress={() => onDelete(row)} />
        </View>
      ) : (
        <View style={styles.wrap}>
          <Button label="Registrar pago" variant="success" small onPress={() => onPayment(row.id)} />
        </View>
      )}
    </Card>
  );
}

export function PaymentCard({ payment, state, withActions, onEdit, onDelete }) {
  const styles = useStyles();
  const athlete = (state.athletes || []).find((item) => String(item.id) === String(payment.athleteId));
  const plan = (state.plans || []).find((item) => String(item.id) === String(payment.planId));
  return (
    <Card style={{ padding: 13 }}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.text, styles.bold]}>{athlete ? athlete.nombre : "Atleta eliminado"}</Text>
          <Text style={styles.muted}>
            {plan ? plan.nombre : "Plan"} · {payment.metodoPago}
            {payment.referencia ? ` · Ref. ${payment.referencia}` : ""}
          </Text>
          <Text style={[styles.muted, styles.small]}>
            Pagado {formatDate(payment.fechaPago)} · Cubre {formatDate(payment.fechaInicio)} al {formatDate(payment.fechaFin)}
          </Text>
        </View>
        <Text style={[styles.text, { color: styles.badgeGreen, fontWeight: "900" }]}>
          {formatMoney(payment.monto)}
        </Text>
      </View>
      {withActions ? (
        <View style={styles.wrap}>
          {onEdit ? <Button label="Editar" variant="ghost" small onPress={() => onEdit(payment)} /> : null}
          {onDelete ? <Button label="Eliminar" variant="danger" small onPress={() => onDelete(payment)} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

export function PlanCard({ plan, onEdit, onDelete }) {
  const styles = useStyles();
  return (
    <Card style={{ padding: 13 }}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.text, styles.bold]}>{plan.nombre}</Text>
          <Text style={styles.muted}>{formatMoney(plan.precio)} · {plan.duracionDias} días</Text>
        </View>
        <View style={styles.wrap}>
          <Button label="Editar" variant="ghost" small onPress={() => onEdit(plan)} />
          <Button label="Eliminar" variant="danger" small onPress={() => onDelete(plan)} />
        </View>
      </View>
    </Card>
  );
}

export function WodCard({ wod, onEdit, onDelete }) {
  const styles = useStyles();
  return (
    <Card>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[styles.eyebrow, { color: styles.badgeNeutral }]}>{wod.tipo} · {formatDate(wod.fecha)}</Text>
          <Text style={styles.sectionTitle}>{wod.titulo}</Text>
        </View>
        {wod.pinned ? <Badge label="Anclado" tone="warm" /> : null}
      </View>
      <Text style={styles.text}>{wod.descripcion}</Text>
      {onEdit || onDelete ? (
        <View style={styles.wrap}>
          {onEdit ? <Button label="Editar" variant="ghost" small onPress={() => onEdit(wod)} /> : null}
          {onDelete ? <Button label="Eliminar" variant="danger" small onPress={() => onDelete(wod)} /> : null}
        </View>
      ) : null}
    </Card>
  );
}
