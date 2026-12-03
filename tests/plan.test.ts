import { describe, expect, it } from "vitest";
import { annualTotals, parseMoney, yearTotals, type PlanCell } from "@/lib/engine";
import type { Category } from "@/server/data";
import { M } from "../src/app/(app)/plan/messages";
import {
  flowText, passiveFor, adjacentMonth, buildGroups, cellText, clampYear, compactNet, firstWeekday, inRange, lineShape, manualCount, monthHref, monthState,
  payDateLabel, payDatesText, missingToMark, projectionWarning, negativeMonths, canMarkCell, flowFrom, isBeforeStart, planStartMonth, parseCell, patchCell, planHref, sharePct, shouldCloseActive, toCellState, toPlanCells, type LineLite,
} from "../src/app/(app)/plan/lib";

const cat = (id: string, kind: Category["kind"], sort: number): Category => ({ id, name: id, kind, color: "#141612", isBasic: false, sort });
const line = (id: string, categoryId: string, kind: "income" | "expense"): LineLite => ({ id, name: id, kind, categoryId, year: 2026, frequency: "monthly", amountCents: 0, firstPayDate: null });
const CATS = [cat("ingresos", "income", 0), cat("hogar", "expense", 1), cat("vacia", "expense", 2)];
const LINES = [line("sueldo", "ingresos", "income"), line("home", "hogar", "expense"), line("mercado", "hogar", "expense")];
const CELLS: PlanCell[] = [
  ...Array.from({ length: 12 }, (_, i) => ({ lineId: "sueldo", month: i + 1, amountCents: 541800, manual: false })),
  ...Array.from({ length: 12 }, (_, i) => ({ lineId: "home", month: i + 1, amountCents: i === 6 ? 0 : 133000, manual: i === 6 })),
  { lineId: "mercado", month: 2, amountCents: 30000, manual: true },
  { lineId: "mercado", month: 7, amountCents: 600000, manual: true },
];

describe("plan: año y meses", () => {
  it("pinta meses pasados, actual y futuros según el año que se mira", () => {
    expect(monthState(2026, 10, 2026, 11)).toBe("past");
    expect(monthState(2026, 11, 2026, 11)).toBe("current");
    expect(monthState(2026, 12, 2026, 11)).toBe("future");
    expect(monthState(2025, 12, 2026, 11)).toBe("past");
    expect(monthState(2027, 1, 2026, 11)).toBe("future");
  });
  it("solo deja ver el año en curso, el anterior y el siguiente", () => {
    expect(clampYear(undefined, 2026)).toBe(2026);
    expect(clampYear("2025", 2026)).toBe(2025);
    expect(clampYear(["2027", "2030"], 2026)).toBe(2027);
    expect(clampYear("2030", 2026)).toBe(2026);
    expect(clampYear("abc", 2026)).toBe(2026);
    expect(clampYear("2026.5", 2026)).toBe(2026);
  });
  it("arma los enlaces sin ?anio= en el año en curso", () => {
    expect(planHref(2026, 2026)).toBe("/plan");
    expect(planHref(2027, 2026)).toBe("/plan?anio=2027");
    expect(monthHref(2026, 11, 2026)).toBe("/plan?mes=11");
    expect(monthHref(2025, 3, 2026)).toBe("/plan?mes=3&anio=2025");
  });
  it("pasa de diciembre a enero y se detiene en el borde", () => {
    expect(adjacentMonth(2026, 12, 1, 2026)).toEqual({ year: 2027, month: 1 });
    expect(adjacentMonth(2026, 1, -1, 2026)).toEqual({ year: 2025, month: 12 });
    expect(adjacentMonth(2026, 6, 1, 2026)).toEqual({ year: 2026, month: 7 });
    expect(adjacentMonth(2027, 12, 1, 2026)).toBeNull();
    expect(adjacentMonth(2025, 1, -1, 2026)).toBeNull();
  });
});

