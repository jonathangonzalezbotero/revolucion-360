import { describe, expect, it } from "vitest";
import { incomePaymentCents, linesToMark, paymentShares, proposeSplit, totals, untilNextIncome } from "@/app/(app)/dia-de-pago/lib";

const line = (id: string, name: string, kind: "income" | "expense", categoryId: string, firstPayDate: string | null) =>
  ({ id, name, kind, categoryId, year: 2026, frequency: "monthly" as const, firstPayDate });
const cats = [{ id: "ci", kind: "income" }, { id: "ce", kind: "expense" }, { id: "cg", kind: "goal" }];
const cell = (lineId: string, amount: number) => ({ lineId, month: 12, amountCents: amount * 100, manual: false });
const base = {
  incomeLineId: "sueldo", categories: cats, paid: new Set<string>(), today: "2026-12-01",
};
const L = [
  line("sueldo", "Sueldo", "income", "ci", "2026-12-01"),
  line("arriendo", "Arriendo", "expense", "ce", "2026-12-04"),
  line("colombia", "Ir a Colombia", "expense", "cg", null),
];
const C = [cell("sueldo", 3200), cell("arriendo", 1800), cell("colombia", 300)];

describe("proposeSplit", () => {
  it("AC1: $3,200 con arriendo $1,800 en 3 días y aporte $300 → 1,800 + 300 y día a día $1,100", () => {
    const s = proposeSplit({ ...base, lines: L, cells: C })!;
    expect(s.rows.map((r) => [r.lineId, r.amountCents])).toEqual([["arriendo", 180_000], ["colombia", 30_000]]);
    expect(s.dayCents).toBe(110_000);
    expect(s.shortCents).toBe(0);
  });
  it("ordena gastos por fecha antes que los aportes", () => {
    const s = proposeSplit({ ...base, lines: [...L, line("luz", "Luz", "expense", "ce", "2026-12-02")], cells: [...C, cell("luz", 50)] })!;
    expect(s.rows.map((r) => r.lineId)).toEqual(["luz", "arriendo", "colombia"]);
  });
  it("AC3: un gasto que vence después del próximo ingreso no aparece", () => {
    const lines = [...L, line("sueldo2", "Bono", "income", "ci", "2026-12-03")];
    expect(untilNextIncome({ lines, today: "2026-12-01" })).toBe("2026-12-02");
    const s = proposeSplit({ ...base, lines, cells: [...C, cell("sueldo2", 100)] })!;
    expect(s.rows.map((r) => r.lineId)).toEqual(["colombia"]);
  });
  it("sin próximo ingreso el rango llega al fin de mes", () => {
    expect(untilNextIncome({ lines: L, today: "2026-12-01" })).toBe("2026-12-31");
  });
  it("no incluye gastos ya pagados, vencidos antes de hoy ni sin fecha", () => {
    const lines = [...L, line("viejo", "Viejo", "expense", "ce", "2026-12-01"), line("sinfecha", "Sin fecha", "expense", "ce", null)];
    const cells = [...C, cell("viejo", 10), cell("sinfecha", 10)];
    const s = proposeSplit({ ...base, today: "2026-12-02", lines, cells, paid: new Set(["arriendo:12"]) })!;
    expect(s.rows.map((r) => r.lineId)).toEqual(["colombia"]);
  });
  it("AC4: si los gastos superan el ingreso, propone en orden 1 → 2 y avisa cuánto falta", () => {
    const cells = [cell("sueldo", 1500), cell("arriendo", 1800), cell("colombia", 300)];
    const s = proposeSplit({ ...base, lines: L, cells })!;
    expect(s.rows.map((r) => r.amountCents)).toEqual([150_000, 0]);
    expect(s.dayCents).toBe(0);
    expect(s.shortCents).toBe(60_000);
  });
  it("gasto alcanza pero no el aporte: aporte parcial", () => {
    const s = proposeSplit({ ...base, lines: L, cells: [cell("sueldo", 2000), cell("arriendo", 1800), cell("colombia", 300)] })!;
    expect(s.rows.map((r) => r.amountCents)).toEqual([180_000, 20_000]);
    expect(s.shortCents).toBe(10_000);
  });
  it("sin ingreso en el mes o línea inválida devuelve null", () => {
    expect(proposeSplit({ ...base, lines: L, cells: [] })).toBeNull();
    expect(proposeSplit({ ...base, incomeLineId: "arriendo", lines: L, cells: C })).toBeNull();
  });
});

