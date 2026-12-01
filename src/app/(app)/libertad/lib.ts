// Cálculos propios de Libertad financiera (puros, con pruebas en tests/libertad-page.test.ts). El motor está en @/lib/engine.
import { LIBERTAD_DEFAULTS, type Cents } from "@/lib/engine";

/** Aporte mensual por defecto: lo planeado este mes en categorías de ahorro e inversión. */
export function defaultContribution(groups: { category: { kind: string }; plannedCents: Cents }[]): Cents {
  return groups.filter((g) => g.category.kind === "saving").reduce((a, g) => a + Math.max(0, g.plannedCents), 0);
}

/** Rentas del mes: líneas del plan marcadas como ingreso pasivo. */
export function rentsOf(lines: { id: string; plannedCents: Cents }[], passiveIds: Set<string>): Cents {
  return lines.filter((l) => passiveIds.has(l.id)).reduce((a, l) => a + Math.max(0, l.plannedCents), 0);
}

export type Arrival = { kind: "free" } | { kind: "never" } | { kind: "year"; year: number; years: number };

/** Año de llegada a partir de los meses del motor: se redondea hacia arriba al año en que ya se cumple. */
export function arrival(months: number | null, startYear: number): Arrival {
  if (months === null) return { kind: "never" };
  if (months <= 0) return { kind: "free" };
  const years = Math.ceil(months / 12);
  return { kind: "year", year: startYear + years, years };
}

export type ProjectionInput = {
  expensesCents: Cents; investedCents: Cents; rentsMonthlyCents: Cents; contributionCents: Cents;
  returnBps: number; inflationBps?: number; withdrawalBps?: number;
};

/** Ingreso pasivo al mes al final de cada año (0..years), en plata de hoy, con la misma matemática del motor. */
export function yearlyPassive(i: ProjectionInput, years: number): Cents[] {
  const inflation = i.inflationBps ?? LIBERTAD_DEFAULTS.inflationBps;
  const withdrawal = i.withdrawalBps ?? LIBERTAD_DEFAULTS.withdrawalBps;
  const real = (1 + i.returnBps / 10_000) / (1 + inflation / 10_000) - 1;
  const monthly = Math.pow(1 + real, 1 / 12) - 1;
  const rents = Math.max(0, i.rentsMonthlyCents);
  let v = Math.max(0, i.investedCents);
  const out: Cents[] = [];
  for (let y = 0; y <= years; y++) {
    out.push(Math.round((v * withdrawal) / 10_000 / 12) + rents);
    for (let m = 0; m < 12; m++) v = v * (1 + monthly) + Math.max(0, i.contributionCents);
  }
  return out;
}

export type LibertadChart = {
  passive: string; expenses: string; hit: { x: number; y: number } | null;
  startYear: number; endYear: number; dots: { year: number; passiveCents: Cents }[];
};

/** Años que muestra el gráfico: hasta la llegada + 4, entre 10 y 60. Sin llegada, 40. */
export function chartSpan(months: number | null): number {
  const to = months === null ? 40 : Math.ceil(months / 12) + 4;
  return Math.min(60, Math.max(10, to));
}

/** Geometría del gráfico (viewBox W×H): ingresos pasivos vs gastos por año. Siempre hay línea de gastos, nunca queda vacío. */
export function buildChart(i: ProjectionInput, months: number | null, startYear: number, W = 560, H = 200): LibertadChart {
  const span = chartSpan(months);
  const pas = yearlyPassive(i, span);
  const top = Math.max(i.expensesCents * 1.25, pas[span] ?? 0, 1);
  const x = (n: number) => +((n / span) * (W - 16) + 8).toFixed(1);
  const y = (v: number) => +(H - 8 - (Math.min(v, top) / top) * (H - 20)).toFixed(1);
  const hitYears = months === null ? null : Math.ceil(months / 12);
  return {
    passive: pas.map((v, n) => `${x(n)},${y(v)}`).join(" "),
    expenses: `${x(0)},${y(i.expensesCents)} ${x(span)},${y(i.expensesCents)}`,
    hit: hitYears !== null && hitYears <= span && months !== 0 ? { x: x(hitYears), y: y(i.expensesCents) } : null,
    startYear, endYear: startYear + span,
    dots: pas.map((v, n) => ({ year: startYear + n, passiveCents: v })).filter((_, n) => n % Math.max(1, Math.ceil(span / 6)) === 0 || n === span),
  };
}

/** Cobertura de la cabecera: "—" si no hay gastos (el motor da 100 % sin gastos, pero no hay nada que cubrir). */
export function coverageText(expensesCents: Cents, progress: number): string {
  return expensesCents <= 0 ? "—" : `${Math.round(progress * 100)} %`;
}

/** Máximo y paso (en unidades de moneda) de un deslizador, para que el valor de hoy siempre quepa. */
export function sliderRange(valueCents: Cents, minMax: number): { max: number; step: number } {
  const units = Math.max(0, Math.round(valueCents / 100));
  const want = Math.max(minMax, units * 2);
  const step = Math.max(1, Math.pow(10, Math.floor(Math.log10(want)) - 1));
  return { max: Math.ceil(want / step) * step, step };
}

/** Texto de porcentaje con coma en español: 6,5 % */
export function pctText(n: number, locale: "es" | "en"): string {
  const t = String(Math.round(n * 10) / 10);
  return locale === "es" ? `${t.replace(".", ",")} %` : `${t}%`;
}

/** Saldo de deudas de consumo (tarjeta, compra ahora paga después, préstamo personal) + saldo de cuentas tarjeta. */
export function consumerDebt(debts: { kind: string; balanceCents: Cents }[], cardsCents: Cents): Cents {
  const kinds = new Set(["card", "bnpl", "personal"]);
  return debts.filter((d) => kinds.has(d.kind)).reduce((a, d) => a + Math.max(0, d.balanceCents), 0) + Math.max(0, cardsCents);
}