describe("plan: celdas", () => {
  const state = toCellState(LINES, CELLS);
  it("arma los 12 meses de cada línea, con 0 donde no hay celda", () => {
    expect(state.sueldo.a).toEqual(Array(12).fill(541800));
    expect(state.mercado.a[1]).toBe(30000);
    expect(state.mercado.a[0]).toBe(0);
    expect(state.mercado.m[1]).toBe(true);
    expect(state.home.m[6]).toBe(true);
    expect(state.home.m[5]).toBe(false);
  });
  it("ida y vuelta: los totales del motor salen iguales", () => {
    const full = toPlanCells(state);
    expect(full).toHaveLength(36);
    expect(yearTotals(LINES, full)).toEqual(yearTotals(LINES, CELLS));
    expect(annualTotals(LINES, full)).toEqual(annualTotals(LINES, CELLS));
  });
  it("editar una celda la deja manual y no toca las otras filas", () => {
    const next = patchCell(state, "home", 3, 99900, true);
    expect(next.home.a[2]).toBe(99900);
    expect(next.home.m[2]).toBe(true);
    expect(state.home.a[2]).toBe(133000);
    expect(next.sueldo).toBe(state.sueldo);
    expect(patchCell(state, "no-existe", 1, 5, true)).toBe(state);
  });
  it("escribe y lee una celda", () => {
    expect(cellText(0)).toBe("");
    expect(cellText(133000)).toBe("1330");
    expect(cellText(1050)).toBe("10.50");
    expect(parseCell("", parseMoney)).toBe(0);
    expect(parseCell("  ", parseMoney)).toBe(0);
    expect(parseCell("1,330", parseMoney)).toBe(133000);
    expect(parseCell("10.5", parseMoney)).toBe(1050);
    expect(parseCell("-50", parseMoney)).toBe(0);
    expect(parseCell("abc", parseMoney)).toBeNull();
    expect(parseCell(cellText(1050), parseMoney)).toBe(1050);
  });
  it("cuenta las celdas editadas a mano desde un mes", () => {
    expect(manualCount(state.mercado)).toBe(2);
    expect(manualCount(state.mercado, 3)).toBe(1);
    expect(manualCount(state.mercado, 8)).toBe(0);
    expect(manualCount(undefined)).toBe(0);
  });
});

describe("plan: rejilla por categoría", () => {
  const state = toCellState(LINES, CELLS);
  const groups = buildGroups(CATS, LINES, state);
  it("agrupa las líneas y suma por grupo, por mes y del año", () => {
    expect(groups.map((g) => g.rows.length)).toEqual([1, 2, 0]);
    expect(groups[1].totals[0]).toBe(133000);
    expect(groups[1].totals[1]).toBe(163000);
    expect(groups[1].totals[6]).toBe(600000);
    expect(groups[1].rows[0].total).toBe(133000 * 11);
    expect(groups[1].total).toBe(133000 * 11 + 630000);
    expect(groups[2].total).toBe(0);
  });
  it("los grupos suman lo mismo que los totales del año", () => {
    const year = annualTotals(LINES, CELLS);
    expect(groups[0].total).toBe(year.income);
    expect(groups[1].total + groups[2].total).toBe(year.expense);
  });
  it("cuenta los meses en negativo", () => {
    expect(negativeMonths(yearTotals(LINES, CELLS))).toBe(1); // julio: mercado de $6,000
  });
  it("resume lo que sobra o falta", () => {
    expect(compactNet(120000)).toBe("+1.2k");
    expect(compactNet(-8600)).toBe("−86");
    expect(compactNet(0)).toBe("+0");
    expect(sharePct(133000, 641800)).toBe("20.7%");
    expect(sharePct(133000, 0)).toBeNull();
  });
});

