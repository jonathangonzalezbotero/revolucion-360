import { describe, expect, it } from "vitest";
import { etapas, libertad } from "@/lib/engine";
import { arrival, buildChart, chartSpan, consumerDebt, coverageText, defaultContribution, pctText, rentsOf, sliderRange, yearlyPassive } from "@/app/(app)/libertad/lib";

const base = { expensesCents: 400_000, investedCents: 4_500_000, rentsMonthlyCents: 0, contributionCents: 80_000, returnBps: 600 };
const run = (o: Partial<typeof base> = {}) => libertad({ monthlyExpensesCents: 400_000, investedCents: 4_500_000, rentsMonthlyCents: 0, monthlyContributionCents: 80_000, returnBps: 600, ...o });

describe("libertad: año de llegada", () => {
  it("AC1: gastos $4,000, invertido $45,000, aporte $800 y 6 % dan ~49 años y número $1,200,000", () => {
    const l = run();
    expect(l.targetCents).toBe(120_000_000);
    const a = arrival(l.months, 2026);
    expect(a.kind).toBe("year");
    if (a.kind === "year") { expect(a.years).toBeGreaterThanOrEqual(48); expect(a.years).toBeLessThanOrEqual(50); expect(a.year).toBe(2026 + a.years); }
  });
  it("AC2: subir el rendimiento a 8 % adelanta el año", () => {
    const a6 = arrival(run().months, 2026), a8 = arrival(run({ returnBps: 800 }).months, 2026);
    expect(a6.kind === "year" && a8.kind === "year" && a8.year < a6.year).toBe(true);
  });
  it("sin llegada en 60 años y ya libre", () => {
    expect(arrival(null, 2026)).toEqual({ kind: "never" });
    expect(arrival(run({ investedCents: 200_000_000 }).months, 2026)).toEqual({ kind: "free" });
    expect(arrival(1, 2026)).toEqual({ kind: "year", year: 2027, years: 1 });
  });
});

describe("libertad: gráfico año a año", () => {
  it("el ingreso pasivo parte del 4 % de hoy y cruza los gastos en el año de llegada", () => {
    const l = run();
    const pas = yearlyPassive(base, 60);
    expect(pas[0]).toBe(l.passiveMonthlyCents);
    const hit = pas.findIndex((v) => v >= base.expensesCents);
    expect(hit).toBe(Math.ceil((l.months as number) / 12));
  });
  it("las rentas suman cada año", () => {
    expect(yearlyPassive({ ...base, rentsMonthlyCents: 20_000, contributionCents: 0, returnBps: 300 }, 2)).toEqual([35_000, 35_000, 35_000]);
  });
  it("tramo del gráfico entre 10 y 60 años; sin llegada, 40", () => {
    expect(chartSpan(0)).toBe(10); expect(chartSpan(null)).toBe(40); expect(chartSpan(24 * 12)).toBe(28); expect(chartSpan(80 * 12)).toBe(60);
  });
  it("nunca queda vacío: siempre hay línea de gastos y marca de llegada si llega", () => {
    const c = buildChart(base, run().months, 2026);
    expect(c.passive.split(" ").length).toBe(chartSpan(run().months) + 1);
    expect(c.expenses.split(" ").length).toBe(2);
    expect(c.hit).not.toBeNull();
    expect(buildChart(base, null, 2026).hit).toBeNull();
    expect(buildChart({ ...base, investedCents: 0, contributionCents: 0 }, null, 2026).passive).not.toBe("");
  });
});

describe("libertad: números por defecto", () => {
  it("aporte = ahorro planeado del mes; rentas = líneas pasivas", () => {
    expect(defaultContribution([{ category: { kind: "saving" }, plannedCents: 50_000 }, { category: { kind: "expense" }, plannedCents: 90_000 }, { category: { kind: "saving" }, plannedCents: 30_000 }])).toBe(80_000);
    expect(defaultContribution([])).toBe(0);
    expect(rentsOf([{ id: "a", plannedCents: 20_500 }, { id: "b", plannedCents: 99 }], new Set(["a"]))).toBe(20_500);
  });
  it("deudas de consumo suman tarjeta, BNPL y personal más las cuentas tarjeta; no una hipoteca", () => {
    expect(consumerDebt([{ kind: "card", balanceCents: 100 }, { kind: "bnpl", balanceCents: 50 }, { kind: "mortgage", balanceCents: 9_999 }, { kind: "personal", balanceCents: 10 }], 145_000)).toBe(145_160);
  });
  it("AC3: con fondo de 3 meses y una tarjeta con saldo, la etapa actual es Estabilidad", () => {
    const e = etapas({ emergencyFundCents: 1_200_000, basicMonthlyCents: 400_000, consumerDebtCents: consumerDebt([], 145_000), passiveMonthlyCents: 0, monthlyExpensesCents: 520_000 });
    expect(e.list[0].done).toBe(true);
    expect(e.current).toBe(2);
  });
  it("rango de deslizador siempre incluye el valor de hoy", () => {
    const r = sliderRange(1_500_000, 2000);
    expect(r.max).toBeGreaterThanOrEqual(15_000); expect(r.max % r.step).toBe(0);
    expect(sliderRange(0, 2000)).toEqual({ max: 2000, step: 100 });
  });
  it("porcentaje con la coma del idioma", () => {
    expect(pctText(6.5, "es")).toBe("6,5 %"); expect(pctText(6, "en")).toBe("6%");
  });
});

describe("libertad: cobertura de la cabecera", () => {
  it("con gastos en 0 muestra un guion aunque el motor dé 100 %", () => {
    expect(libertad({ monthlyExpensesCents: 0, investedCents: 4_500_000, rentsMonthlyCents: 0, monthlyContributionCents: 80_000, returnBps: 600 }).progress).toBe(1);
    expect(coverageText(0, 1)).toBe("—");
  });
  it("con gastos muestra el porcentaje", () => { expect(coverageText(400_000, 0.456)).toBe("46 %"); });
});

describe("libertad: volver lo pinta la barra superior", () => {
  it("AC3: la página no trae su propio enlace '‹ Patrimonio'", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/app/(app)/libertad/page.tsx", "utf8") + readFileSync("src/app/(app)/libertad/messages.ts", "utf8");
    expect(src).not.toContain("‹");
    expect(src).not.toContain('href="/patrimonio"');
  });
});
