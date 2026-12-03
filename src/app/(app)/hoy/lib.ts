import { addDays, cellMap, cellOf, markablePayments, parts, payDatesInMonth, paymentShares, type Cents, type ISODate, type PlanCell } from "@/lib/engine";
import { upcomingPayments, type HabitLine } from "@/lib/engine/habito";
import { incomePaymentCents } from "../dia-de-pago/lib";
import { dueToPay } from "../inicio/lib";

export type HoyGroup = "overdue" | "today" | "week" | "income";
/**
 * Una fila marcable: `month` es el mes de la fecha (la marca vive en "lineId:mes").
 * Pagos por fecha: `index` = qué pago del mes es (1 = el primero) de `total`; `done` = pagos ya marcados de esa línea y mes.
 * Marcar la fila deja `index` pagos marcados. Un concepto de un solo pago es 1 de 1.
 */
export type HoyItem = { lineId: string; name: string; amountCents: Cents; date: ISODate; month: number; group: HoyGroup; index: number; total: number; done: number };
export type NoDate = { lineId: string; name: string; amountCents: Cents };
export type HoyView = {
  overdue: HoyItem[]; today: HoyItem[]; week: HoyItem[]; income: HoyItem[];
  /** Gastos fijos del mes sin día de pago: no se marcan, se les pone fecha en el Plan. */
  noDate: NoDate[];
  /** Siguiente pago futuro, fuera de lo que ya se muestra arriba. */
  next: { name: string; date: ISODate } | null;
};

/** Todo lo marcable, en el orden en que se muestra. */
export const hoyItems = (v: Pick<HoyView, "overdue" | "today" | "week" | "income">): HoyItem[] => [...v.overdue, ...v.today, ...v.week, ...v.income];

/** Semanal o quincenal: la celda es el total del mes; cada pago vale el total entre sus fechas del mes (como `each` en la semana). */
export function perPayment(l: Pick<HabitLine, "frequency" | "firstPayDate"> | undefined, monthCents: Cents, year: number, month: number): Cents {
  if (!l || (l.frequency !== "weekly" && l.frequency !== "fortnightly")) return monthCents;
  return Math.round(monthCents / Math.max(1, payDatesInMonth(l.frequency, l.firstPayDate, year, month).length));
}

/**
 * Arma los grupos de "Hoy" (función pura). Una línea sale en un solo grupo (la marca es por línea y mes):
 * vencido > hoy > esta semana. `paid` = "lineId:mes" de gastos pagados; `marks` = marcas completas del plan (ingresos recibidos).
 * Pagos por fecha (`perPayment`, con la migración 20261203000046): un semanal o quincenal con fecha sale una vez POR PAGO, cada
 * uno en su fecha (los vencidos sin marcar, cada uno); `partial` = "lineId:mes" → pagos ya marcados, que no salen.
 * - Vencido: la fecha de pago ya pasó este mes (antes de hoy) y no está marcado.
 * - Vence hoy / Esta semana: pagos fijos con fecha propia desde hoy y los 6 días siguientes.
 * - Te llegó: ingreso con fecha de pago de hoy o ya pasada este mes, sin marcar como recibido.
 * - Sin fecha: gasto fijo del mes con monto, sin `firstPayDate` y sin pagar.
 */