describe("plan: línea nueva", () => {
  const base = { from: 11, to: 12, amountCents: 10000, firstPayDate: "2026-01-02" } as const;
  it("el primer viernes de 2026 es el 2 de enero", () => {
    expect(firstWeekday(2026)).toBe("2026-01-02");
    expect(firstWeekday(2027)).toBe("2027-01-01");
    expect(firstWeekday(2026, 1)).toBe("2026-01-05");
  });
  it("sabe qué meses entran", () => {
    expect(inRange({ mode: "all", from: 3, to: 3 }, 9)).toBe(true);
    expect(inRange({ mode: "once", from: 12, to: 1 }, 12)).toBe(true);
    expect(inRange({ mode: "once", from: 12, to: 1 }, 11)).toBe(false);
    expect(inRange({ mode: "range", from: 12, to: 10 }, 11)).toBe(true);
    expect(inRange({ mode: "range", from: 10, to: 12 }, 9)).toBe(false);
  });
  it("todo el año, semanal: cuenta los viernes reales (52 pagos)", () => {
    const s = lineShape({ ...base, mode: "all", frequency: "weekly" }, 2026);
    expect(s.frequency).toBe("weekly");
    expect(s.custom).toBe(false);
    expect(s.months[0]).toBe(50000); // enero tiene 5 viernes
    expect(s.months[1]).toBe(40000);
    expect(s.months.reduce((a, b) => a + b, 0)).toBe(520000);
  });
  it("todo el año, quincenal: 26 pagos", () => {
    const s = lineShape({ ...base, mode: "all", frequency: "fortnightly" }, 2026);
    expect(s.months.reduce((a, b) => a + b, 0)).toBe(260000);
  });
  it("todo el año, mensual: 12 pagos y sin fecha", () => {
    const s = lineShape({ ...base, mode: "all", frequency: "monthly" }, 2026);
    expect(s.firstPayDate).toBeNull();
    expect(s.months).toEqual(Array(12).fill(10000));
  });
  it("un mes, mensual: pago único en ese mes", () => {
    const s = lineShape({ ...base, mode: "once", from: 12, frequency: "monthly" }, 2026);
    expect(s.frequency).toBe("once");
    expect(s.firstPayDate).toBe("2026-12-01");
    expect(s.months).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10000]);
  });
  it("varios meses: montos mes a mes solo dentro del rango", () => {
    const s = lineShape({ ...base, mode: "range", frequency: "monthly" }, 2026);
    expect(s.frequency).toBe("custom");
    expect(s.custom).toBe(true);
    expect(s.months).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10000, 10000]);
  });
  it("varios meses, semanal: cuenta los pagos reales de esos meses", () => {
    const s = lineShape({ ...base, mode: "range", frequency: "weekly" }, 2026);
    expect(s.months.slice(0, 10)).toEqual(Array(10).fill(0));
    expect(s.months[10]).toBe(40000); // noviembre 2026: viernes 6, 13, 20 y 27
    expect(s.months[11]).toBe(40000); // diciembre 2026: viernes 4, 11, 18 y 25
  });
});

describe("plan: pagado desde el Plan anual", () => {
  it("suma los movimientos unidos por línea y mes, solo del año que se mira", async () => {
    const { linkedByMonth } = await import("../src/app/(app)/plan/lib");
    const l = linkedByMonth([
      { lineId: "home", date: "2026-03-03", amountCents: -133000 },
      { lineId: "home", date: "2026-03-20", amountCents: -1000 },
      { lineId: "home", date: "2025-03-03", amountCents: -999 },
    ], 2026);
    expect(l.home[2]).toBe(-134000);
    expect(l.home[0]).toBeNull();
    expect(l.sueldo).toBeUndefined();
  });
  it("marca y desmarca un mes sin tocar las demás filas", async () => {
    const { marksByLine, patchMark } = await import("../src/app/(app)/plan/lib");
    const st = marksByLine(["home", "mercado"], ["home:3"]);
    expect(st.home[2]).toBe(true);
    const next = patchMark(st, "home", 4, true);
    expect(next.home[3]).toBe(true);
    expect(next.mercado).toBe(st.mercado);
    expect(st.home[3]).toBe(false);
    expect(patchMark(next, "home", 3, false).home[2]).toBe(false);
  });
  it("usa la regla del Detalle del mes: un movimiento unido reemplaza la marca a mano", async () => {
    const { canToggle, cellStatus, isPaid } = await import("../src/app/(app)/plan/lib");
    expect(cellStatus(4000, null, true)).toBe("paid_manual");
    expect(cellStatus(4000, -4000, true)).toBe("paid");      // Felix Mobile: pagado $40, no $80
    expect(cellStatus(133000, -67000, false)).toBe("partial");
    expect(cellStatus(4000, null, false)).toBe("pending");
    expect(cellStatus(0, null, false)).toBe("none");
    expect(canToggle(4000, "pending")).toBe(true);
    expect(canToggle(4000, "paid_manual")).toBe(true);
    expect(canToggle(4000, "paid")).toBe(false);              // lo pagó un movimiento: se cambia en el movimiento
    expect(canToggle(0, "pending")).toBe(false);
    expect(isPaid("over") && isPaid("paid") && isPaid("paid_manual") && !isPaid("partial")).toBe(true);
  });
});

