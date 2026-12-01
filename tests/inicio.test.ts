import { describe, expect, it } from "vitest";
import { dueToPay, incomeToday, isHiddenToday, perDay } from "@/app/(app)/inicio/lib";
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