describe("totales y confirmación", () => {
  const s = proposeSplit({ ...base, lines: L, cells: C })!;
  it("AC2: bajar el aporte a $200 deja $100 sin repartir y no marca esa línea", () => {
    const amounts = { arriendo: 180_000, colombia: 20_000 };
    expect(totals(s.incomeCents, [180_000, 20_000, s.dayCents])).toEqual({ splitCents: 310_000, leftCents: 10_000 });
    expect(linesToMark(s.rows, amounts)).toEqual(["arriendo"]);
  });
  it("igual o mayor a lo planeado se marca; pasarse da negativo", () => {
    expect(linesToMark(s.rows, { arriendo: 180_000, colombia: 40_000 })).toEqual(["arriendo", "colombia"]);
    expect(totals(100, [150]).leftCents).toBe(-50);
  });
});

describe("B1: el ingreso es el pago de hoy, no el del mes", () => {
  const pay = (frequency: "weekly" | "fortnightly" | "monthly", firstPayDate: string, monthCents: number, today: string) =>
    incomePaymentCents({ frequency, firstPayDate, monthCents, today });
  it("mensual: todo el mes", () => expect(pay("monthly", "2026-12-01", 320_000, "2026-12-01")).toBe(320_000));
  it("quincenal: $4,000 del mes = $2,000 por pago", () => {
    expect(pay("fortnightly", "2026-12-04", 400_000, "2026-12-04")).toBe(200_000);
    expect(pay("fortnightly", "2026-12-04", 400_000, "2026-12-18")).toBe(200_000);
  });
  it("semanal: 5 pagos en el mes, el último se lleva el resto", () => {
    expect(paymentShares(100_001, 5)).toEqual([20_000, 20_000, 20_000, 20_000, 20_001]);
    expect(pay("weekly", "2026-12-01", 100_001, "2026-12-01")).toBe(20_000);
    expect(pay("weekly", "2026-12-01", 100_001, "2026-12-29")).toBe(20_001);
  });
  it("mes de 3 pagos quincenales: el resto va al último", () => {
    expect(paymentShares(100_000, 3)).toEqual([33_333, 33_333, 33_334]);
    expect(pay("fortnightly", "2026-12-01", 100_000, "2026-12-29")).toBe(33_334);
    expect(pay("fortnightly", "2026-12-01", 100_000, "2026-12-01")).toBe(33_333);
  });
  it("sin fecha o antes del primer pago del mes: null", () => {
    expect(pay("monthly", "2026-12-10", 100, "2026-12-01")).toBeNull();
    expect(incomePaymentCents({ frequency: "monthly", firstPayDate: null, monthCents: 100, today: "2026-12-01" })).toBeNull();
  });
  it("proposeSplit con sueldo quincenal reparte el pago, no el mes", () => {
    const lines = [{ ...line("sueldo", "Sueldo", "income", "ci", "2026-12-04"), frequency: "fortnightly" as const }, line("colombia", "Ir a Colombia", "expense", "cg", null)];
    const s = proposeSplit({ ...base, today: "2026-12-04", lines, cells: [cell("sueldo", 4000), cell("colombia", 300)] })!;
    expect(s.incomeCents).toBe(200_000);
    expect(s.dayCents).toBe(170_000);
  });
});

describe("I1: gasto cubierto en parte", () => {
  const weekly = { ...line("super", "Súper", "expense", "ce", "2026-12-04"), frequency: "weekly" as const };
  const lines = [line("sueldo", "Sueldo", "income", "ci", "2026-12-01"), line("sueldo2", "Bono", "income", "ci", "2026-12-06"), weekly];
  const cells = [cell("sueldo", 3200), cell("sueldo2", 10), cell("super", 400)];
  it("entra solo con los pagos del rango y queda marcado como parcial", () => {
    const s = proposeSplit({ ...base, lines, cells })!;
    const r = s.rows[0];
    expect(r.partial).toBe(true);
    expect(r.coversLastDate).toBe(false);
    expect(r.plannedCents).toBe(10_000);
    expect(linesToMark(s.rows, { super: 10_000 })).toEqual([]);
  });
  it("si el rango llega al último pago del mes, sí se marca", () => {
    const s = proposeSplit({ ...base, today: "2026-12-12", lines: lines.filter((l) => l.id !== "sueldo2"), cells })!;
    const r = s.rows[0];
    expect(r.partial).toBe(true);
    expect(r.coversLastDate).toBe(true);
    expect(r.plannedCents).toBe(20_000);
    expect(linesToMark(s.rows, { super: 20_000 })).toEqual(["super"]);
  });
});