export function buildHoy(o: {
  today: ISODate; lines: readonly HabitLine[]; cells: PlanCell[]; fixed: ReadonlySet<string>; paid: ReadonlySet<string>; marks: ReadonlySet<string>;
  partial?: ReadonlyMap<string, number>; perPayment?: boolean;
}): HoyView {
  const t = parts(o.today);
  const map = cellMap(o.cells);
  const seen = new Set<string>();
  const take = (key: string) => (seen.has(key) ? false : (seen.add(key), true));
  const multi = (l: HabitLine, month: number) => !!o.perPayment && markablePayments(l, month) > 1;
  const doneOf = (lineId: string, month: number) => o.partial?.get(`${lineId}:${month}`) ?? 0;
  const one = { index: 1, total: 1, done: 0 };

  const overdue: HoyItem[] = [];
  if (t.d > 1) {
    for (const d of dueToPay({ lines: o.lines.filter((l) => !multi(l, t.m)), cells: o.cells, paid: o.paid, today: addDays(o.today, -1) })) {
      if (!take(d.lineId)) continue;
      overdue.push({ lineId: d.lineId, name: d.name, amountCents: perPayment(o.lines.find((l) => l.id === d.lineId), d.amountCents, t.y, t.m), date: d.date, month: t.m, group: "overdue", ...one });
    }
    // Varios pagos en el mes: cada pago vencido sin marcar es su propia fila.
    for (const l of o.lines) {
      if (l.kind !== "expense" || l.year !== t.y || !multi(l, t.m) || o.paid.has(`${l.id}:${t.m}`)) continue;
      const cell = cellOf(map, l.id, t.m);
      if (cell <= 0) continue;
      const dates = payDatesInMonth(l.frequency, l.firstPayDate, t.y, t.m), shares = paymentShares(cell, dates.length), done = doneOf(l.id, t.m);
      dates.forEach((date, i) => {
        if (i >= done && date < o.today && take(`${l.id}:${date}`)) overdue.push({ lineId: l.id, name: l.name, amountCents: shares[i], date, month: t.m, group: "overdue", index: i + 1, total: dates.length, done });
      });
    }
    overdue.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  }

  const upcoming = upcomingPayments({ lines: o.lines as HabitLine[], cells: o.cells, fixed: o.fixed, paid: o.paid, from: o.today, to: addDays(o.today, 6), explicitOnly: true, partial: o.perPayment ? o.partial : undefined });
  const today: HoyItem[] = [], week: HoyItem[] = [];
  for (const p of upcoming) {
    const month = parts(p.date).m, byPay = !!o.perPayment && p.total > 1;
    if (!take(byPay ? `${p.lineId}:${p.date}` : p.lineId)) continue;
    const pos = byPay ? { index: p.index, total: p.total, done: doneOf(p.lineId, month) } : one;
    const item: HoyItem = { lineId: p.lineId, name: p.name, amountCents: p.amountCents, date: p.date, month, group: p.date === o.today ? "today" : "week", ...pos };
    (item.group === "today" ? today : week).push(item);
  }

  const income: HoyItem[] = [];
  for (const l of o.lines) {
    if (l.kind !== "income" || l.year !== t.y || !l.firstPayDate || o.marks.has(`${l.id}:${t.m}`)) continue;
    const dates = payDatesInMonth(l.frequency, l.firstPayDate, t.y, t.m);
    const past = dates.filter((d) => d <= o.today);
    if (!past.length) continue;
    if (multi(l, t.m)) {
      // "Te llegó Synnch (2 de 3)": cada pago ya llegado y sin marcar, en su fecha.
      const cell = cellOf(map, l.id, t.m), shares = paymentShares(cell, dates.length), done = doneOf(l.id, t.m);
      if (cell <= 0) continue;
      past.forEach((date, i) => { if (i >= done) income.push({ lineId: l.id, name: l.name, amountCents: shares[i], date, month: t.m, group: "income", index: i + 1, total: dates.length, done }); });
      continue;
    }
    const amount = incomePaymentCents({ frequency: l.frequency, firstPayDate: l.firstPayDate, monthCents: cellOf(map, l.id, t.m), today: o.today });
    if (!amount || amount <= 0) continue;
    income.push({ lineId: l.id, name: l.name, amountCents: amount, date: past[past.length - 1], month: t.m, group: "income", ...one });
  }
  income.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));

  const noDate: NoDate[] = [];
  for (const l of o.lines) {
    if (l.kind !== "expense" || l.year !== t.y || l.firstPayDate || !o.fixed.has(l.id) || o.paid.has(`${l.id}:${t.m}`)) continue;
    const amount = cellOf(map, l.id, t.m);
    if (amount > 0) noDate.push({ lineId: l.id, name: l.name, amountCents: amount });
  }
  noDate.sort((a, b) => b.amountCents - a.amountCents || a.name.localeCompare(b.name));

  const later = upcomingPayments({ lines: o.lines as HabitLine[], cells: o.cells, fixed: o.fixed, paid: o.paid, from: addDays(o.today, 7), to: addDays(o.today, 62), explicitOnly: true, partial: o.perPayment ? o.partial : undefined })[0];
  return { overdue, today, week, income, noDate, next: later ? { name: later.name, date: later.date } : null };
}