describe("plan: meses con un pago de más", () => {
  const weekly = { frequency: "weekly" as const, firstPayDate: "2026-01-02", year: 2026, amountCents: 100000 };
  it("semanal desde el viernes 2 ene 2026: enero trae 5 pagos, febrero 4 (regla cerrada)", async () => {
    const { extraPays } = await import("../src/app/(app)/plan/lib");
    const x = extraPays(weekly);
    expect(x[0]).toBe(5);
    expect(x[1]).toBeNull();
    expect(x.filter((n) => n === 5).length).toBe(4); // 52 pagos = 12×4 + 4 meses con 5
  });
  it("quincenal: 3 pagos en vez de 2", async () => {
    const { extraPays } = await import("../src/app/(app)/plan/lib");
    const x = extraPays({ ...weekly, frequency: "fortnightly" });
    expect(x.filter((n) => n === 3).length).toBe(2); // 26 pagos = 12×2 + 2 meses con 3
    expect(x.every((n) => n === null || n === 3)).toBe(true);
  });
  it("no marca si la celda se editó a mano y ya no es pagos × monto, ni en líneas mensuales", async () => {
    const { extraPays } = await import("../src/app/(app)/plan/lib");
    const a = Array<number>(12).fill(400000); a[0] = 500000;
    expect(extraPays(weekly, { a, m: Array<boolean>(12).fill(false) })[0]).toBe(5);
    a[0] = 450000;
    expect(extraPays(weekly, { a, m: Array<boolean>(12).fill(false) })[0]).toBeNull();
    expect(extraPays({ ...weekly, frequency: "monthly" }).every((n) => n === null)).toBe(true);
    expect(extraPays({ ...weekly, amountCents: 0 }).every((n) => n === null)).toBe(true);
  });
});

describe("plan: unir a metas, deudas e inversiones", () => {
  it("elige a qué se une según el tipo de categoría", async () => {
    const { currentLink, linkTarget, sideOf } = await import("../src/app/(app)/plan/lib");
    expect(linkTarget("goal")).toBe("goal");
    expect(linkTarget("debt")).toBe("debt");
    expect(linkTarget("saving")).toBe("asset");
    expect(linkTarget("expense")).toBeNull();
    expect(linkTarget("income")).toBeNull();
    const opts = { goals: [], debts: [], assets: [{ id: "a1", name: "VOO", lineId: "l1" }] };
    expect(currentLink({ id: "l1", goalId: "g1", debtId: null }, "goal", opts)).toBe("g1");
    expect(currentLink({ id: "l1", goalId: null, debtId: null }, "debt", opts)).toBe("");
    expect(currentLink({ id: "l1" }, "asset", opts)).toBe("a1");
    expect(currentLink({ id: "l2" }, "asset", opts)).toBe("");
    expect(sideOf("income")).toBe("income");
    expect(sideOf("saving")).toBe("expense");
  });
});

