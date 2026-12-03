// Pagos por fecha (3 dic 2026): marcar cada pago de un concepto semanal o quincenal.
import { describe, expect, it } from "vitest";
import {
  lineMonthStatus, markableDates, markablePayments, markProgress, paidCountChange, paidShareCents, paymentShares, progressOf, splitMarks,
} from "@/lib/engine";
import { upcomingPayments, type HabitLine } from "@/lib/engine/habito";
import { buildHoy, hoyChecked, hoyItems, hoyTarget } from "@/app/(app)/hoy/lib";
import { dueToPay, incomeToday } from "@/app/(app)/inicio/lib";
import { cellProgress, missingToMark, needsPayDate, paymentsLabel } from "@/app/(app)/plan/lib";
import { M } from "@/app/(app)/plan/messages";

const line = (id: string, kind: "expense" | "income", firstPayDate: string | null, frequency: HabitLine["frequency"] = "monthly"): HabitLine =>
  ({ id, name: id, kind, categoryId: "c", year: 2026, frequency, amountCents: 0, firstPayDate, debtId: null, goalId: null, investmentId: null }) as HabitLine;
const cell = (lineId: string, cents: number) => ({ lineId, month: 12, amountCents: cents, manual: false });

// Diciembre 2026: quincenal desde el jueves 3 → 3, 17 y 31; semanal desde el martes 1 → 1, 8, 15, 22 y 29.
const synnch = line("synnch", "income", "2026-12-03", "fortnightly");
const gym = line("gym", "expense", "2026-12-01", "weekly");

describe("markableDates / markablePayments", () => {
  it("semanal y quincenal con fecha: un pago por fecha", () => {
    expect(markableDates(synnch, 12)).toEqual(["2026-12-03", "2026-12-17", "2026-12-31"]);
    expect(markablePayments(gym, 12)).toBe(5);
  });
  it("mensual, sin fecha o de un solo pago: se marca el mes entero", () => {
    expect(markablePayments(line("arriendo", "expense", "2026-01-05"), 12)).toBe(1);
    expect(markablePayments(line("x", "expense", null, "weekly"), 12)).toBe(1);
    expect(markableDates(line("x", "expense", null, "weekly"), 12)).toEqual([]);
  });
});

describe("markProgress", () => {
  it("sin marca: 0 de N", () => expect(markProgress(3, undefined)).toEqual({ done: 0, total: 3, complete: false }));
  it("null = el mes entero (todas las marcas viejas y los de un solo pago)", () => {
    expect(markProgress(3, { paidCount: null })).toEqual({ done: 3, total: 3, complete: true });
    expect(markProgress(1, { paidCount: null })).toEqual({ done: 1, total: 1, complete: true });
  });
  it("a medias", () => expect(markProgress(3, { paidCount: 1 })).toEqual({ done: 1, total: 3, complete: false }));
  it("más pagos de los que hay (cambió la frecuencia) cuenta como completa", () => expect(markProgress(2, { paidCount: 4 })).toEqual({ done: 2, total: 2, complete: true }));
  it("total nunca es menor que 1", () => expect(markProgress(0, undefined).total).toBe(1));
});

describe("reparto del monto entre pagos", () => {
  it("el último se lleva el resto y la suma da la celda", () => {
    const s = paymentShares(815_701, 3);
    expect(s).toEqual([271_900, 271_900, 271_901]);
    expect(s.reduce((a, b) => a + b, 0)).toBe(815_701);
  });
  it("lo pagado con k de N marcados es la suma de esos k pagos; completo = la celda entera", () => {
    expect(paidShareCents(815_701, { done: 0, total: 3 })).toBe(0);
    expect(paidShareCents(815_701, { done: 2, total: 3 })).toBe(543_800);
    expect(paidShareCents(815_701, { done: 3, total: 3 })).toBe(815_701);
  });
});

describe("paidCountChange (lo que guardan markNextPayment y setPaidCount)", () => {
  it("+1 desde 0 guarda 1; el último pago guarda null (el mes entero)", () => {
    expect(paidCountChange(0, 3, { delta: 1 })).toEqual({ done: 1, store: 1 });
    expect(paidCountChange(2, 3, { delta: 1 })).toEqual({ done: 3, store: null });
    expect(paidCountChange(3, 3, { delta: 1 })).toEqual({ done: 3, store: null });
  });
  it("−1 hasta 0 borra la fila", () => {
    expect(paidCountChange(1, 3, { delta: -1 })).toEqual({ done: 0, store: "delete" });
    expect(paidCountChange(0, 3, { delta: -1 })).toEqual({ done: 0, store: "delete" });
    expect(paidCountChange(3, 3, { delta: -1 })).toEqual({ done: 2, store: 2 });
  });
  it("un número exacto se ajusta a 0..N", () => {
    expect(paidCountChange(0, 4, { set: 2 })).toEqual({ done: 2, store: 2 });
    expect(paidCountChange(0, 4, { set: 9 })).toEqual({ done: 4, store: null });
    expect(paidCountChange(3, 4, { set: 0 })).toEqual({ done: 0, store: "delete" });
  });
  it("un solo pago: marcar es el mes entero", () => expect(paidCountChange(0, 1, { delta: 1 })).toEqual({ done: 1, store: null }));
  it("atLeast n: nunca baja lo ya marcado (pestaña vieja, doble tap)", () => {
    expect(paidCountChange(0, 4, { atLeast: 2 })).toEqual({ done: 2, store: 2 });
    expect(paidCountChange(3, 4, { atLeast: 2 })).toEqual({ done: 3, store: 3 });
    expect(paidCountChange(2, 4, { atLeast: 2 })).toEqual({ done: 2, store: 2 });
  });
  it("atLeast llega al total → null (mes entero); más del total se ajusta; atLeast 0 sobre 0 borra", () => {
    expect(paidCountChange(1, 4, { atLeast: 4 })).toEqual({ done: 4, store: null });
    expect(paidCountChange(0, 4, { atLeast: 9 })).toEqual({ done: 4, store: null });
    expect(paidCountChange(0, 4, { atLeast: 0 })).toEqual({ done: 0, store: "delete" });
    expect(paidCountChange(0, 1, { atLeast: 1 })).toEqual({ done: 1, store: null });
  });
});

