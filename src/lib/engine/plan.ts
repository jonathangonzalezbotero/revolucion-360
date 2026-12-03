// Plan anual: líneas, frecuencias y totales por mes. Es el centro de la app.
import { addDays, daysInMonth, diffDays, iso, parts, type ISODate } from "./dates";
import type { Cents } from "./money";

export type Frequency = "monthly" | "fortnightly" | "weekly" | "yearly" | "once" | "custom";
export type LineKind = "income" | "expense";

export type PlanLine = {
  id: string;
  name: string;
  kind: LineKind;
  categoryId: string;
  year: number;
  frequency: Frequency;
  amountCents: Cents;          // monto por pago
  firstPayDate: ISODate | null;
  sort?: number;
  debtId?: string | null;
  goalId?: string | null;
  investmentId?: string | null;
};
export type PlanCell = { lineId: string; month: number; amountCents: Cents; manual: boolean };

/** Días de pago reales que caen en un mes (semanal = cada 7 días, quincenal = cada 14, desde el primer pago). */
export function payDatesInMonth(frequency: Frequency, firstPayDate: ISODate | null, year: number, month: number): ISODate[] {
  const start = iso(year, month, 1), end = iso(year, month, daysInMonth(year, month));
  if (frequency === "monthly") {
    if (!firstPayDate) return [start];
    if (firstPayDate > end) return [];
    return [iso(year, month, Math.min(parts(firstPayDate).d, daysInMonth(year, month)))];
  }
  if (frequency === "yearly" || frequency === "once") {
    if (!firstPayDate) return month === 1 ? [start] : [];
    const p = parts(firstPayDate);
    if (frequency === "once") return p.y === year && p.m === month ? [firstPayDate] : [];
    return p.m === month && firstPayDate <= end ? [iso(year, month, Math.min(p.d, daysInMonth(year, month)))] : [];
  }
  if (frequency === "custom") return [];
  const step = frequency === "weekly" ? 7 : 14;
  const first = firstPayDate ?? start;
  if (first > end) return [];
  // primer pago en o después del día 1 del mes
  const gap = diffDays(start, first);
  let d = gap <= 0 ? first : addDays(first, Math.ceil(gap / step) * step);
  const out: ISODate[] = [];
  while (d <= end) {
    out.push(d);
    d = addDays(d, step);
  }
  return out;
}

// ───────── Pagos por fecha (3 dic 2026): marcar cada pago de un concepto semanal o quincenal ─────────

/**
 * Pagos del mes que se marcan uno por uno: solo semanal o quincenal CON fecha del primer pago (sin fecha no hay días de verdad).
 * Todo lo demás es un solo pago (se marca el mes entero). Devuelve las fechas, o [] si el concepto se marca entero.
 */
export function markableDates(line: Pick<PlanLine, "frequency" | "firstPayDate" | "year">, month: number): ISODate[] {
  if ((line.frequency !== "weekly" && line.frequency !== "fortnightly") || !line.firstPayDate) return [];
  const dates = payDatesInMonth(line.frequency, line.firstPayDate, line.year, month);
  return dates.length > 1 ? dates : [];
}
/** Cuántos pagos se marcan en el mes (1 = el mes entero). */
export const markablePayments = (line: Pick<PlanLine, "frequency" | "firstPayDate" | "year">, month: number): number => Math.max(1, markableDates(line, month).length);

/** Reparte el monto del mes entre sus pagos en centavos enteros: cada uno lleva lo mismo (hacia abajo) y el último se lleva el resto. */
export function paymentShares(monthCents: Cents, count: number): Cents[] {
  if (count <= 1) return [monthCents];
  const per = Math.floor(monthCents / count);
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? monthCents - per * (count - 1) : per));
}

export type MarkProgress = { done: number; total: number; complete: boolean };
/**
 * Avance de la marca de un concepto en un mes. `paidCount` = `plan_marks.paid_count`: null = el mes entero (completo);
 * sin marca = 0. Si cambió la frecuencia y la marca dice más pagos de los que hay, cuenta como completa.
 */