describe("plan: ingreso pasivo y flujo de caja", () => {
  it("passive solo se guarda en ingresos", () => {
    expect(passiveFor("income", true)).toBe(true);
    expect(passiveFor("income", false)).toBe(false);
    expect(passiveFor("income", undefined)).toBe(false);
    expect(passiveFor("expense", true)).toBe(false);
  });
  it("el flujo de caja lleva signo", () => {
    const fmt = (c: number) => "$" + (c / 100).toLocaleString("en-US");
    expect(flowText(970900, fmt)).toBe("+$9,709");
    expect(flowText(-8600, fmt)).toBe("−$86");
    expect(flowText(0, fmt)).toBe("$0");
  });
  it("los textos de flujo ya no dicen te sobra / te falta", () => {
    expect(JSON.stringify(M)).not.toMatch(/Te sobra|Te falta(?! marcar)|te sobra|Left over|Short this year/);
    expect(M.es.totals.net).toBe("Flujo de caja del año");
    expect(M.es.grid.net).toBe("Flujo de caja");
    expect(M.en.grid.net).toBe("Cash flow");
  });
});

describe("plan: cierre de fila activa y textos", () => {
  it("cierra al tocar fuera o en otra fila, no dentro de la misma", () => {
    expect(shouldCloseActive("m-a", null)).toBe(true);
    expect(shouldCloseActive("m-a", "m-b")).toBe(true);
    expect(shouldCloseActive("m-a", "m-a")).toBe(false);
    expect(shouldCloseActive(null, null)).toBe(false);
  });
  it("los textos visibles en español no dicen 'línea'", () => {
    const vals: string[] = [];
    const walk = (o: unknown) => { if (typeof o === "string") vals.push(o); else if (o && typeof o === "object") Object.values(o).forEach(walk); };
    walk(M.es);
    expect(vals.filter((v) => /l[ií]neas?\b/i.test(v))).toEqual([]);
  });
});

