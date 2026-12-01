import { addDays, cellMap, cellOf, daysInMonth, iso, payDatesInMonth, type Cents, type ISODate, type PlanCell, type PlanLine } from "@/lib/engine";

type LineLite = Pick<PlanLine, "id" | "name" | "kind" | "categoryId" | "year" | "frequency" | "firstPayDate">;
type CatLite = { id: string; kind: string };

/** Reparte el monto del mes entre sus pagos en centavos enteros: el último se lleva el resto. */
export function paymentShares(monthCents: Cents, count: number): Cents[] {
  if (count <= 1) return [monthCents];
  const per = Math.floor(monthCents / count);
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? monthCents - per * (count - 1) : per));
}

/**
 * Lo que llega en UN pago de una línea de ingreso (no el total del mes): el pago de hoy, o el último ya pasado del mes.
 * `null` si todavía no hubo ningún pago este mes o no hay fecha de pago.
 */
export function incomePaymentCents(o: { frequency: PlanLine["frequency"]; firstPayDate: ISODate | null; monthCents: Cents; today: ISODate }): Cents | null {
  if (!o.firstPayDate) return null;
  const y = +o.today.slice(0, 4), m = +o.today.slice(5, 7);
  const dates = payDatesInMonth(o.frequency, o.firstPayDate, y, m);
  let idx = -1;
  dates.forEach((d, i) => { if (d <= o.today) idx = i; });
  return idx < 0 ? null : paymentShares(o.monthCents, dates.length)[idx];
}

export type SplitRow = {
  /** Clave estable de la fila (id de la línea del plan). */
  lineId: string;
  name: string;
  /** expense = gasto que vence antes del próximo ingreso; goal / saving = aporte del mes. */
  group: "expense" | "goal" | "saving";
  date: ISODate | null;
  /** Lo que dice el plan para esta fila. */
  plannedCents: Cents;
  /** El rango solo cubre algunos de los pagos del mes (gasto semanal/quincenal). */
  partial: boolean;
  /** El rango incluye el último pago del mes. */
  coversLastDate: boolean;
  /** Lo que se propone apartar (≤ planeado cuando la plata no alcanza). */
  amountCents: Cents;
};

export type Split = {
  incomeCents: Cents;
  /** Último día cubierto por este ingreso: el día antes del próximo ingreso del plan, o el fin de mes. */
  untilDate: ISODate;
  rows: SplitRow[];
  /** "Día a día": lo que queda. Nunca negativo. */
  dayCents: Cents;
  /** Cuánto falta para cubrir todo lo planeado (0 si alcanza). */
  shortCents: Cents;
};

/** Próximo ingreso del plan después de hoy (cualquier línea de ingreso) → el día antes; si no hay, el fin de mes. */
export function untilNextIncome(o: { lines: readonly LineLite[]; today: ISODate }): ISODate {
  const y = +o.today.slice(0, 4), m = +o.today.slice(5, 7);
  const monthEnd = iso(y, m, daysInMonth(y, m));
  let next: ISODate | null = null;
  for (const l of o.lines) {
    if (l.kind !== "income" || l.year !== y || !l.firstPayDate) continue;
    for (const d of payDatesInMonth(l.frequency, l.firstPayDate, y, m)) if (d > o.today && (!next || d < next)) next = d;
  }
  return next ? addDays(next, -1) : monthEnd;
}

/**
 * Propuesta de reparto de un ingreso (Día de pago: "págate primero a ti").
 * 1) gastos no pagados con fecha de pago desde hoy hasta `untilDate`; 2) aportes del mes a metas y ahorro/inversión no pagados;
 * 3) "Día a día" = lo que queda. Si no alcanza se reparte en ese orden (1 → 2) y `shortCents` dice cuánto falta.
 * `paid` = "lineId:mes".
 */
export function proposeSplit(o: {
  incomeLineId: string; lines: readonly LineLite[]; categories: readonly CatLite[]; cells: PlanCell[]; paid: ReadonlySet<string>; today: ISODate;
}): Split | null {
  const y = +o.today.slice(0, 4), m = +o.today.slice(5, 7);
  const map = cellMap(o.cells);
  const income = o.lines.find((l) => l.id === o.incomeLineId && l.kind === "income" && l.year === y);
  const incomeCents = income ? incomePaymentCents({ frequency: income.frequency, firstPayDate: income.firstPayDate, monthCents: cellOf(map, income.id, m), today: o.today }) ?? 0 : 0;
  if (!income || incomeCents <= 0) return null;
  const untilDate = untilNextIncome({ lines: o.lines, today: o.today });
  const catKind = new Map(o.categories.map((c) => [c.id, c.kind]));

  const planned: Omit<SplitRow, "amountCents">[] = [];
  const expenses: Omit<SplitRow, "amountCents">[] = [];
  const aportes: Omit<SplitRow, "amountCents">[] = [];
  for (const l of o.lines) {
    if (l.kind !== "expense" || l.year !== y || o.paid.has(`${l.id}:${m}`)) continue;
    const cell = cellOf(map, l.id, m);
    if (cell <= 0) continue;
    const k = catKind.get(l.categoryId);
    if (k === "goal" || k === "saving") {
      aportes.push({ lineId: l.id, name: l.name, group: k, date: null, plannedCents: cell, partial: false, coversLastDate: true });
    } else if (l.firstPayDate) {
      const dates = payDatesInMonth(l.frequency, l.firstPayDate, y, m);
      const inRange = dates.filter((d) => d >= o.today && d <= untilDate);
      if (!inRange.length) continue;
      // Varios pagos en el mes: solo lo que vence en el rango.
      const shares = paymentShares(cell, dates.length);
      const plannedCents = inRange.reduce((a, d) => a + shares[dates.indexOf(d)], 0);
      expenses.push({ lineId: l.id, name: l.name, group: "expense", date: inRange[0], plannedCents, partial: inRange.length < dates.length, coversLastDate: inRange.includes(dates[dates.length - 1]) });
    }
  }
  expenses.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || a.name.localeCompare(b.name));
  aportes.sort((a, b) => a.name.localeCompare(b.name));
  planned.push(...expenses, ...aportes);

  let left = incomeCents;
  const rows: SplitRow[] = planned.map((r) => {
    const amountCents = Math.max(0, Math.min(r.plannedCents, left));
    left -= amountCents;
    return { ...r, amountCents };
  });
  const totalPlanned = planned.reduce((a, r) => a + r.plannedCents, 0);
  return { incomeCents, untilDate, rows, dayCents: Math.max(0, left), shortCents: Math.max(0, totalPlanned - incomeCents) };
}

/** Repartido = suma de lo escrito (filas + día a día). Sin repartir = ingreso − repartido (negativo = "Te pasas"). */
export function totals(incomeCents: Cents, amounts: readonly Cents[]): { splitCents: Cents; leftCents: Cents } {
  const splitCents = amounts.reduce((a, n) => a + n, 0);
  return { splitCents, leftCents: incomeCents - splitCents };
}

/**
 * Líneas que se marcan pagadas al confirmar: el monto quedó igual o mayor al planeado.
 * Una fila parcial (gasto con varios pagos, solo algunos en el rango) se marca solo si el rango incluye el último pago del mes.
 */
export function linesToMark(rows: readonly SplitRow[], amounts: Readonly<Record<string, Cents>>): string[] {
  return rows.filter((r) => (amounts[r.lineId] ?? r.amountCents) >= r.plannedCents && (!r.partial || r.coversLastDate)).map((r) => r.lineId);
}