export function markProgress(payments: number, mark: { paidCount: number | null } | undefined): MarkProgress {
  const total = Math.max(1, payments);
  if (!mark) return { done: 0, total, complete: false };
  if (mark.paidCount === null) return { done: total, total, complete: true };
  const done = Math.min(total, Math.max(0, Math.floor(mark.paidCount)));
  return { done, total, complete: done >= total };
}
/** Lo ya pagado o recibido de una celda con `done` de `total` pagos marcados: la suma de esos pagos (completo = la celda entera). */
export function paidShareCents(monthCents: Cents, p: { done: number; total: number }): Cents {
  if (p.done <= 0) return 0;
  if (p.done >= p.total) return monthCents;
  return paymentShares(monthCents, p.total).slice(0, p.done).reduce((a, b) => a + b, 0);
}
/**
 * Qué se guarda al cambiar los pagos marcados: 0 → se borra la fila; todos → null (el mes entero); si no, cuántos.
 * `op`: +1 / −1 (el siguiente pago o deshacer el último), un número exacto, o `atLeast: n` ("el pago n está pagado": nunca baja
 * lo ya marcado, así una pestaña vieja no marca de más ni desmarca).
 */
export function paidCountChange(currentDone: number, total: number, op: { delta: 1 | -1 } | { set: number } | { atLeast: number }): { done: number; store: "delete" | null | number } {
  const t = Math.max(1, total);
  const want = "delta" in op ? currentDone + op.delta : "atLeast" in op ? Math.max(currentDone, op.atLeast) : op.set;
  const done = Math.min(t, Math.max(0, Math.floor(want)));
  return { done, store: done === 0 ? "delete" : done >= t ? null : done };
}

/**
 * Filas de `plan_marks` → marcas completas ("lineId:mes", como siempre) y pagos a medias ("lineId:mes" → cuántos).
 * Una marca con más pagos de los que tiene hoy el mes (o de un concepto de un solo pago) cuenta como completa.
 */
export function splitMarks(rows: readonly { lineId: string; month: number; paidCount: number | null }[], lines: readonly Pick<PlanLine, "id" | "frequency" | "firstPayDate" | "year">[]): { complete: Set<string>; partial: Map<string, number> } {
  const byId = new Map(lines.map((l) => [l.id, l]));
  const complete = new Set<string>(), partial = new Map<string, number>();
  for (const r of rows) {
    const k = `${r.lineId}:${r.month}`, l = byId.get(r.lineId);
    const p = markProgress(l ? markablePayments(l, r.month) : 1, { paidCount: r.paidCount });
    if (p.complete) complete.add(k);
    else if (p.done > 0) partial.set(k, p.done);
  }
  return { complete, partial };
}
/** Avance de la marca de una línea en un mes a partir de las marcas completas y los pagos a medias. */
export function progressOf(line: Pick<PlanLine, "id" | "frequency" | "firstPayDate" | "year">, month: number, complete: ReadonlySet<string>, partial: ReadonlyMap<string, number>, perPayment = true): MarkProgress {
  const k = `${line.id}:${month}`, total = perPayment ? markablePayments(line, month) : 1;
  if (complete.has(k)) return { done: total, total, complete: true };
  return markProgress(total, partial.has(k) && perPayment ? { paidCount: partial.get(k)! } : undefined);
}

/** Monto de cada uno de los 12 meses según la frecuencia de la línea. */
export function monthAmounts(line: Pick<PlanLine, "frequency" | "amountCents" | "firstPayDate" | "year">): Cents[] {
  return Array.from({ length: 12 }, (_, i) =>
    payDatesInMonth(line.frequency, line.firstPayDate, line.year, i + 1).length * line.amountCents);
}

/**
 * Regla cerrada: la celda editada a mano GANA. Al cambiar frecuencia o monto de la línea,
 * solo se recalculan las celdas no manuales; `overwriteManual` las pisa todas (con aviso en pantalla).
 */
export function recomputeCells(line: PlanLine, existing: PlanCell[], overwriteManual = false): PlanCell[] {
  const auto = monthAmounts(line);
  const byMonth = new Map(existing.map((c) => [c.month, c]));
  return auto.map((amountCents, i) => {
    const prev = byMonth.get(i + 1);
    if (line.frequency === "custom" && prev) return prev;
    if (prev?.manual && !overwriteManual) return prev;
    return { lineId: line.id, month: i + 1, amountCents, manual: false };
  });
}

export type MonthTotals = { income: Cents; expense: Cents; net: Cents };

