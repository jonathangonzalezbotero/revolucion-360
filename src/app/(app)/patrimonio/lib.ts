// Cálculos propios de Patrimonio (puros, con pruebas en tests/patrimonio-page.test.ts).
import type { Cents } from "@/lib/engine";

export type Point = { year: number; month: number; totalCents: Cents };
export type Row = { key: "accounts" | "investments" | "retirement" | "belongings" | "cards" | "debts"; cents: Cents };
export type Totals = {
  accountsCents: Cents; investedCents: Cents; retirementCents: Cents; belongingsCents: Cents; cardsCents: Cents; debtsCents: Cents;
};

/** "Lo que tienes" y "lo que debes": filas con monto > 0 (Cuentas y Tarjetas/Deudas siempre que haya algo) y su total. */
export function breakdown(t: Totals): { have: Row[]; owe: Row[]; haveCents: Cents; oweCents: Cents; totalCents: Cents } {
  const have: Row[] = ([
    { key: "accounts", cents: t.accountsCents }, { key: "investments", cents: t.investedCents },
    { key: "retirement", cents: t.retirementCents }, { key: "belongings", cents: t.belongingsCents },
  ] as Row[]).filter((r) => r.cents > 0);
  const owe: Row[] = ([{ key: "cards", cents: t.cardsCents }, { key: "debts", cents: t.debtsCents }] as Row[]).filter((r) => r.cents > 0);
  const haveCents = have.reduce((a, r) => a + r.cents, 0);
  const oweCents = owe.reduce((a, r) => a + r.cents, 0);
  return { have, owe, haveCents, oweCents, totalCents: haveCents - oweCents };
}

const ord = (p: { year: number; month: number }) => p.year * 12 + p.month;

/** Meses guardados + el mes actual (reemplaza si ya estaba), del más viejo al más nuevo, sin repetir y con tope. */
export function chartPoints(history: Point[], current: Point, max = 12): Point[] {
  const byMonth = new Map<number, Point>();
  for (const p of history) byMonth.set(ord(p), p);
  byMonth.set(ord(current), current);
  return [...byMonth.values()].sort((a, b) => ord(a) - ord(b)).slice(-max);
}

export type Chart = {
  line: string; area: string; lastX: number; lastY: number;
  dots: { x: number; y: number; month: number; year: number; totalCents: Cents; last: boolean }[];
};

/** Geometría del gráfico (viewBox W×H). Con menos de 2 puntos devuelve null: la pantalla muestra el texto, nunca un gráfico vacío. */
export function buildChart(points: Point[], W = 640, H = 220): Chart | null {
  if (points.length < 2) return null;
  const vals = points.map((p) => p.totalCents);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi === lo) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.12;
  lo -= pad; hi += pad;
  const n = points.length;
  const x = (i: number) => (n === 1 ? W / 2 : 16 + (i / (n - 1)) * (W - 32));
  const y = (v: number) => H - 8 - ((v - lo) / (hi - lo)) * (H - 20);
  const xy = points.map((p, i) => ({ x: +x(i).toFixed(1), y: +y(p.totalCents).toFixed(1) }));
  const line = xy.map((p) => `${p.x},${p.y}`).join(" ");
  const last = xy[n - 1];
  return {
    line, area: `${xy[0].x},${H} ${line} ${last.x},${H}`, lastX: last.x, lastY: last.y,
    dots: xy.map((p, i) => ({ ...p, month: points[i].month, year: points[i].year, totalCents: points[i].totalCents, last: i === n - 1 })),
  };
}

/** Cambio desde el último mes guardado: sube / baja / igual, o null si es el primer mes. */
export function changeTone(changeCents: Cents | null): "up" | "down" | "flat" | "first" {
  if (changeCents === null) return "first";
  return changeCents > 0 ? "up" : changeCents < 0 ? "down" : "flat";
}

/** Ahorrado en metas activas: con cuenta propia, el saldo de la cuenta; si no, la suma de aportes. */
export function savedInGoals(
  goals: { id: string; accountId: string | null; own: boolean }[], entries: { goalId: string; amountCents: Cents }[], balanceOf: (accountId: string) => Cents,
): Cents {
  return goals.reduce((sum, g) => {
    if (g.own && g.accountId) return sum + Math.max(0, balanceOf(g.accountId));
    return sum + entries.filter((e) => e.goalId === g.id).reduce((a, e) => a + e.amountCents, 0);
  }, 0);
}
