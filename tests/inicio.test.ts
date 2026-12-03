import { describe, expect, it } from "vitest";
import { dueToPay, firstName, goalProgress, incomeToday, isHiddenToday, monthProgress, nextAction, perDay, yearSeries } from "@/app/(app)/inicio/lib";
import type { MonthAvailable } from "@/lib/engine/habito";

const ok = (remainingCents: number, daysLeft: number): MonthAvailable => ({ state: "ok", remainingCents, daysLeft, budgetCents: remainingCents, spentCents: 0 });

describe("perDay", () => {
  it("AC1: $1,080 y 30 días = $36 por día", () => {
    expect(perDay(ok(108_000, 30))).toMatchObject({ state: "ok", perDayCents: 3_600 });
  });
  it("redondea hacia abajo a centavos", () => {
    expect(perDay(ok(1_000, 3))).toMatchObject({ perDayCents: 333 });
    expect(perDay(ok(0, 5))).toMatchObject({ perDayCents: 0 });
  });
  it("over: $0 por día y cuánto se pasó", () => {
    const a: MonthAvailable = { state: "over", overCents: 5_000, daysLeft: 10, budgetCents: 1, spentCents: 2, netBeforeCents: 0, netAfterCents: 0 };
    expect(perDay(a)).toEqual({ state: "over", perDayCents: 0, overCents: 5_000, daysLeft: 10 });
  });
  it("none: sin cifra", () => expect(perDay({ state: "none" })).toEqual({ state: "none" }));
});

const line = (id: string, kind: "income" | "expense", firstPayDate: string | null, name = id) =>
  ({ id, name, kind, year: 2026, frequency: "monthly" as const, firstPayDate });
const cell = (lineId: string, amountCents: number) => ({ lineId, month: 12, amountCents, manual: false });

describe("dueToPay", () => {
  const lines = [line("arriendo", "expense", "2026-01-01"), line("luz", "expense", "2026-01-15"), line("agua", "expense", "2026-01-20"), line("sin", "expense", null), line("sueldo", "income", "2026-01-01")];
  const cells = ["arriendo", "luz", "agua", "sin", "sueldo"].map((l) => cell(l, 100_00));
  it("AC2: lo que vence hoy o ya venció y no está pagado", () => {
    const r = dueToPay({ lines, cells, paid: new Set(), today: "2026-12-01" });
    expect(r.map((x) => x.lineId)).toEqual(["arriendo"]);
    const late = dueToPay({ lines, cells, paid: new Set(), today: "2026-12-16" });
    expect(late.map((x) => x.lineId)).toEqual(["luz", "arriendo"]);
  });
  it("no incluye pagadas, ingresos, sin fecha ni sin monto", () => {
    const r = dueToPay({ lines, cells: cells.filter((c) => c.lineId !== "luz"), paid: new Set(["arriendo:12"]), today: "2026-12-16" });
    expect(r).toEqual([]);
  });
});

describe("incomeToday", () => {
  it("ingresos con fecha de pago hoy", () => {
    const lines = [line("sueldo", "income", "2026-01-01", "Sueldo"), line("renta", "income", "2026-01-05"), line("arriendo", "expense", "2026-01-01")];
    const cells = [cell("sueldo", 3_200_00), cell("renta", 50_00), cell("arriendo", 1_800_00)];
    expect(incomeToday({ lines, cells, today: "2026-12-01" })).toEqual([{ lineId: "sueldo", name: "Sueldo", amountCents: 3_200_00 }]);
    expect(incomeToday({ lines, cells, today: "2026-12-02" })).toEqual([]);
  });
  it("quincenal: muestra el pago de hoy ($2,000), no el total del mes ($4,000)", () => {
    const lines = [{ ...line("sueldo", "income", "2026-12-04", "Sueldo"), frequency: "fortnightly" as const }];
    expect(incomeToday({ lines, cells: [cell("sueldo", 4_000_00)], today: "2026-12-18" })).toEqual([{ lineId: "sueldo", name: "Sueldo", amountCents: 2_000_00 }]);
  });
});

describe("Todavía no", () => {
  it("se esconde solo el día que se tocó", () => {
    expect(isHiddenToday("2026-12-01", "2026-12-01")).toBe(true);
    expect(isHiddenToday("2026-12-01", "2026-12-02")).toBe(false);
    expect(isHiddenToday(null, "2026-12-02")).toBe(false);
  });
});

