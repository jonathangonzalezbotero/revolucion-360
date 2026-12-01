// Patrimonio, metas con cuenta y libertad financiera (decidido 1 dic 2026).
import { describe, expect, it } from "vitest";
import { accountSplit, goalSaved, libertad, patrimonio, type AccountLite } from "@/lib/engine";

const acc = (id: string, kind: AccountLite["kind"], balanceCents: number, inNetworth = true): AccountLite =>
  ({ id, kind, balanceCents, balanceDate: "2026-12-01", inNetworth, inForecast: true });

describe("patrimonio", () => {
  it("cuentas + inversiones + bienes − tarjetas − deudas; la empresa queda fuera", () => {
    const p = patrimonio({
      accounts: [acc("a", "bank", 1_430_000), acc("c", "card", -145_000), acc("e", "business", 9_000_000, false)],
      investments: [{ valueCents: 2_640_000, retirement: false }, { valueCents: 500_000, retirement: true }],
      assets: [{ valueCents: 1_800_000 }],
      debts: [{ balanceCents: 1_400_000 }],
    });
    expect(p.haveCents).toBe(1_430_000 + 3_140_000 + 1_800_000);
    expect(p.oweCents).toBe(145_000 + 1_400_000);
    expect(p.totalCents).toBe(6_370_000 - 1_545_000);
    expect(p.retirementCents).toBe(500_000);
  });

  it("sin nada: cero, nunca negativo por valores raros", () => {
    const p = patrimonio({ accounts: [], investments: [{ valueCents: -5, retirement: false }], assets: [], debts: [{ balanceCents: -100 }] });
    expect(p.totalCents).toBe(0);
  });
});

describe("metas y cuentas", () => {
  it("con cuenta propia lo ahorrado es el saldo de la cuenta; si no, los aportes", () => {
    expect(goalSaved({ kind: "own", accountBalanceCents: 200_000 })).toBe(200_000);
    expect(goalSaved({ kind: "own", accountBalanceCents: -50 })).toBe(0);
    expect(goalSaved({ kind: "shared", entries: [10_000, 20_000, -5_000] })).toBe(25_000);
    expect(goalSaved({ kind: "none", entries: [] })).toBe(0);
  });

  it("cuenta compartida: apartado por meta y lo libre", () => {
    const s = accountSplit(400_000, [{ id: "fondo", savedCents: 200_000 }, { id: "col", savedCents: 80_000 }]);
    expect(s.freeCents).toBe(120_000);
    expect(s.overCents).toBe(0);
    expect(accountSplit(100_000, [{ id: "x", savedCents: 150_000 }])).toMatchObject({ freeCents: 0, overCents: 50_000 });
  });
});

describe("libertad financiera", () => {
  it("meta = gastos del año / 4 %, menos lo que ya cubren las rentas", () => {
    const l = libertad({ monthlyExpensesCents: 520_000, investedCents: 0, monthlyContributionCents: 0 });
    expect(l.targetCents).toBe(520_000 * 12 * 25);
    const r = libertad({ monthlyExpensesCents: 520_000, rentsMonthlyCents: 120_000, investedCents: 0, monthlyContributionCents: 0 });
    expect(r.targetCents).toBe(400_000 * 12 * 25);
  });

  it("ingresos pasivos de hoy y avance", () => {
    const l = libertad({ monthlyExpensesCents: 520_000, investedCents: 3_000_000, rentsMonthlyCents: 0, monthlyContributionCents: 0 });
    expect(l.passiveMonthlyCents).toBe(10_000); // 4 % de $30,000 al año = $100 al mes
    expect(l.progress).toBeCloseTo(10_000 / 520_000);
    expect(l.reached).toBe(false);
  });

  it("ya libre: cero meses", () => {
    const l = libertad({ monthlyExpensesCents: 100_000, investedCents: 50_000_000, monthlyContributionCents: 0 });
    expect(l.reached).toBe(true);
    expect(l.months).toBe(0);
  });

  it("sin aportes ni rendimiento real no llega nunca", () => {
    const l = libertad({ monthlyExpensesCents: 100_000, investedCents: 0, monthlyContributionCents: 0, returnBps: 300, inflationBps: 300 });
    expect(l.months).toBeNull();
  });

  it("sin rendimiento real: meses = meta / aporte", () => {
    // $1,000 al mes de gastos → meta $300,000; aportando $1,000 al mes sin rendimiento real = 300 meses
    const l = libertad({ monthlyExpensesCents: 100_000, investedCents: 0, monthlyContributionCents: 100_000, returnBps: 300, inflationBps: 300 });
    expect(l.months).toBe(300);
  });

  it("más rendimiento o más aporte llega antes; el super adelanta la fecha", () => {
    const base = { monthlyExpensesCents: 520_000, investedCents: 3_000_000, monthlyContributionCents: 150_000, retirementCents: 6_000_000 };
    const a = libertad(base), b = libertad({ ...base, returnBps: 800 }), c = libertad({ ...base, monthlyContributionCents: 300_000 });
    expect(a.months).not.toBeNull();
    expect(b.months!).toBeLessThan(a.months!);
    expect(c.months!).toBeLessThan(a.months!);
    expect(a.monthsWithRetirement!).toBeLessThan(a.months!);
  });
});

import { etapas } from "@/lib/engine";
describe("etapas de la libertad financiera", () => {
  const base = { emergencyFundCents: 0, basicMonthlyCents: 310_000, consumerDebtCents: 145_000, passiveMonthlyCents: 15_000, monthlyExpensesCents: 400_000 };
  it("empieza en Seguridad con el avance del fondo", () => {
    const e = etapas({ ...base, emergencyFundCents: 200_000 });
    expect(e.current).toBe(1);
    expect(e.list[0].progress).toBeCloseTo(200_000 / 930_000);
  });
  it("con fondo de 3 meses y deuda de tarjeta queda en Estabilidad", () => {
    expect(etapas({ ...base, emergencyFundCents: 930_000 }).current).toBe(2);
  });
  it("una etapa no cuenta si falta una anterior", () => {
    const e = etapas({ ...base, emergencyFundCents: 0, consumerDebtCents: 0 });
    expect(e.list[1].done).toBe(false);
    expect(e.current).toBe(1);
  });
  it("todo cubierto: 5", () => {
    expect(etapas({ emergencyFundCents: 1_000_000, basicMonthlyCents: 300_000, consumerDebtCents: 0, passiveMonthlyCents: 500_000, monthlyExpensesCents: 400_000 }).current).toBe(5);
  });
});

import { LIBERTAD_DEFAULTS, withoutDuplicateCards } from "@/lib/engine";
describe("tarjetas y rendimiento por defecto", () => {
  it("con tarjeta en Cuentas, la deuda tipo tarjeta no se resta otra vez", () => {
    const d = [{ kind: "card", balanceCents: 145_000 }, { kind: "loan", balanceCents: 1_400_000 }];
    expect(withoutDuplicateCards(d, true).map((x) => x.kind)).toEqual(["loan"]);
    expect(withoutDuplicateCards(d, false)).toHaveLength(2);
  });
  it("por defecto 7 % con 3 % de inflación (~4 % real) llega antes que 6 %", () => {
    expect(LIBERTAD_DEFAULTS.returnBps).toBe(700);
    const i = { monthlyExpensesCents: 400_000, investedCents: 4_500_000, monthlyContributionCents: 80_000 };
    expect(libertad(i).months!).toBeLessThan(libertad({ ...i, returnBps: 600 }).months!);
  });
});
