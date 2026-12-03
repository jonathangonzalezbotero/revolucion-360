import { describe, expect, it } from "vitest";
import { buildHoy, canSetPayDay, hoyDefaultTab, hoyItems, hoyProgress, hoyTabCounts, hoyTabMove, sequenceQueue } from "@/app/(app)/hoy/lib";
import type { HabitLine } from "@/lib/engine/habito";

const line = (id: string, kind: "expense" | "income", firstPayDate: string | null, frequency: HabitLine["frequency"] = "monthly"): HabitLine =>
  ({ id, name: id, kind, categoryId: "c", year: 2026, frequency, amountCents: 0, firstPayDate, debtId: null, goalId: null, investmentId: null }) as HabitLine;
const cell = (lineId: string, cents: number) => ({ lineId, month: 12, amountCents: cents }) as never;
const base = { today: "2026-12-03", paid: new Set<string>(), marks: new Set<string>() };

describe("buildHoy", () => {
  const lines = [
    line("arriendo", "expense", "2026-12-03"), line("luz", "expense", "2026-12-01"), line("gym", "expense", "2026-12-06"),
    line("agua", "expense", "2026-12-20"), line("netflix", "expense", null), line("sueldo", "income", "2026-12-01"),
  ];
  const cells = [cell("arriendo", 180_000), cell("luz", 9_000), cell("gym", 4_500), cell("agua", 3_000), cell("netflix", 1_500), cell("sueldo", 270_000)];
  const fixed = new Set(["arriendo", "luz", "gym", "agua", "netflix"]);
  const v = buildHoy({ ...base, lines, cells, fixed });

  it("vencido: fecha ya pasada este mes y sin marcar", () => {
    expect(v.overdue.map((i) => [i.lineId, i.date])).toEqual([["luz", "2026-12-01"]]);
  });
  it("vence hoy y esta semana", () => {
    expect(v.today.map((i) => i.lineId)).toEqual(["arriendo"]);
    expect(v.week.map((i) => [i.lineId, i.date])).toEqual([["gym", "2026-12-06"]]);
  });
  it("te llegó: ingreso del mes con fecha pasada y sin marcar", () => {
    expect(v.income).toMatchObject([{ lineId: "sueldo", amountCents: 270_000, date: "2026-12-01" }]);
    expect(buildHoy({ ...base, lines, cells, fixed, marks: new Set(["sueldo:12"]) }).income).toEqual([]);
  });
  it("sin fecha: gasto fijo sin firstPayDate", () => {
    expect(v.noDate).toEqual([{ lineId: "netflix", name: "netflix", amountCents: 1_500 }]);
  });
  it("próximo: el siguiente pago fuera de la semana", () => {
    expect(v.next).toEqual({ name: "agua", date: "2026-12-20" });
  });
  it("lo pagado no sale", () => {
    const r = buildHoy({ ...base, lines, cells, fixed, paid: new Set(["luz:12", "arriendo:12", "gym:12"]) });
    expect(hoyItems(r).map((i) => i.lineId)).toEqual(["sueldo"]);
  });
  it("el día 1 nada está vencido", () => {
    expect(buildHoy({ ...base, today: "2026-12-01", lines, cells, fixed }).overdue).toEqual([]);
  });
  it("una línea sale en un solo grupo", () => {
    const ids = hoyItems(v).map((i) => i.lineId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("vencido semanal/quincenal", () => {
  it("muestra el monto de un pago, no el del mes", () => {
    // 2026-12: martes 1, 8, 15, 22, 29 → 5 pagos; hoy 3 → vencido el del 1.
    const ls = [line("semanal", "expense", "2026-12-01", "weekly"), line("quincenal", "expense", "2026-12-02", "fortnightly")];
    const cs = [cell("semanal", 100_000), cell("quincenal", 60_000)];
    const r = buildHoy({ ...base, lines: ls, cells: cs, fixed: new Set<string>() });
    expect(r.overdue.map((i) => [i.lineId, i.amountCents])).toEqual([["quincenal", 20_000], ["semanal", 20_000]]);
  });
});

describe("hoyProgress", () => {
  it("cuenta lo marcado", () => expect(hoyProgress(4, 1)).toEqual({ done: 1, total: 4, ratio: 0.25 }));
  it("sin filas la barra va llena", () => expect(hoyProgress(0, 0).ratio).toBe(1));
});

describe("pestañas de Hoy", () => {
  const ls = [line("luz", "expense", "2026-12-01"), line("gym", "expense", "2026-12-06"), line("netflix", "expense", null), line("sueldo", "income", "2026-12-01")];
  const cs = [cell("luz", 9_000), cell("gym", 4_500), cell("netflix", 1_500), cell("sueldo", 270_000)];
  const v = buildHoy({ ...base, lines: ls, cells: cs, fixed: new Set(["luz", "gym", "netflix"]) });
  it("cuenta por pestaña", () => expect(hoyTabCounts(v)).toEqual({ pay: 2, income: 1, nodate: 1 }));
  it("por defecto Por pagar", () => expect(hoyDefaultTab({ pay: 2, income: 1, nodate: 1 })).toBe("pay"));
  it("si Por pagar está vacía, la primera con algo", () => {
    expect(hoyDefaultTab({ pay: 0, income: 0, nodate: 3 })).toBe("nodate");
    expect(hoyDefaultTab({ pay: 0, income: 2, nodate: 3 })).toBe("income");
    expect(hoyDefaultTab({ pay: 0, income: 0, nodate: 0 })).toBe("pay");
  });
  it("flechas del teclado", () => {
    expect(hoyTabMove("pay", "ArrowRight")).toBe("income");
    expect(hoyTabMove("pay", "ArrowLeft")).toBe("nodate");
    expect(hoyTabMove("income", "End")).toBe("nodate");
    expect(hoyTabMove("nodate", "Home")).toBe("pay");
    expect(hoyTabMove("pay", "a")).toBeNull();
  });
});

describe("secuencia Ponles fecha", () => {
  const rows = [
    { lineId: "a", frequency: "monthly" as const }, { lineId: "b", frequency: "custom" as const },
    { lineId: "c", frequency: "weekly" as const },
  ];
  it("mantiene el orden y salta las que no admiten día", () => expect(sequenceQueue(rows).map((r) => r.lineId)).toEqual(["a", "c"]));
  it("una sola línea", () => {
    expect(sequenceQueue(rows, "c").map((r) => r.lineId)).toEqual(["c"]);
    expect(sequenceQueue(rows, "b")).toEqual([]);
  });
  it("custom no admite día de pago", () => expect(canSetPayDay("custom")).toBe(false));
});