/** "N de M marcados" y el ancho de la barra (0..1). Sin filas no hay nada que marcar: barra llena. */
export function hoyProgress(total: number, done: number): { done: number; total: number; ratio: number } {
  const d = Math.min(Math.max(0, done), total);
  return { done: d, total, ratio: total > 0 ? d / total : 1 };
}

/**
 * Pagos por fecha en "Hoy": ¿la fila está marcada? `current` = pagos marcados ahora de esa línea y mes (los de esta visita, o los
 * que traía la página). Marcar el pago k deja k marcados; quitarlo deja k − 1 (así marcar el 3.º marca también el 1.º y el 2.º).
 */
export const hoyChecked = (item: Pick<HoyItem, "index">, current: number): boolean => current >= item.index;
export const hoyTarget = (item: Pick<HoyItem, "index">, current: number): number => (current >= item.index ? item.index - 1 : item.index);

// ───────── Pestañas y secuencia "Ponles fecha" ─────────
export type HoyTab = "pay" | "income" | "nodate";
export const HOY_TABS: readonly HoyTab[] = ["pay", "income", "nodate"];
export type HoyTabCounts = Record<HoyTab, number>;

/** Cuántos hay en cada pestaña: Por pagar = vencido + hoy + esta semana; Te llegó = ingresos; Sin fecha = gastos sin día de pago. */
export const hoyTabCounts = (v: Pick<HoyView, "overdue" | "today" | "week" | "income" | "noDate">): HoyTabCounts =>
  ({ pay: v.overdue.length + v.today.length + v.week.length, income: v.income.length, nodate: v.noDate.length });

/** Pestaña inicial: Por pagar; si está vacía, la primera con algo (si todas están vacías, Por pagar). */
export const hoyDefaultTab = (c: HoyTabCounts): HoyTab => HOY_TABS.find((t) => c[t] > 0) ?? "pay";

/** Flechas del teclado en las pestañas: izquierda/derecha dan la vuelta; Inicio y Fin van a los extremos. null = otra tecla. */
export function hoyTabMove(cur: HoyTab, key: string): HoyTab | null {
  const i = HOY_TABS.indexOf(cur), n = HOY_TABS.length;
  if (key === "ArrowRight") return HOY_TABS[(i + 1) % n];
  if (key === "ArrowLeft") return HOY_TABS[(i + n - 1) % n];
  if (key === "Home") return HOY_TABS[0];
  if (key === "End") return HOY_TABS[n - 1];
  return null;
}

/** "custom" no tiene un día fijo (cada mes su monto): no se le puede poner día de pago. */
export const canSetPayDay = (frequency: HabitLine["frequency"]): boolean => frequency !== "custom";

/** Orden de la secuencia: las líneas con día elegible, en el orden de la lista (mayor monto primero). Con `only`, solo esa línea. */
export function sequenceQueue<T extends { lineId: string; frequency: HabitLine["frequency"] }>(rows: readonly T[], only?: string): T[] {
  const ok = rows.filter((r) => canSetPayDay(r.frequency));
  return only ? ok.filter((r) => r.lineId === only) : ok;
}