describe("meses antes de empezar", () => {
  const sueldo = Array.from({ length: 12 }, (_, i) => ({ lineId: "sueldo", month: i + 1, amountCents: 100000, manual: false }));
  const gasto = Array.from({ length: 12 }, (_, i) => ({ lineId: "home", month: i + 1, amountCents: 40000, manual: false }));
  const ls = [{ id: "sueldo", kind: "income" as const }, { id: "home", kind: "expense" as const }];

  it("planStartMonth: el mes de creación en la zona del usuario, solo si es el año del plan", () => {
    expect(planStartMonth("2026-12-02T10:00:00Z", 2026, "Australia/Sydney")).toBe(12);
    expect(planStartMonth("2026-12-02T10:00:00Z", 2027, "Australia/Sydney")).toBe(1);
    expect(planStartMonth("2026-12-02T10:00:00Z", 2025, "UTC")).toBe(1);
    expect(planStartMonth(null, 2026, "UTC")).toBe(1);
    expect(planStartMonth("basura", 2026, "UTC")).toBe(1);
    expect(planStartMonth("2026-03-15T00:00:00Z", 2026, "No/Existe")).toBe(3);
  });
  it("planStartMonth respeta la zona: 1 dic 23:30 UTC ya es 2 dic en Sídney, y 31 dic 23:00 UTC es enero en Sídney", () => {
    expect(planStartMonth("2026-11-30T23:30:00Z", 2026, "Australia/Sydney")).toBe(12);
    expect(planStartMonth("2026-11-30T23:30:00Z", 2026, "America/Bogota")).toBe(11);
    expect(planStartMonth("2026-12-31T23:00:00Z", 2026, "Australia/Sydney")).toBe(1); // ya es 1 ene 2027 allá: otro año
  });
  it("AC2: plan creado en diciembre, enero a noviembre no suman y el total es solo de diciembre", () => {
    const f = flowFrom(ls, [...sueldo, ...gasto], 12);
    expect(f.counted.filter(Boolean)).toHaveLength(1);
    expect(f.counted[11]).toBe(true);
    expect(f.total).toEqual({ income: 100000, expense: 40000, net: 60000 });
    expect(f.months[0].net).toBe(60000); // se calcula igual (para mostrarlo en gris)
    for (let m = 1; m <= 11; m++) expect(isBeforeStart(m, 12, f.counted)).toBe(true);
    expect(isBeforeStart(12, 12, f.counted)).toBe(false);
  });
  it("nota 'Antes de empezar': plan iniciado en noviembre, diciembre NO es anterior; octubre sí", () => {
    const f = flowFrom(ls, [...sueldo, ...gasto], 11);
    expect(isBeforeStart(12, 11, f.counted)).toBe(false);
    expect(isBeforeStart(11, 11, f.counted)).toBe(false);
    expect(isBeforeStart(10, 11, f.counted)).toBe(true);
  });
  it("inicio en enero: cuenta el año completo", () => {
    const f = flowFrom(ls, [...sueldo, ...gasto], 1);
    expect(f.total.net).toBe(12 * 60000);
    expect(f.counted.every(Boolean)).toBe(true);
  });
  it("AC3: un mes pasado escrito a mano sí suma (y solo ese)", () => {
    const cells = [...sueldo, ...gasto].map((c) => (c.lineId === "sueldo" && c.month === 10 ? { ...c, amountCents: 250000, manual: true } : c));
    const f = flowFrom(ls, cells, 12);
    expect(f.counted[9]).toBe(true);
    expect(f.counted[8]).toBe(false);
    expect(isBeforeStart(10, 12, f.counted)).toBe(false);
    expect(f.total).toEqual({ income: 350000, expense: 80000, net: 270000 });
  });
  it("una celda a mano de una línea que ya no está no cuenta", () => {
    const f = flowFrom(ls, [...sueldo, ...gasto, { lineId: "otra", month: 3, amountCents: 5, manual: true }], 12);
    expect(f.counted[2]).toBe(false);
  });
  it("buildGroups con counted: la fila y el grupo no suman los meses antes de empezar", () => {
    const f = flowFrom(ls, [...sueldo, ...gasto], 12);
    const state = toCellState([line("sueldo", "ingresos", "income"), line("home", "hogar", "expense")], [...sueldo, ...gasto]);
    const g = buildGroups(CATS.slice(0, 2), [line("sueldo", "ingresos", "income"), line("home", "hogar", "expense")], state, f.counted);
    expect(g[0].rows[0].total).toBe(100000);
    expect(g[0].total).toBe(100000);
    expect(g[0].totals[0]).toBe(100000); // la columna del mes se muestra igual
    expect(buildGroups(CATS.slice(0, 2), [line("sueldo", "ingresos", "income")], state)[0].total).toBe(1200000);
  });
  it("negativeMonths ignora los meses que no cuentan", () => {
    expect(negativeMonths([{ net: -5, counted: false }, { net: -5, counted: true }, { net: 5, counted: true }])).toBe(1);
    expect(negativeMonths([{ net: -5 }])).toBe(1);
  });
});

describe("ingreso recibido", () => {
  it("AC1: un ingreso con monto y sin movimiento se puede marcar y desmarcar, igual que un gasto", () => {
    expect(canMarkCell("income", true, 541800, "pending")).toBe(true);
    expect(canMarkCell("income", true, 541800, "paid_manual")).toBe(true);
    expect(canMarkCell("expense", true, 541800, "pending")).toBe(true);
  });
  it("no se marca si no hay monto, si lo cubrió un movimiento o si es solo lectura", () => {
    expect(canMarkCell("income", true, 0, "none")).toBe(false);
    expect(canMarkCell("income", true, 541800, "paid")).toBe(false);
    expect(canMarkCell("income", false, 541800, "pending")).toBe(false);
  });
  it("textos de Recibido y de pagos extra en es y en", () => {
    for (const l of ["es", "en"] as const) {
      expect(M[l].grid.received).toBeTruthy();
      expect(M[l].mes.markedIn).toContain("{name}");
      expect(M[l].mes.extraNote.income.fortnightly).toContain("{n}");
      expect(M[l].totals.netFrom).toContain("{month}");
    }
    expect(M.es.mes.extraNote.income.fortnightly).toBe("{month} tiene {n} pagos de {name} (te pagan cada 2 semanas).");
  });
});

