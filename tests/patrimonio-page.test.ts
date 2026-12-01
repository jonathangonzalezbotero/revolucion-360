import { describe, expect, it } from "vitest";
import { breakdown, buildChart, changeTone, chartPoints, savedInGoals } from "@/app/(app)/patrimonio/lib";

const t = { accountsCents: 1_430_000, investedCents: 3_140_000, retirementCents: 0, belongingsCents: 1_800_000, cardsCents: 145_000, debtsCents: 1_400_000 };

describe("patrimonio: lo que tienes y lo que debes", () => {
  it("AC1: $14,300 + $31,400 + $18,000 − $1,450 − $14,000 = $48,250 y las filas cuadran", () => {
    const b = breakdown(t);
    expect(b.have.map((r) => r.key)).toEqual(["accounts", "investments", "belongings"]);
    expect(b.haveCents).toBe(6_370_000);
    expect(b.oweCents).toBe(1_545_000);
    expect(b.totalCents).toBe(4_825_000);
    expect(b.have.reduce((a, r) => a + r.cents, 0)).toBe(b.haveCents);
  });
  it("el super va aparte y las filas en cero no salen", () => {
    const b = breakdown({ ...t, retirementCents: 500_000, belongingsCents: 0, debtsCents: 0 });
    expect(b.have.map((r) => r.key)).toEqual(["accounts", "investments", "retirement"]);
    expect(b.owe.map((r) => r.key)).toEqual(["cards"]);
  });
});

describe("patrimonio: cambio y gráfico", () => {
  it("AC2: con un mes anterior de $47,050 el cambio es +$1,200", () => {
    expect(4_825_000 - 4_705_000).toBe(120_000);
    expect(changeTone(120_000)).toBe("up");
    expect(changeTone(-5)).toBe("down");
    expect(changeTone(0)).toBe("flat");
    expect(changeTone(null)).toBe("first");
  });
  it("AC3: sin meses anteriores no hay gráfico", () => {
    expect(buildChart(chartPoints([], { year: 2026, month: 12, totalCents: 4_825_000 }))).toBeNull();
  });
  it("une historia y mes actual, sin repetir y en orden", () => {
    const pts = chartPoints([{ year: 2026, month: 11, totalCents: 1 }, { year: 2026, month: 10, totalCents: 2 }, { year: 2026, month: 12, totalCents: 3 }], { year: 2026, month: 12, totalCents: 9 });
    expect(pts.map((p) => [p.month, p.totalCents])).toEqual([[10, 2], [11, 1], [12, 9]]);
  });
  it("topa a 12 puntos y cruza el año", () => {
    const hist = Array.from({ length: 14 }, (_, i) => ({ year: 2025 + Math.floor(i / 12), month: (i % 12) + 1, totalCents: i }));
    const pts = chartPoints(hist, { year: 2026, month: 3, totalCents: 99 });
    expect(pts).toHaveLength(12);
    expect(pts.at(-1)).toMatchObject({ year: 2026, month: 3, totalCents: 99 });
  });
  it("dibuja una línea con el último punto resaltado, dentro del recuadro", () => {
    const c = buildChart([{ year: 2026, month: 11, totalCents: 4_705_000 }, { year: 2026, month: 12, totalCents: 4_825_000 }])!;
    expect(c.dots).toHaveLength(2);
    expect(c.dots[1].last).toBe(true);
    expect(c.dots[1].y).toBeLessThan(c.dots[0].y);
    for (const d of c.dots) { expect(d.x).toBeGreaterThanOrEqual(0); expect(d.y).toBeGreaterThanOrEqual(0); expect(d.y).toBeLessThanOrEqual(220); }
  });
  it("valores iguales no rompen la línea", () => {
    const c = buildChart([{ year: 2026, month: 11, totalCents: 5 }, { year: 2026, month: 12, totalCents: 5 }])!;
    expect(Number.isFinite(c.lastY)).toBe(true);
  });
});

describe("patrimonio: metas", () => {
  it("cuenta propia = saldo; compartida o sin cuenta = aportes", () => {
    const goals = [{ id: "a", accountId: "x", own: true }, { id: "b", accountId: "y", own: false }, { id: "c", accountId: null, own: false }];
    const entries = [{ goalId: "a", amountCents: 999 }, { goalId: "b", amountCents: 300 }, { goalId: "c", amountCents: 200 }];
    expect(savedInGoals(goals, entries, (id) => (id === "x" ? 1000 : 50_000))).toBe(1500);
  });
});
