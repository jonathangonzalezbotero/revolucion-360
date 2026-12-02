import { cellMap, cellOf, payDatesInMonth, type Cents, type ISODate, type PlanCell, type PlanLine } from "@/lib/engine";
import { incomePaymentCents } from "../dia-de-pago/lib";
import { flowFrom, isBeforeStart } from "../plan/lib";
import type { MonthAvailable } from "@/lib/engine/habito";

export type PerDay =
  | { state: "none" }
  | { state: "ok"; perDayCents: Cents; remainingCents: Cents; daysLeft: number }
  | { state: "over"; perDayCents: 0; overCents: Cents; daysLeft: number };

/** "Puedes gastar $X por día": lo que queda para el día a día entre los días que faltan (hacia abajo a centavos). Nunca negativo. */
export function perDay(a: MonthAvailable): PerDay {
  if (a.state === "none") return { state: "none" };
  const days = Math.max(1, a.daysLeft);
  if (a.state === "over") return { state: "over", perDayCents: 0, overCents: a.overCents, daysLeft: a.daysLeft };
  return { state: "ok", perDayCents: Math.max(0, Math.floor(a.remainingCents / days)), remainingCents: a.remainingCents, daysLeft: a.daysLeft };
}

type LineLite = Pick<PlanLine, "id" | "name" | "kind" | "year" | "frequency" | "firstPayDate">;
export type DueLine = { lineId: string; name: string; amountCents: Cents; date: ISODate };

const ymd = (d: ISODate) => ({ y: +d.slice(0, 4), m: +d.slice(5, 7) });

/**
 * Líneas de gasto "por pagar hoy": con fecha de pago hoy o ya vencida este mes, sin marca de pagado y con monto en el mes.
 * Una línea sin fecha de pago no se pregunta (no se sabe cuándo vence). `paid` = "lineId:mes".
 * Con varias fechas en el mes se toma la última que ya llegó.
 */
export function dueToPay(o: { lines: readonly LineLite[]; cells: PlanCell[]; paid: ReadonlySet<string>; today: ISODate }): DueLine[] {
  const { y, m } = ymd(o.today);
  const map = cellMap(o.cells);
  const out: DueLine[] = [];
  for (const l of o.lines) {
    if (l.kind !== "expense" || l.year !== y || !l.firstPayDate || o.paid.has(`${l.id}:${m}`)) continue;
    const amount = cellOf(map, l.id, m);
    if (amount <= 0) continue;
    const past = payDatesInMonth(l.frequency, l.firstPayDate, y, m).filter((d) => d <= o.today);
    if (!past.length) continue;
    out.push({ lineId: l.id, name: l.name, amountCents: amount, date: past[past.length - 1] });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
}

export type IncomeToday = { lineId: string; name: string; amountCents: Cents };

/** Líneas de ingreso del plan cuya fecha de pago es hoy: "Te llegó <nombre>" con el pago de hoy, no el total del mes. */
export function incomeToday(o: { lines: readonly LineLite[]; cells: PlanCell[]; today: ISODate }): IncomeToday[] {
  const { y, m } = ymd(o.today);
  const map = cellMap(o.cells);
  const out: IncomeToday[] = [];
  for (const l of o.lines) {
    if (l.kind !== "income" || l.year !== y || !l.firstPayDate) continue;
    if (!payDatesInMonth(l.frequency, l.firstPayDate, y, m).includes(o.today)) continue;
    const amount = incomePaymentCents({ frequency: l.frequency, firstPayDate: l.firstPayDate, monthCents: cellOf(map, l.id, m), today: o.today });
    if (!amount || amount <= 0) continue;
    out.push({ lineId: l.id, name: l.name, amountCents: amount });
  }
  return out;
}

/** Clave de "Todavía no": se esconde solo hoy; mañana la fecha ya no coincide y vuelve. */
export const hideKey = (lineId: string) => `inicio-no:${lineId}`;
export const isHiddenToday = (stored: string | null, today: ISODate) => stored === today;

/** Solo el primer nombre: "Jonathan Alexander Gonzalez Botero" -> "Jonathan". */
export const firstName = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] ?? "";

/** Meta con o sin monto: sin monto (0) no hay porcentaje ni barra ni "de $0". */
export function goalProgress(targetCents: Cents, progress: number): { hasTarget: boolean; percent: number | null } {
  if (!(targetCents > 0)) return { hasTarget: false, percent: null };
  return { hasTarget: true, percent: Math.round(progress * 100) };
}

export type YearPoint = { month: number; income: Cents; expense: Cents; net: Cents; counted: boolean; before: boolean };
export type YearSeries = { points: YearPoint[]; total: { income: Cents; expense: Cents; net: Cents }; startMonth: number; fromStart: boolean };

/**
 * Serie del gráfico del año con la regla de "meses antes de empezar" del Plan anual: los meses anteriores al inicio del plan
 * (y sin nada escrito a mano) salen con `before` y NO suman al total. `fromStart` = el año no arranca en enero.
 */
export function yearSeries(lines: Pick<PlanLine, "id" | "kind">[], cells: PlanCell[], startMonth: number): YearSeries {
  const f = flowFrom(lines, cells, startMonth);
  const points = f.months.map((x, i) => ({ month: i + 1, income: x.income, expense: x.expense, net: x.net, counted: x.counted, before: isBeforeStart(i + 1, startMonth, f.counted) }));
  return { points, total: f.total, startMonth, fromStart: startMonth > 1 };
}