describe("goalProgress", () => {
  it("AC3: meta sin monto no tiene porcentaje", () => {
    expect(goalProgress(0, 0)).toEqual({ hasTarget: false, percent: null });
  });
  it("meta con monto muestra el porcentaje", () => {
    expect(goalProgress(200_000, 0.7)).toEqual({ hasTarget: true, percent: 70 });
  });
});

describe("firstName", () => {
  it("usa solo el primer nombre", () => {
    expect(firstName("Jonathan Alexander Gonzalez Botero")).toBe("Jonathan");
    expect(firstName("  Ana ")).toBe("Ana");
    expect(firstName("")).toBe("");
    expect(firstName(null)).toBe("");
  });
});

describe("yearSeries (meses antes de empezar)", () => {
  const lines = [{ id: "s", kind: "income" as const }, { id: "a", kind: "expense" as const }];
  const cells = Array.from({ length: 12 }, (_, i) => [
    { lineId: "s", month: i + 1, amountCents: 1_000_00, manual: false },
    { lineId: "a", month: i + 1, amountCents: 400_00, manual: false },
  ]).flat();
  it("AC1: plan creado en diciembre -> ene-nov antes de empezar y el total es solo de diciembre", () => {
    const r = yearSeries(lines, cells, 12);
    expect(r.points.slice(0, 11).every((p) => p.before && !p.counted)).toBe(true);
    expect(r.points[11]).toMatchObject({ before: false, counted: true, net: 600_00 });
    expect(r.total).toEqual({ income: 1_000_00, expense: 400_00, net: 600_00 });
    expect(r.fromStart).toBe(true);
  });
  it("inicio en enero: todo cuenta", () => {
    const r = yearSeries(lines, cells, 1);
    expect(r.points.every((p) => p.counted && !p.before)).toBe(true);
    expect(r.total.net).toBe(7_200_00);
    expect(r.fromStart).toBe(false);
  });
  it("un mes anterior con celda a mano cuenta", () => {
    const c = cells.map((x) => (x.lineId === "a" && x.month === 6 ? { ...x, manual: true } : x));
    const r = yearSeries(lines, c, 12);
    expect(r.points[5]).toMatchObject({ before: false, counted: true });
    expect(r.total.net).toBe(1_200_00);
  });
});

describe("nextAction (Inicio mensual)", () => {
  const today = "2026-12-03";
  const due = (lineId: string, date: string) => ({ lineId, name: lineId, amountCents: 100_00, date });
  const inc = [{ lineId: "sueldo", name: "sueldo", amountCents: 900_00 }];
  const up = { name: "luz", date: "2026-12-15", amountCents: 50_00 };
  it("vencido gana a hoy y a ingreso, y el más viejo va primero", () => {
    const r = nextAction({ due: [due("hoy", today), due("tarde2", "2026-12-02"), due("tarde1", "2026-12-01")], income: inc, upcoming: up, today });
    expect(r).toMatchObject({ kind: "pay", when: "late", lineId: "tarde1" });
  });
  it("hoy gana a ingreso", () => {
    expect(nextAction({ due: [due("hoy", today)], income: inc, upcoming: up, today })).toMatchObject({ kind: "pay", when: "today", lineId: "hoy" });
  });
  it("ingreso cuando no hay pagos pendientes", () => {
    expect(nextAction({ due: [], income: inc, upcoming: up, today })).toMatchObject({ kind: "income", lineId: "sueldo" });
  });
  it("todo al día con lo próximo, o sin nada próximo", () => {
    expect(nextAction({ due: [], income: [], upcoming: up, today })).toEqual({ kind: "clear", next: up });
    expect(nextAction({ due: [], income: [], upcoming: null, today })).toEqual({ kind: "clear", next: null });
  });
});

describe("monthProgress", () => {
  it("falta y porcentaje", () => expect(monthProgress(504_300, 252_150)).toEqual({ leftCents: 252_150, percent: 50 }));
  it("nunca negativo ni sobre 100", () => expect(monthProgress(100, 300)).toEqual({ leftCents: 0, percent: 100 }));
  it("sin gasto planeado: nada que marcar", () => expect(monthProgress(0, 0)).toEqual({ leftCents: 0, percent: 100 }));
});
