import { describe, expect, it } from "vitest";
import {
  anchorDayOf, buildRows, canGoNext, dueDates, filterTotals, foldedActive, matchRow, moneyInput, monthTitle, movHref, scheduledInMonth, shiftMonth, nextRecurringDate, NO_FILTER, recurringGoal, rulePattern, signed, splitInTwo, type MovRow,
} from "@/app/(app)/movimientos/lib";

type TxIn = Parameters<typeof buildRows>[0][number];
const tx = (o: Partial<TxIn> & { id: string; amountCents: number }): TxIn => ({
  date: "2026-11-10", description: "Compra", rawDescription: "", note: "", categoryId: null, accountId: "acc1", planLineId: null,
  kind: "normal", status: "ok", source: "manual", edited: false, parentId: null, isSplit: false, recurringId: null, createdAt: "2026-11-10T10:00:00.000Z", ...o,
});

describe("recurrentes: avance de fecha", () => {
  it("semanal y quincenal avanzan 7 y 14 días", () => {
    expect(nextRecurringDate("2026-11-24", "weekly")).toBe("2026-12-01");
    expect(nextRecurringDate("2026-12-25", "fortnightly")).toBe("2027-01-08");
  });
  it("mensual conserva el día y cruza el año", () => {
    expect(nextRecurringDate("2026-11-05", "monthly")).toBe("2026-12-05");
    expect(nextRecurringDate("2026-12-05", "monthly")).toBe("2027-01-05");
  });
  it("sin día ancla, el mensual sigue el día de la fecha actual", () => {
    expect(nextRecurringDate("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(nextRecurringDate("2026-02-28", "monthly")).toBe("2026-03-28");
  });
  it("día ancla: solo los mensuales, el día en que se creó", () => {
    expect(anchorDayOf("2026-01-31", "monthly")).toBe(31);
    expect(anchorDayOf("2026-01-31", "weekly")).toBeNull();
    expect(anchorDayOf("2026-01-31", "fortnightly")).toBeNull();
  });
  it("con día ancla 31: 31 ene → 28 feb → 31 mar → 30 abr (y en bisiesto, 29 feb)", () => {
    expect(nextRecurringDate("2026-01-31", "monthly", 31)).toBe("2026-02-28");
    expect(nextRecurringDate("2026-02-28", "monthly", 31)).toBe("2026-03-31");
    expect(nextRecurringDate("2026-03-31", "monthly", 31)).toBe("2026-04-30");
    expect(nextRecurringDate("2028-01-31", "monthly", 31)).toBe("2028-02-29");
    expect(nextRecurringDate("2026-12-31", "monthly", 31)).toBe("2027-01-31");
  });
  it("con día ancla 30: vuelve al 30 después de febrero", () => {
    expect(nextRecurringDate("2026-02-28", "monthly", 30)).toBe("2026-03-30");
  });
  it("las fechas vencidas respetan el día ancla", () => {
    expect(dueDates("2026-01-31", "monthly", "2026-04-30", 120, 31)).toEqual({ due: ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"], next: "2026-05-31" });
  });
  it("semanal y quincenal ignoran el ancla", () => {
    expect(nextRecurringDate("2026-11-24", "weekly", 31)).toBe("2026-12-01");
    expect(nextRecurringDate("2026-11-24", "fortnightly", 31)).toBe("2026-12-08");
  });
  it("genera todas las fechas vencidas hasta hoy y deja la próxima en el futuro", () => {
    expect(dueDates("2026-11-03", "weekly", "2026-11-24")).toEqual({ due: ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24"], next: "2026-12-01" });
    expect(dueDates("2026-09-15", "monthly", "2026-11-24")).toEqual({ due: ["2026-09-15", "2026-10-15", "2026-11-15"], next: "2026-12-15" });
  });
  it("si aún no vence, no genera nada", () => {
    expect(dueDates("2026-11-25", "monthly", "2026-11-24")).toEqual({ due: [], next: "2026-11-25" });
  });
  it("tiene tope para un recurrente abandonado", () => {
    const r = dueDates("2020-01-01", "weekly", "2026-11-24", 10);
    expect(r.due).toHaveLength(10);
    expect(r.next).toBe("2020-03-11");
  });
});

describe("lista y totales del filtro", () => {
  const rows = buildRows([
    tx({ id: "sueldo", amountCents: 541800, categoryId: "ing", planLineId: "l-sueldo", source: "csv", description: "Sueldo", rawDescription: "SALARY EASY AUSSIE" }),
    tx({ id: "home", amountCents: -133000, categoryId: "hogar", planLineId: "l-home", description: "Home", recurringId: "rec-home" }),
    tx({ id: "transfer", amountCents: -50000, kind: "transfer", description: "Pago tarjeta" }),
    tx({ id: "rev", amountCents: -2500, status: "review", source: "csv", accountId: "acc2", description: "Café" }),
    // dividido: llegan primero las partes más nuevas (orden de la consulta: más nuevo arriba).
    // Los ids van al revés del orden de creación: manda `createdAt`, no el id.
    tx({ id: "parte-a", amountCents: -3000, parentId: "woolies", categoryId: "regalos", createdAt: "2026-11-10T10:00:01.000Z" }),
    tx({ id: "parte-b", amountCents: -9000, parentId: "woolies", categoryId: "hogar", planLineId: "l-groceries", createdAt: "2026-11-10T10:00:00.000Z" }),
    tx({ id: "woolies", amountCents: -12000, isSplit: true, categoryId: "hogar", description: "Woolworths" }),
  ]);

  it("las partes van dentro de su movimiento, en el orden en que se crearon", () => {
    expect(rows.map((r) => r.id)).toEqual(["sueldo", "home", "transfer", "rev", "woolies"]);
    const w = rows.find((r) => r.id === "woolies")!;
    expect(w.parts.map((p) => p.id)).toEqual(["parte-b", "parte-a"]);
    expect(w.categoryId).toBe("hogar");
    expect(w.lineId).toBe("l-groceries");
  });
  it("cada fila sabe si ya originó un recurrente", () => {
    expect(rows.find((r) => r.id === "home")!.recurringId).toBe("rec-home");
    expect(rows.find((r) => r.id === "rev")!.recurringId).toBeNull();
  });
  it("sin filtro: entra y sale; la transferencia y el original dividido no cuentan", () => {
    expect(filterTotals(rows)).toEqual({ count: 5, inCents: 541800, outCents: 133000 + 2500 + 12000 });
  });
  it("por categoría: de un dividido solo cuenta la parte de esa categoría", () => {
    expect(filterTotals(rows, { ...NO_FILTER, cat: "hogar" })).toEqual({ count: 2, inCents: 0, outCents: 133000 + 9000 });
    expect(filterTotals(rows, { ...NO_FILTER, cat: "regalos" })).toEqual({ count: 1, inCents: 0, outCents: 3000 });
  });
  it("por línea del plan, por cuenta y por estado", () => {
    expect(filterTotals(rows, { ...NO_FILTER, line: "l-groceries" })).toEqual({ count: 1, inCents: 0, outCents: 9000 });
    expect(filterTotals(rows, { ...NO_FILTER, account: "acc2" })).toEqual({ count: 1, inCents: 0, outCents: 2500 });
    expect(filterTotals(rows, { ...NO_FILTER, state: "revisar" }).count).toBe(1);
    expect(filterTotals(rows, { ...NO_FILTER, state: "plan" }).count).toBe(3);
    expect(filterTotals(rows, { ...NO_FILTER, state: "transfer" })).toEqual({ count: 1, inCents: 0, outCents: 0 });
    expect(filterTotals(rows, { ...NO_FILTER, state: "manual" }).count).toBe(3);
  });
  it("\"Sin concepto del plan\": lo que no está unido al plan, sin transferencias; con \"Coinciden\" y transferencias suman todo", () => {
    const sin = rows.filter((r) => matchRow(r, { ...NO_FILTER, state: "sinplan" }));
    expect(sin.length).toBeGreaterThan(0);
    for (const r of sin) { expect(r.kind).toBe("normal"); expect(r.lineId).toBeNull(); expect(r.parts.every((p) => !p.lineId)).toBe(true); }
    const n = (state: "plan" | "transfer") => rows.filter((r) => matchRow(r, { ...NO_FILTER, state })).length;
    expect(sin.length + n("plan") + n("transfer")).toBe(rows.length);
  });
  it("busca por descripción sin importar tildes ni mayúsculas, y también en el texto del banco", () => {
    const cafe = rows.find((r) => r.id === "rev") as MovRow;
    expect(matchRow(cafe, { ...NO_FILTER, q: "CAFE" })).toBe(true);
    expect(matchRow(cafe, { ...NO_FILTER, q: "arriendo" })).toBe(false);
    expect(filterTotals(rows, { ...NO_FILTER, q: "salary" }).inCents).toBe(541800);
  });
});

describe("dividir en dos categorías", () => {
  it("la primera parte es el resto y ambas suman el total", () => {
    expect(splitInTwo(-12000, 3000)).toEqual([-9000, -3000]);
    expect(splitInTwo(12000, 3000)).toEqual([9000, 3000]);
    expect(splitInTwo(-12000, -3000)).toEqual([-9000, -3000]);
  });
  it("no deja partes en cero ni más grandes que el total", () => {
    expect(splitInTwo(-12000, 0)).toBeNull();
    expect(splitInTwo(-12000, 12000)).toBeNull();
    expect(splitInTwo(-12000, 15000)).toBeNull();
    expect(splitInTwo(0, 100)).toBeNull();
  });
});

describe("utilidades", () => {
  it("entra positivo, sale negativo", () => {
    expect(signed(4000, "in")).toBe(4000);
    expect(signed(4000, "out")).toBe(-4000);
    expect(signed(-4000, "out")).toBe(-4000);
  });
  it("patrón de regla: sin tildes ni signos; muy corto no sirve", () => {
    expect(rulePattern("RENT PAYMENT REF-2231")).toBe("rent payment ref 2231");
    expect(rulePattern("Café")).toBe("cafe");
    expect(rulePattern("··")).toBeNull();
  });
  it("monto para el campo de edición", () => {
    expect(moneyInput(-133050)).toBe("1330.50");
    expect(moneyInput(40000)).toBe("400");
  });
  it("enlaces con filtros", () => {
    expect(movHref({})).toBe("/movimientos");
    expect(movHref({ mes: "11", anio: "2026", cat: "" })).toBe("/movimientos?anio=2026&mes=11");
    expect(movHref({ ver: "revisar" })).toBe("/movimientos?ver=revisar");
    expect(movHref({ ver: "", mes: "", estado: "plan", cat: "c1" })).toBe("/movimientos?cat=c1&estado=plan");
  });
});

describe("Movimientos simple (25 nov 2026)", () => {
  it("un ?nivel= viejo ya no forma parte del enlace", () => {
    expect(movHref({ ver: "revisar", ...({ nivel: "plan" } as object) })).toBe("/movimientos?ver=revisar");
    expect(movHref({ linea: "l1", mes: "3", anio: "2025" })).toBe("/movimientos?anio=2025&mes=3&linea=l1");
  });
  it("Más filtros cuenta cuenta, estado y otro año", () => {
    expect(foldedActive({ account: "", state: "" }, false)).toBe(0);
    expect(foldedActive({ account: "acc1", state: "" }, false)).toBe(1);
    expect(foldedActive({ account: "acc1", state: "revisar" }, true)).toBe(3);
  });
});

describe("recurrente unido a una meta", () => {
  const goals = [{ id: "g1", active: true }, { id: "g2", active: false }];
  it("cada movimiento nace como aporte a la meta activa", () => {
    expect(recurringGoal("g1", goals)).toEqual({ goal_id: "g1", goal_role: "in" });
  });
  it("sin meta, meta cumplida o que ya no existe: sin meta", () => {
    expect(recurringGoal(null, goals)).toBeNull();
    expect(recurringGoal(undefined, goals)).toBeNull();
    expect(recurringGoal("g2", goals)).toBeNull();
    expect(recurringGoal("g9", goals)).toBeNull();
  });
});

describe("selector de mes", () => {
  it("mes anterior y siguiente, con cambio de año", () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 6, -1)).toEqual({ year: 2026, month: 5 });
    expect(shiftMonth(2026, 6, 1)).toEqual({ year: 2026, month: 7 });
  });
  it("texto del mes en es y en", () => {
    expect(monthTitle(2026, 12)).toBe("Diciembre 2026");
    expect(monthTitle(2026, 12, "en")).toBe("December 2026");
  });
  it("llega hasta diciembre del año actual y no pasa", () => {
    expect(canGoNext(2026, 11, 2026)).toBe(true);
    expect(canGoNext(2026, 12, 2026)).toBe(false);
    expect(canGoNext(2025, 12, 2026)).toBe(true);
    expect(canGoNext(2027, 1, 2026)).toBe(false);
  });
  it("pagos programados de un mes futuro", () => {
    const rec = (o: object) => ({ id: "r", description: "Arriendo", amountCents: -100000, frequency: "monthly" as const, nextDate: "2026-12-05", anchorDay: 5, active: true, ...o });
    expect(scheduledInMonth([rec({})], 2026, 12).map((p) => p.date)).toEqual(["2026-12-05"]);
    expect(scheduledInMonth([rec({ active: false })], 2026, 12)).toEqual([]);
    expect(scheduledInMonth([rec({ nextDate: "2026-12-25", frequency: "weekly" })], 2026, 12).map((p) => p.date)).toEqual(["2026-12-25"]);
    expect(scheduledInMonth([rec({ nextDate: "2026-12-05", frequency: "weekly" })], 2026, 12)).toHaveLength(4);
    expect(scheduledInMonth([rec({ nextDate: "2027-01-05" })], 2026, 12)).toEqual([]);
  });
});
