import { describe, expect, it } from "vitest";
import { SM, abonoDay, allSame, dayToDate, missingPayDate, payDateRequired, payDayOf, payText, twelveMonths } from "@/app/(app)/plan/sheet-messages";

describe("texto de cuándo se paga", () => {
  it("mensual con día", () => {
    expect(payText({ frequency: "monthly", firstPayDate: "2026-01-05" }, "es")).toBe("Se paga el día 5 · cada mes");
    expect(payText({ frequency: "monthly", firstPayDate: "2026-01-05" }, "en")).toBe("Paid on day 5 · every month");
  });
  it("mensual sin día", () => {
    expect(payText({ frequency: "monthly", firstPayDate: null }, "es")).toBe(SM.es.noDayMonthly);
  });
  it("semanal y quincenal dicen el día de la semana", () => {
    expect(payText({ frequency: "weekly", firstPayDate: "2026-01-02" }, "es")).toContain("viernes");
    expect(payText({ frequency: "fortnightly", firstPayDate: "2026-01-02" }, "en")).toContain("every 2 weeks");
  });
  it("anual, única y variable", () => {
    expect(payText({ frequency: "yearly", firstPayDate: "2026-03-10" }, "es")).toContain("una vez al año");
    expect(payText({ frequency: "once", firstPayDate: "2026-03-10" }, "es")).toContain("una sola vez");
    expect(payText({ frequency: "custom", firstPayDate: null }, "es")).toBe(SM.es.customFreq);
    expect(payText({ frequency: "weekly", firstPayDate: null }, "es")).toBe(SM.es.noDay);
  });
});

describe("falta el día de pago", () => {
  const base = { kind: "expense" as const, frequency: "monthly" as const, firstPayDate: null };
  it("gasto fijo sin fecha: falta", () => expect(missingPayDate({ ...base, fixed: true })).toBe(true));
  it("gasto fijo con fecha: no falta", () => expect(missingPayDate({ ...base, fixed: true, firstPayDate: "2026-01-05" })).toBe(false));
  it("variable, automático e ingreso: opcional", () => {
    expect(missingPayDate({ ...base, fixed: false })).toBe(false);
    expect(missingPayDate({ ...base, fixed: null })).toBe(false);
    expect(missingPayDate({ ...base, kind: "income", fixed: true })).toBe(false);
  });
  it("monto distinto cada mes no tiene día fijo", () => expect(missingPayDate({ ...base, fixed: true, frequency: "custom" })).toBe(false));
  it("obligatoria solo en gastos fijos", () => {
    expect(payDateRequired("expense", true)).toBe(true);
    expect(payDateRequired("expense", false)).toBe(false);
    expect(payDateRequired("income", true)).toBe(false);
  });
});

describe("día y fecha", () => {
  it("día del mes de la fecha", () => { expect(payDayOf("2026-01-31")).toBe(31); expect(payDayOf(null)).toBeNull(); });
  it("día → fecha en enero del año", () => {
    expect(dayToDate(5, 2026)).toBe("2026-01-05");
    expect(dayToDate(31, 2026)).toBe("2026-01-31");
    expect(dayToDate(0, 2026)).toBeNull();
    expect(dayToDate(32, 2026)).toBeNull();
    expect(dayToDate(1.5, 2026)).toBeNull();
  });
  it("fecha del abono cae en el mes de la celda", () => {
    expect(abonoDay(2026, 12, new Date(2026, 11, 3))).toBe("2026-12-03");
    expect(abonoDay(2026, 5, new Date(2026, 11, 3))).toBe("2026-05-01");
  });
  it("abono con la fecha del usuario; mes futuro no se puede", () => {
    expect(abonoDay(2026, 12, "2026-12-03")).toBe("2026-12-03");
    expect(abonoDay(2026, 5, "2026-12-03")).toBe("2026-05-01");
    expect(abonoDay(2025, 12, "2026-01-02")).toBe("2025-12-01");
    expect(abonoDay(2026, 12, "2026-11-30")).toBeNull();
    expect(abonoDay(2027, 1, "2026-12-31")).toBeNull();
  });
});

describe("12 meses", () => {
  it("de la frecuencia si no llega la fila", () => {
    const m = twelveMonths({ frequency: "monthly", amountCents: 180000, firstPayDate: null, year: 2026 });
    expect(m).toHaveLength(12);
    expect(allSame(m)).toBe(true);
  });
  it("usa la fila guardada y detecta meses distintos", () => {
    const a = Array(12).fill(100); a[3] = 250;
    const m = twelveMonths({ frequency: "monthly", amountCents: 100, firstPayDate: null, year: 2026 }, { a });
    expect(m[3]).toBe(250);
    expect(allSame(m)).toBe(false);
  });
});
