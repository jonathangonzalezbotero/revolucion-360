// Cálculos propios de Flujo de caja (puros, con pruebas en tests/flujo.test.ts).
import type { Cents } from "@/lib/engine";

export type CardKey = "plan" | "movimientos" | "proyeccion" | "analisis" | "cierre" | "dia-de-pago";
type State = "on" | "soon" | "off";
export type Totals = { income: Cents; expense: Cents; net: Cents };

/** Flujo de caja del mes: lo real (entró − salió) si ya hay movimiento; si no, lo que dice el plan. Con signo. */
export function monthFlow(plan: Totals, real: Totals): { cents: Cents; basis: "real" | "plan"; planCents: Cents } {
  const hasReal = real.income !== 0 || real.expense !== 0;
  return { cents: hasReal ? real.income - real.expense : plan.income - plan.expense, basis: hasReal ? "real" : "plan", planCents: plan.income - plan.expense };
}

export const flowTone = (cents: Cents): "up" | "down" | "flat" => (cents > 0 ? "up" : cents < 0 ? "down" : "flat");

/** "Puedes gastar $X por día": lo que queda del día a día entre los días que faltan (hacia abajo a centavos); en "over", $0. Sin cifra: null. */
export function perDayCents(a: { state: "none" } | { state: "ok"; remainingCents: Cents; daysLeft: number } | { state: "over" }): Cents | null {
  if (a.state === "none") return null;
  if (a.state === "over") return 0;
  return Math.max(0, Math.floor(a.remainingCents / Math.max(1, a.daysLeft)));
}

/** Movimientos: "N este mes" y, si hay, "· M por revisar". */
export function movementsLine(n: number, review: number): { key: "none" | "count" | "review"; n: number; review: number } {
  if (n <= 0 && review <= 0) return { key: "none", n: 0, review: 0 };
  return { key: review > 0 ? "review" : "count", n, review };
}

/** Cierre de mes: el mes que toca cerrar o "al día" si no hay ninguno. */
export function closeLine(target: { month: number; overdue: boolean } | null): { key: "due" | "late" | "done"; month: number } {
  if (!target) return { key: "done", month: 0 };
  return { key: target.overdue ? "late" : "due", month: target.month };
}

/** Qué tarjetas salen y en qué estado, en orden. "off" se oculta; "soon" sale atenuada; Día de pago solo con ingreso hoy. */
export function cards(menu: { plan: State; movimientos: State; proyeccion: State; analisis: State; cierre: State }, payday: boolean): { key: CardKey; state: "on" | "soon" }[] {
  const out: { key: CardKey; state: "on" | "soon" }[] = [];
  const add = (key: CardKey, st: State) => { if (st !== "off") out.push({ key, state: st === "soon" ? "soon" : "on" }); };
  add("plan", menu.plan);
  add("movimientos", menu.movimientos);
  add("proyeccion", menu.proyeccion);
  add("analisis", menu.analisis);
  add("cierre", menu.cierre);
  if (payday) add("dia-de-pago", menu.plan);
  return out;
}

/** Flujo del año desde un mes (1-12) hasta diciembre: suma el neto de los meses >= from. */
export function flowFromMonth(months: { net: Cents }[], from: number): Cents {
  return months.reduce((a, m, i) => (i + 1 >= from ? a + m.net : a), 0);
}