describe("splitMarks / progressOf", () => {
  const lines = [synnch, gym, line("arriendo", "expense", "2026-01-05")];
  const rows = [
    { lineId: "synnch", month: 12, paidCount: 1 }, { lineId: "gym", month: 12, paidCount: null },
    { lineId: "arriendo", month: 12, paidCount: 2 }, { lineId: "synnch", month: 11, paidCount: 7 },
  ];
  const { complete, partial } = splitMarks(rows, lines);
  it("completas como siempre ('lineId:mes'); a medias aparte", () => {
    expect([...complete].sort()).toEqual(["arriendo:12", "gym:12", "synnch:11"]);
    expect([...partial]).toEqual([["synnch:12", 1]]);
  });
  it("avance de una línea", () => {
    expect(progressOf(synnch, 12, complete, partial)).toEqual({ done: 1, total: 3, complete: false });
    expect(progressOf(gym, 12, complete, partial)).toEqual({ done: 5, total: 5, complete: true });
    // Sin la migración (perPayment = false) todo es un solo pago.
    expect(progressOf(synnch, 12, complete, partial, false)).toEqual({ done: 0, total: 1, complete: false });
  });
});

describe("estado y montos con pagos a medias", () => {
  it("1 de 3: sigue pendiente, pero lo marcado cuenta como pagado", () => {
    expect(lineMonthStatus(815_701, [], false, false, { done: 1, total: 3 })).toEqual({ status: "pending", plannedCents: 815_701, realCents: 271_900, missingCents: 543_801, progress: { done: 1, total: 3 } });
  });
  it("todos marcados = pagado a mano; un movimiento unido manda sobre la marca", () => {
    expect(lineMonthStatus(9_000, [], false, false, { done: 3, total: 3 }).status).toBe("paid_manual");
    expect(lineMonthStatus(9_000, [-9_000], false, false, { done: 1, total: 3 }).status).toBe("paid");
  });
  it("Te falta marcar cuenta solo los pagos sin marcar", () => {
    expect(missingToMark(100_000, "pending", 0, { done: 2, total: 5 })).toBe(60_000);
    expect(missingToMark(100_000, "pending", 0)).toBe(100_000);
    expect(missingToMark(100_000, "partial", 40_000, { done: 2, total: 5 })).toBe(40_000);
    expect(missingToMark(100_000, "paid_manual", 0, { done: 5, total: 5 })).toBe(0);
  });
  it("cellProgress: sin la migración, un solo pago", () => {
    expect(cellProgress(gym, 12, false, 2, true)).toEqual({ done: 2, total: 5 });
    expect(cellProgress(gym, 12, true, 0, true)).toEqual({ done: 5, total: 5 });
    expect(cellProgress(gym, 12, false, 2, false)).toEqual({ done: 0, total: 1 });
  });
});

describe("fila del Plan (móvil)", () => {
  const fmt = (c: number) => `$${(c / 100).toLocaleString("en-US")}`;
  it("ingreso: '1 de 3 recibidos · $2,719 cada uno'", () => {
    expect(paymentsLabel("income", { done: 1, total: 3 }, 815_701, fmt, { income: M.es.mobile.paysIn, expense: M.es.mobile.paysOut })).toBe("1 de 3 recibidos · $2,719 cada uno");
  });
  it("gasto: '1 de 4 pagados · $X cada uno' (y en inglés)", () => {
    expect(paymentsLabel("expense", { done: 1, total: 4 }, 40_000, fmt, { income: M.es.mobile.paysIn, expense: M.es.mobile.paysOut })).toBe("1 de 4 pagados · $100 cada uno");
    expect(paymentsLabel("expense", { done: 1, total: 4 }, 40_000, fmt, { income: M.en.mobile.paysIn, expense: M.en.mobile.paysOut })).toBe("1 of 4 paid · $100 each");
  });
  it("'Ponle fecha ›': solo gasto fijo con monto, sin fecha en el mes y sin pagar", () => {
    const fixed = { kind: "expense" as const, fixed: true, frequency: "monthly" as const };
    expect(needsPayDate(fixed, 5_000, false, false)).toBe(true);
    expect(needsPayDate(fixed, 5_000, true, false)).toBe(false);
    expect(needsPayDate(fixed, 5_000, false, true)).toBe(false);
    expect(needsPayDate(fixed, 0, false, false)).toBe(false);
    expect(needsPayDate({ ...fixed, fixed: null }, 5_000, false, false)).toBe(false);
    expect(needsPayDate({ ...fixed, kind: "income" }, 5_000, false, false)).toBe(false);
    expect(needsPayDate({ ...fixed, frequency: "custom" }, 5_000, false, false)).toBe(false);
  });
});