describe("plan móvil: aviso de proyección", () => {
  const nets = (xs: number[]) => xs.map((net) => ({ net, counted: true }));
  it("avisa del primer mes futuro con flujo negativo, no del actual ni de los pasados", () => {
    const m = nets([-5, -5, 100, -34000, 50, -10, 0, 0, 0, 0, 0, -1]);
    // estamos en marzo de 2027 (mes 3): enero y febrero ya pasaron, marzo es el actual
    expect(projectionWarning(m, 2027, 2027, 3)).toEqual({ month: 4, missingCents: 34000 });
    expect(projectionWarning(m, 2027, 2027, 4)).toEqual({ month: 6, missingCents: 10 });
  });
  it("no avisa si ningún mes futuro es negativo, y cero no es negativo", () => {
    expect(projectionWarning(nets([-1, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5]), 2027, 2027, 1)).toBeNull();
    expect(projectionWarning(nets(Array(12).fill(-9)), 2027, 2027, 12)).toBeNull();
  });
  it("un año pasado nunca avisa; un año por venir los mira todos; los meses que no cuentan se saltan", () => {
    const m = nets(Array(12).fill(-9));
    expect(projectionWarning(m, 2026, 2027, 1)).toBeNull();
    expect(projectionWarning(m, 2028, 2027, 6)?.month).toBe(1);
    const skip = m.map((x, i) => ({ ...x, counted: i >= 4 }));
    expect(projectionWarning(skip, 2028, 2027, 6)?.month).toBe(5);
  });
});

describe("plan móvil: fecha bajo el concepto", () => {
  const L = (kind: "income" | "expense", frequency: LineLite["frequency"], firstPayDate: string | null) => ({ ...line("a", "hogar", kind), frequency, firstPayDate: firstPayDate as LineLite["firstPayDate"] });
  const tpl = { arrives: M.es.mobile.arrives, due: M.es.mobile.due };
  const tplEn = { arrives: M.en.mobile.arrives, due: M.en.mobile.due };
  it("un solo pago: ingreso 'Llega el', gasto 'Vence el'", () => {
    expect(payDateLabel(L("income", "monthly", "2026-01-03"), 2026, 12, "es", tpl)).toBe("Llega el 3 dic");
    expect(payDateLabel(L("expense", "monthly", "2026-01-05"), 2026, 12, "es", tpl)).toBe("Vence el 5 dic");
    expect(payDateLabel(L("income", "monthly", "2026-01-03"), 2026, 12, "en", tplEn)).toBe("Arrives Dec 3");
    expect(payDateLabel(L("expense", "monthly", "2026-01-05"), 2026, 12, "en", tplEn)).toBe("Due Dec 5");
  });
  it("varios pagos en el mes: lista de días", () => {
    expect(payDateLabel(L("income", "fortnightly", "2026-12-03"), 2026, 12, "es", tpl)).toBe("Llega el 3, 17 y 31 dic");
    expect(payDatesText(L("expense", "weekly", "2026-12-04"), 2026, 12, "es")).toBe("4, 11, 18 y 25 dic");
    expect(payDatesText(L("income", "fortnightly", "2026-12-03"), 2026, 12, "en")).toBe("Dec 3, 17 and 31");
  });
  it("sin fecha, o sin pago ese mes: nada", () => {
    expect(payDateLabel(L("expense", "monthly", null), 2026, 12, "es", tpl)).toBeNull();
    expect(payDateLabel(L("expense", "once", "2026-03-04"), 2026, 12, "es", tpl)).toBeNull();
  });
  it("mensual el 31 en un mes corto cae al último día", () => {
    expect(payDatesText(L("expense", "monthly", "2026-01-31"), 2026, 2, "es")).toBe("28 feb");
  });
});

describe("plan móvil: te falta marcar", () => {
  it("pendiente cuenta entero, con abonos lo que falta, pagado nada", () => {
    expect(missingToMark(18000, "pending", 18000)).toBe(18000);
    expect(missingToMark(18500, "partial", 12500)).toBe(12500);
    expect(missingToMark(18500, "paid_manual", 0)).toBe(0);
    expect(missingToMark(18500, "paid", 0)).toBe(0);
  });
});