export function cellMap(cells: PlanCell[]): Map<string, Cents> {
  const m = new Map<string, Cents>();
  for (const c of cells) m.set(`${c.lineId}:${c.month}`, c.amountCents);
  return m;
}
export const cellOf = (map: Map<string, Cents>, lineId: string, month: number): Cents => map.get(`${lineId}:${month}`) ?? 0;

/** Entra, sale y te sobra de cada mes (índice 0 = enero). */
export function yearTotals(lines: PlanLine[], cells: PlanCell[]): MonthTotals[] {
  const map = cellMap(cells);
  return Array.from({ length: 12 }, (_, i) => {
    let income = 0, expense = 0;
    for (const l of lines) {
      const v = cellOf(map, l.id, i + 1);
      if (l.kind === "income") income += v; else expense += v;
    }
    return { income, expense, net: income - expense };
  });
}

export function annualTotals(lines: PlanLine[], cells: PlanCell[]): MonthTotals {
  return yearTotals(lines, cells).reduce((a, m) => ({ income: a.income + m.income, expense: a.expense + m.expense, net: a.net + m.net }), { income: 0, expense: 0, net: 0 });
}

/** Total del mes por categoría (para el detalle del mes, diagnóstico y análisis). */
export function categoryTotals(lines: PlanLine[], cells: PlanCell[], month: number): Map<string, Cents> {
  const map = cellMap(cells);
  const out = new Map<string, Cents>();
  for (const l of lines) out.set(l.categoryId, (out.get(l.categoryId) ?? 0) + cellOf(map, l.id, month));
  return out;
}

// ───────── Estado de una línea en un mes ─────────
export type LineStatus = "pending" | "paid" | "paid_manual" | "partial" | "over" | "none";
export type LineMonth = {
  status: LineStatus; plannedCents: Cents; realCents: Cents; missingCents: Cents;
  /** "Dar por cerrado": pagó menos de lo planeado y la dio por terminada (cuenta como pagada, sin faltante). */
  closed?: boolean;
  /** Pagos marcados a mano de un concepto semanal o quincenal que va a medias (p. ej. 1 de 3). Solo con status "pending". */
  progress?: { done: number; total: number };
};

/**
 * - Sin plan en el mes y sin movimientos → none
 * - Con movimientos unidos: paid si cubre ≥ 99.5% del plan; partial si es menos; over si pasa del plan en más de 0.5%
 * - Sin movimientos y marcada a mano → paid_manual (cuenta el monto del plan)
 * - Un movimiento unido reemplaza la marca a mano: nunca se cuenta dos veces.
 * - `closed` ("Dar por cerrado con $X", tabla `plan_closes`): un parcial cuenta como pagado con lo que de verdad se pagó y
 *   sin faltante. Solo con movimientos unidos: si se quitan todos los abonos, vuelve a pendiente.
 * - `progress` (pagos por fecha): marcados algunos pagos y no todos → sigue "pending", pero lo marcado cuenta como pagado
 *   (`realCents`) y solo falta el resto (`missingCents`).
 */
export function lineMonthStatus(plannedCents: Cents, linkedTxCents: Cents[], markedManual: boolean, closed = false, progress?: { done: number; total: number }): LineMonth {
  const real = Math.abs(linkedTxCents.reduce((a, b) => a + b, 0));
  if (linkedTxCents.length > 0) {
    const tol = Math.max(100, Math.round(plannedCents * 0.005));
    const status: LineStatus = real > plannedCents + tol ? "over" : real >= plannedCents - tol ? "paid" : "partial";
    if (status === "partial" && closed) return { status: "paid", plannedCents, realCents: real, missingCents: 0, closed: true };
    return { status, plannedCents, realCents: real, missingCents: Math.max(0, plannedCents - real) };
  }
  if (markedManual) return { status: "paid_manual", plannedCents, realCents: plannedCents, missingCents: 0 };
  if (plannedCents === 0) return { status: "none", plannedCents, realCents: 0, missingCents: 0 };
  if (progress && progress.done > 0) {
    if (progress.done >= progress.total) return { status: "paid_manual", plannedCents, realCents: plannedCents, missingCents: 0 };
    const real = paidShareCents(plannedCents, progress);
    return { status: "pending", plannedCents, realCents: real, missingCents: plannedCents - real, progress: { done: progress.done, total: progress.total } };
  }
  return { status: "pending", plannedCents, realCents: 0, missingCents: plannedCents };
}