describe("Hoy: un renglón por pago", () => {
  const base = { paid: new Set<string>(), marks: new Set<string>(), fixed: new Set(["gym"]), perPayment: true };
  const lines = [synnch, gym];
  const cells = [cell("synnch", 815_701), cell("gym", 100_000)];

  it("ingreso quincenal: cada pago llegado y sin marcar, en su fecha", () => {
    const v = buildHoy({ ...base, today: "2026-12-17", lines, cells });
    expect(v.income.map((i) => [i.date, i.index, i.total, i.amountCents])).toEqual([["2026-12-17", 2, 3, 271_900], ["2026-12-03", 1, 3, 271_900]]);
    const half = buildHoy({ ...base, today: "2026-12-17", lines, cells, partial: new Map([["synnch:12", 1]]) });
    expect(half.income.map((i) => [i.index, i.done])).toEqual([[2, 1]]);
  });
  it("semanal vencido: cada fecha pasada sin marcar cuenta; los de la semana salen en su fecha", () => {
    const v = buildHoy({ ...base, today: "2026-12-16", lines, cells, partial: new Map([["gym:12", 1]]) });
    expect(v.overdue.map((i) => [i.date, i.index])).toEqual([["2026-12-15", 3], ["2026-12-08", 2]]);
    expect(v.week.map((i) => [i.date, i.index])).toEqual([["2026-12-22", 4]]);
    expect(v.overdue.every((i) => i.amountCents === 20_000 && i.total === 5 && i.done === 1)).toBe(true);
  });
  it("marcar el pago k deja k marcados; quitarlo deja k − 1", () => {
    expect(hoyTarget({ index: 3 }, 1)).toBe(3);
    expect(hoyTarget({ index: 2 }, 3)).toBe(1);
    expect(hoyChecked({ index: 2 }, 3)).toBe(true);
    expect(hoyChecked({ index: 3 }, 2)).toBe(false);
  });
  it("mes entero marcado: no sale nada", () => {
    const v = buildHoy({ ...base, today: "2026-12-16", lines, cells, paid: new Set(["gym:12"]), marks: new Set(["synnch:12"]) });
    expect(hoyItems(v)).toEqual([]);
  });
  it("sin la migración: como antes, una fila por línea", () => {
    const v = buildHoy({ ...base, perPayment: false, today: "2026-12-17", lines, cells });
    expect(v.income.map((i) => [i.lineId, i.index, i.total])).toEqual([["synnch", 1, 1]]);
    expect(v.overdue.map((i) => i.lineId)).toEqual(["gym"]);
  });
});

describe("Inicio y avisos: el siguiente pago sin marcar", () => {
  const cells = [cell("synnch", 815_701), cell("gym", 100_000)];
  it("dueToPay pregunta por el pago más viejo sin marcar", () => {
    const r = dueToPay({ lines: [gym], cells, paid: new Set(), today: "2026-12-16", partial: new Map([["gym:12", 1]]), perPayment: true });
    expect(r).toEqual([{ lineId: "gym", name: "gym", amountCents: 20_000, date: "2026-12-08", index: 2, total: 5 }]);
    expect(dueToPay({ lines: [gym], cells, paid: new Set(), today: "2026-12-16", partial: new Map([["gym:12", 3]]), perPayment: true })).toEqual([]);
  });
  it("incomeToday: el pago de hoy ya marcado no sale", () => {
    expect(incomeToday({ lines: [synnch], cells, today: "2026-12-17", perPayment: true })).toEqual([{ lineId: "synnch", name: "synnch", amountCents: 271_900, index: 2, total: 3 }]);
    expect(incomeToday({ lines: [synnch], cells, today: "2026-12-17", perPayment: true, partial: new Map([["synnch:12", 2]]) })).toEqual([]);
  });
  it("upcomingPayments salta los pagos ya marcados", () => {
    const r = upcomingPayments({ lines: [gym], cells, fixed: new Set(["gym"]), paid: new Set(), from: "2026-12-01", to: "2026-12-31", partial: new Map([["gym:12", 2]]) });
    expect(r.map((d) => [d.date, d.index])).toEqual([["2026-12-15", 3], ["2026-12-22", 4], ["2026-12-29", 5]]);
  });
});
