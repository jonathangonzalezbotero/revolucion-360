import { describe, expect, it } from "vitest";
import { isoWeekday, monthAmounts } from "@/lib/engine";
import {
  anchorPayDate, averageSummary, buildDrafts, cents, defaultAnswers, draftMonths, goalDate, initialOperation, monthlyAverage, pickCategory, readAnswers,
  summarize, visibleSteps, type Answers, type CatLite, type Ctx,
} from "@/app/(onboarding)/asistente/lib";
import { localeForNewUser, safeTimezone } from "@/app/(onboarding)/bienvenida/lib";

const labels: Ctx["labels"] = {
  income: "Trabajo",
  home: { rent: "Arriendo", mortgage: "Hipoteca", family: "Vivienda" },
  basics: { groceries: "Comida (supermercado)", utilities: "Luz, gas e internet", phone: "Teléfono", transport: "Transporte" },
  debts: { card: "Tarjeta de crédito", bnpl: "Afterpay / Zip", car: "Préstamo de auto", personal: "Préstamo personal" },
  debtTypes: { mortgage: "Hipoteca", student: "Préstamo estudiantil", family: "Deuda con familia o amigos", tax: "Impuestos atrasados", other: "Otra" },
  family: "Envío a mi familia", goal: "Meta",
};
const ctx: Ctx = { year: 2026, month: 11, today: "2026-11-24", remesas: true, labels };
const base = (): Answers => defaultAnswers({ payFrequency: "weekly", incomeName: "Trabajo", goalNames: [] });

describe("asistente: día de pago", () => {
  it("lleva un pago semanal al primer pago del año con el mismo día de la semana", () => {
    const first = anchorPayDate("2026-11-27", "weekly", 2026); // viernes
    expect(first).toBe("2026-01-02");
    expect(isoWeekday(first)).toBe(5);
    const months = monthAmounts({ frequency: "weekly", amountCents: 100, firstPayDate: first, year: 2026 });
    expect(months[0]).toBe(500); // enero tiene 5 viernes
    expect(months[1]).toBe(400);
    expect(months.reduce((a, b) => a + b, 0)).toBe(5200);
  });
  it("quincenal: conserva el ciclo de 14 días y suma 26 pagos", () => {
    const first = anchorPayDate("2026-11-27", "fortnightly", 2026);
    expect(first).toBe("2026-01-09");
    expect(monthAmounts({ frequency: "fortnightly", amountCents: 100, firstPayDate: first, year: 2026 }).reduce((a, b) => a + b, 0)).toBe(2600);
  });
  it("una fecha del año anterior avanza hasta el año del plan; una del 1 de enero se queda", () => {
    expect(anchorPayDate("2025-12-26", "weekly", 2026)).toBe("2026-01-02");
    expect(anchorPayDate("2026-01-01", "weekly", 2026)).toBe("2026-01-01");
    expect(anchorPayDate(null, "weekly", 2026)).toBe("2026-01-01");
  });
  it("mensual: mismo día, desde enero (los 12 meses tienen pago)", () => {
    const first = anchorPayDate("2026-11-30", "monthly", 2026);
    expect(first).toBe("2026-01-30");
    expect(monthAmounts({ frequency: "monthly", amountCents: 100, firstPayDate: first, year: 2026 })).toEqual(Array(12).fill(100));
  });
});

describe("asistente: respuestas → líneas del plan", () => {
  it("sin montos no crea nada", () => {
    const d = buildDrafts(base(), ctx);
    expect(d).toEqual({ accounts: [], assets: [], lines: [], debts: [], goals: [], freelance: false, mainFrequency: null });
  });

  it("ingreso semanal con su día de pago y gastos que siguen ese mismo día", () => {
    const a = base();
    a.incomes = [{ name: " Restaurante ", amount: "1,250", freq: "weekly", payDate: "2026-11-27", freelance: true }];
    a.home = { type: "rent", amount: "330", freq: "weekly" };
    a.basics.groceries.amount = "150";
    a.basics.phone.amount = "40";
    const d = buildDrafts(a, ctx);
    expect(d.freelance).toBe(true);
    expect(d.mainFrequency).toBe("weekly");
    expect(d.lines.map((l) => [l.group, l.name, l.kind, l.frequency, l.amountCents, l.firstPayDate])).toEqual([
      ["income", "Restaurante", "income", "weekly", 125000, "2026-01-02"],
      ["home", "Arriendo", "expense", "weekly", 33000, "2026-01-02"],
      ["basics", "Comida (supermercado)", "expense", "weekly", 15000, "2026-01-02"],
      ["basics", "Teléfono", "expense", "monthly", 4000, null],
    ]);
    // noviembre 2026 tiene 4 viernes: 6, 13, 20, 27
    const nov = summarize(d, 2026, 11);
    expect(nov.income).toBe(4 * 125000);
    expect(nov.home).toBe(4 * 33000);
    expect(nov.basics).toBe(4 * 15000 + 4000);
    expect(nov.expense).toBe(4 * 33000 + 4 * 15000 + 4000);
    expect(nov.net).toBe(nov.income - nov.expense);
    expect(nov.lines).toBe(4);
    // octubre tiene 5 viernes: el pago extra ya está
    expect(summarize(d, 2026, 10).income).toBe(5 * 125000);
  });

  it("un gasto semanal sin día de pago no cuenta 5 semanas todos los meses", () => {
    const a = base();
    a.incomes[0].amount = "1000";
    a.home.amount = "100";
    const home = buildDrafts(a, ctx).lines.find((l) => l.group === "home")!;
    expect(home.firstPayDate).toBe("2026-01-01");
    expect(draftMonths(home, 2026).reduce((x, y) => x + y, 0)).toBe(53 * 10000); // 2026 tiene 53 jueves
  });

  it("ingreso sin nombre usa el nombre sugerido; sin monto se ignora", () => {
    const a = base();
    a.incomes = [{ name: "", amount: "", freq: "weekly", payDate: "", freelance: true }, { name: "", amount: "3000", freq: "monthly", payDate: "", freelance: false }];
    const d = buildDrafts(a, ctx);
    expect(d.lines).toHaveLength(1);
    expect(d.lines[0]).toMatchObject({ name: "Trabajo", frequency: "monthly", firstPayDate: null, amountCents: 300000 });
    expect(d.freelance).toBe(false);
    expect(d.mainFrequency).toBe("monthly");
  });

  it("hipoteca: una sola línea de vivienda, unida a su deuda", () => {
    const a = base();
    a.incomes[0].amount = "2000";
    a.home = { type: "mortgage", amount: "900", freq: "fortnightly" };
    const d = buildDrafts(a, ctx);
    expect(d.debts).toEqual([{ name: "Hipoteca", kind: "loan", paymentCents: 90000, paymentFrequency: "fortnightly" }]);
    const home = d.lines.filter((l) => l.name === "Hipoteca");
    expect(home).toHaveLength(1);
    expect(home[0]).toMatchObject({ group: "home", debtRef: 0, frequency: "fortnightly" });
  });

  it("vivo con familia y sin monto: no hay línea de vivienda", () => {
    const a = base();
    a.home = { type: "family", amount: "", freq: "weekly" };
    expect(buildDrafts(a, ctx).lines).toEqual([]);
  });

  it("deudas: las marcadas se crean; la cuota va unida a su deuda; libres con nombre propio", () => {
    const a = base();
    a.debts.card = { on: true, amount: "120" };
    a.debts.bnpl = { on: true, amount: "" };          // marcada sin cuota: deuda sí, línea no
    a.debts.car = { on: false, amount: "500" };       // desmarcada: nada
    a.extraDebts = [{ name: "Deuda con mi tío", type: "family", amount: "200" }, { name: "", type: "tax", amount: "50" }, { name: "", type: "other", amount: "" }];
    const d = buildDrafts(a, ctx);
    expect(d.debts.map((x) => [x.name, x.kind, x.paymentCents])).toEqual([
      ["Tarjeta de crédito", "card", 12000], ["Afterpay / Zip", "bnpl", 0], ["Deuda con mi tío", "personal", 20000], ["Impuestos atrasados", "other", 5000],
    ]);
    expect(d.lines.map((l) => [l.name, l.debtRef, l.amountCents, l.frequency, l.firstPayDate])).toEqual([
      ["Tarjeta de crédito", 0, 12000, "monthly", null], ["Deuda con mi tío", 2, 20000, "monthly", null], ["Impuestos atrasados", 3, 5000, "monthly", null],
    ]);
    expect(summarize(d, 2026, 11).debts).toBe(37000);
  });

  it("familia: solo si las remesas están activas y dijo que sí", () => {
    const a = base();
    a.family = { on: true, amount: "300", freq: "monthly" };
    expect(buildDrafts(a, ctx).lines).toEqual([expect.objectContaining({ group: "family", name: "Envío a mi familia", amountCents: 30000 })]);
    expect(buildDrafts(a, { ...ctx, remesas: false }).lines).toEqual([]);
    a.family.on = false;
    expect(buildDrafts(a, ctx).lines).toEqual([]);
  });

  it("metas: con monto y fecha aportan cada mes desde hoy hasta su fecha; sin fecha solo se crea la meta", () => {
    const a = base();
    a.goals = [
      { name: "Viaje", amount: "7000", date: "2027-05" },   // 6 meses completos: nov a abr
      { name: "Carro", amount: "5000", date: "" },
      { name: "Salir de deudas", amount: "", date: "" },
      { name: "", amount: "", date: "" },                    // vacía: se ignora
      { name: "", amount: "900", date: "2026-12" },
    ];
    const d = buildDrafts(a, ctx);
    expect(d.goals).toEqual([
      { name: "Viaje", targetCents: 700000, targetDate: "2027-05-31", month: "2027-05" },
      { name: "Carro", targetCents: 500000, targetDate: null, month: "" },
      { name: "Salir de deudas", targetCents: 0, targetDate: null, month: "" },
      { name: "Meta", targetCents: 90000, targetDate: "2026-12-31", month: "2026-12" },
    ]);
    const viaje = d.lines.find((l) => l.goalRef === 0)!;
    expect(viaje).toMatchObject({ group: "goals", amountCents: Math.ceil(700000 / 6), fromMonth: 11, toMonth: 12, frequency: "monthly" });
    const m = draftMonths(viaje, 2026);
    expect(m.slice(0, 10)).toEqual(Array(10).fill(0)); // no aporta en los meses que ya pasaron
    expect(m[10]).toBe(viaje.amountCents);
    const corta = d.lines.find((l) => l.goalRef === 3)!;
    expect(corta).toMatchObject({ amountCents: 90000, fromMonth: 11, toMonth: 11 }); // 1 mes: todo en noviembre
    expect(d.lines.filter((l) => l.group === "goals")).toHaveLength(2);
    // el aporte a metas SÍ cuenta en lo que sale (así lo verá Inicio)
    expect(summarize(d, 2026, 11).expense).toBe(viaje.amountCents + 90000);
    expect(summarize(d, 2026, 12).goals).toBe(viaje.amountCents);
  });

  it("el promedio de la vista previa usa semanal × 52 ÷ 12", () => {
    expect(monthlyAverage(120000, "weekly")).toBe(520000);
    expect(monthlyAverage(120000, "fortnightly")).toBe(260000);
    expect(monthlyAverage(120000, "monthly")).toBe(120000);
    const a = base();
    a.incomes[0].amount = "1200";
    a.home.amount = "300";
    const s = averageSummary(buildDrafts(a, ctx));
    expect(s).toMatchObject({ income: 520000, home: 130000, expense: 130000, net: 390000, lines: 2 });
  });

  it("los montos se leen en centavos y nunca quedan negativos", () => {
    expect(cents("1,330.50")).toBe(133050);
    expect(cents("-50")).toBe(0);
    expect(cents("abc")).toBe(0);
    expect(cents("")).toBe(0);
  });

  it("la fecha de una meta en el pasado no cuenta", () => {
    expect(goalDate("2026-10", "2026-11-24")).toBeNull();
    expect(goalDate("2026-11", "2026-11-24")).toBe("2026-11-30");
    expect(goalDate("2028-02", "2026-11-24")).toBe("2028-02-29");
    expect(goalDate("2026-13", "2026-11-24")).toBeNull();
  });
});

describe("asistente: avance guardado y categorías", () => {
  it("retoma lo guardado si es válido; si no, empieza de cero", () => {
    const fallback = defaultAnswers({ payFrequency: "monthly", incomeName: "Trabajo", goalNames: ["Salir de deudas"] });
    expect(fallback.incomes[0].freq).toBe("monthly");
    expect(fallback.goals).toEqual([{ name: "Salir de deudas", amount: "", date: "" }]);
    const saved = { ...base(), step: "debts" as const };
    expect(readAnswers(JSON.parse(JSON.stringify(saved)), fallback).step).toBe("debts");
    expect(readAnswers({ step: "nope" }, fallback)).toBe(fallback);
    expect(readAnswers(undefined, fallback)).toBe(fallback);
  });
  it("el paso de familia desaparece sin remesas", () => {
    expect(visibleSteps(true)).toHaveLength(9);
    expect(visibleSteps(false)).toEqual(["accounts", "debts", "investments", "goals", "income", "home", "basics", "plan"]);
  });
  it("elige la categoría por tipo, aunque le hayan cambiado el nombre", () => {
    const cats: CatLite[] = [
      { id: "i", name: "Lo que entra", kind: "income", isBasic: false },
      { id: "v", name: "Carro", kind: "expense", isBasic: false },
      { id: "b", name: "Casa", kind: "expense", isBasic: true },
      { id: "f", name: "Familia y remesas", kind: "expense", isBasic: false },
      { id: "d", name: "Lo que debo", kind: "debt", isBasic: false },
      { id: "s", name: "Ahorro", kind: "saving", isBasic: false },
    ];
    expect(pickCategory(cats, "income")).toBe("i");
    expect(pickCategory(cats, "basic")).toBe("b");
    expect(pickCategory(cats, "family")).toBe("f");
    expect(pickCategory(cats, "debt")).toBe("d");
    expect(pickCategory(cats, "goal")).toBe("s"); // sin categoría de metas: va a ahorro
    expect(pickCategory(cats.filter((c) => c.id !== "b"), "basic")).toBe("v");
    expect(pickCategory(cats.filter((c) => c.id !== "f"), "family")).toBeNull(); // hay que crearla
    expect(pickCategory([], "income")).toBeNull();
  });
});

describe("bienvenida: zona horaria", () => {
  it("acepta una zona IANA real y, si no, usa la del país", () => {
    expect(safeTimezone("America/Bogota", "Australia/Sydney")).toBe("America/Bogota");
    expect(safeTimezone("Australia/Perth", "Australia/Sydney")).toBe("Australia/Perth");
    expect(safeTimezone("Marte/Olimpo", "Australia/Sydney")).toBe("Australia/Sydney");
    expect(safeTimezone("", "UTC")).toBe("UTC");
    expect(safeTimezone(undefined, "UTC")).toBe("UTC");
    expect(safeTimezone("+10:00", "Australia/Sydney")).toBe("Australia/Sydney");
  });
});

describe("bienvenida: idioma del país", () => {
  it("usuario nuevo en español y país en inglés: pasa a inglés", () => {
    expect(localeForNewUser({ step: "welcome", current: "es", countryDefault: "en" })).toBe("en");
  });
  it("país en español: no cambia nada", () => {
    expect(localeForNewUser({ step: "welcome", current: "es", countryDefault: "es" })).toBeNull();
  });
  it("nunca después del primer guardado ni si ya eligió inglés", () => {
    expect(localeForNewUser({ step: "wizard", current: "es", countryDefault: "en" })).toBeNull();
    expect(localeForNewUser({ step: "done", current: "es", countryDefault: "en" })).toBeNull();
    expect(localeForNewUser({ step: "welcome", current: "en", countryDefault: "es" })).toBeNull();
  });
});

describe("asistente: arranca con el plan que ya tienes y lo actualiza sin duplicar", async () => {
  const { answersFromPlan, draftPatch, goalChanged, hasLinks, isEmptyPatch, restOfPlan, withRest, amountText } = await import("@/app/(onboarding)/asistente/lib");
  type L = Parameters<typeof answersFromPlan>[0][number];
  const ln = (id: string, name: string, kind: "income" | "expense", amountCents: number, extra: Partial<L> = {}): L =>
    ({ id, name, kind, frequency: "monthly", amountCents, firstPayDate: null, debtId: null, goalId: null, ...extra });
  const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const lines: L[] = [
    ln(U(1), "Sueldo", "income", 135450, { frequency: "weekly", firstPayDate: "2026-01-02" }),
    ln(U(2), "Bono", "income", 500000, { frequency: "once", firstPayDate: "2026-12-01" }),     // único: no lo representa
    ln(U(3), "Arriendo", "expense", 33250, { frequency: "weekly", firstPayDate: "2026-01-05" }),  // lunes, no el día del sueldo
    ln(U(4), "súper", "expense", 15000, { frequency: "weekly", firstPayDate: "2026-01-02" }),
    ln(U(5), "Teléfono", "expense", 4050),
    ln(U(6), "Tarjeta de crédito", "expense", 20000, { debtId: "d1" }),
    ln(U(7), "Préstamo de mi tío", "expense", 10000, { debtId: "d2" }),
    ln(U(8), "Viaje", "expense", 116667, { goalId: "g1" }),
    ln(U(9), "Netflix", "expense", 2299),                                                         // otro nombre: no lo toca
    ln(U(10), "Envío a mi familia", "expense", 30000),
  ];
  const goals = [{ id: "g1", name: "Viaje a Colombia", targetCents: 700000, targetDate: "2027-05-31" }];
  const a = answersFromPlan(lines, goals, base(), labels, true);

  it("lee el plan → respuestas, con la línea de cada una", () => {
    expect(a.incomes).toEqual([{ name: "Sueldo", amount: "1354.50", freq: "weekly", payDate: "2026-01-02", freelance: false, lineId: U(1) }]);
    expect(a.home).toEqual({ type: "rent", amount: "332.50", freq: "weekly", lineId: U(3) });
    expect(a.basics.groceries).toEqual({ amount: "150", freq: "weekly", lineId: U(4) }); // nombre anterior: "súper" = "Súper"
    expect(a.basics.phone).toEqual({ amount: "40.50", freq: "monthly", lineId: U(5) });
    expect(a.basics.utilities.lineId).toBeUndefined();
    expect(a.debts.card).toEqual({ on: true, amount: "200", lineId: U(6) });
    expect(a.extraDebts).toEqual([{ name: "Préstamo de mi tío", type: "other", amount: "100", lineId: U(7) }]);
    expect(a.goals).toEqual([{ name: "Viaje a Colombia", amount: "7000", date: "2027-05", lineId: U(8) }]);
    expect(a.family).toEqual({ on: true, amount: "300", freq: "monthly", lineId: U(10) });
    expect(hasLinks(a)).toBe(true);
    expect(hasLinks(base())).toBe(false);
    expect(amountText(0)).toBe("");
  });

  it("reconoce el supermercado por su nombre nuevo y, si están los dos, prefiere el nuevo", () => {
    const nuevo = answersFromPlan([ln(U(20), "Comida (supermercado)", "expense", 9000)], [], base(), labels, false);
    expect(nuevo.basics.groceries).toEqual({ amount: "90", freq: "monthly", lineId: U(20) });
    const ambos = answersFromPlan([ln(U(21), "Súper", "expense", 5000), ln(U(22), "comida (supermercado)", "expense", 7000)], [], base(), labels, false);
    expect(ambos.basics.groceries.lineId).toBe(U(22));
  });

  it("abrir y guardar sin cambiar nada no cambia ninguna línea", () => {
    const d = buildDrafts(a, ctx);
    const byId = new Map(lines.map((l) => [l.id, { ...l, debtId: l.debtId ?? null, goalId: l.goalId ?? null }]));
    const linked = d.lines.filter((l) => l.lineId);
    expect(linked.length).toBe(8);
    for (const l of linked) {
      if (l.group === "goals") continue; // el aporte de una meta solo se recalcula si la meta cambia
      expect([l.name, draftPatch(l, byId.get(l.lineId!)!, ctx)]).toEqual([l.name, {}]);
    }
    expect(goalChanged(d.goals[0], goals[0])).toBe(false);
    expect(d.lines.every((l) => isEmptyPatch(l.lineId ? draftPatch(l, byId.get(l.lineId)!, ctx) : null) || l.group === "goals")).toBe(true);
  });

  it("solo cambia lo que cambiaste: monto, frecuencia, día de pago del ingreso o nombre que escribes tú", () => {
    const b = structuredClone(a);
    b.home.amount = "350";
    b.basics.groceries.freq = "monthly";
    b.incomes[0].payDate = "2026-11-24"; // martes: otro ciclo
    b.incomes[0].name = "Restaurante";
    const d = buildDrafts(b, ctx);
    const cur = (id: string) => ({ ...lines.find((l) => l.id === id)!, debtId: null, goalId: null });
    expect(draftPatch(d.lines.find((l) => l.lineId === U(3))!, cur(U(3)), ctx)).toEqual({ amountCents: 35000 }); // el lunes del arriendo se conserva
    expect(draftPatch(d.lines.find((l) => l.lineId === U(4))!, cur(U(4)), ctx)).toEqual({ frequency: "monthly", firstPayDate: null });
    expect(draftPatch(d.lines.find((l) => l.lineId === U(1))!, cur(U(1)), ctx)).toEqual({ name: "Restaurante", firstPayDate: "2026-01-06" });
    // Cambiar de arriendo a hipoteca renombra la línea de vivienda
    b.home.type = "mortgage";
    expect(draftPatch(buildDrafts(b, ctx).lines.find((l) => l.lineId === U(3))!, cur(U(3)), ctx)).toMatchObject({ name: "Hipoteca" });
    // La meta cambió de fecha: entonces sí se recalcula
    b.goals[0].date = "2027-11";
    expect(goalChanged(buildDrafts(b, ctx).goals[0], goals[0])).toBe(true);
  });

  it("las líneas que el asistente no cubre siguen contando en el resumen del mes", () => {
    const d = buildDrafts(a, ctx);
    const existing = lines.map((l) => ({ id: l.id, kind: l.kind, monthCents: l.id === U(2) ? 0 : l.id === U(9) ? 2299 : 1 }));
    expect(restOfPlan(existing, d)).toEqual({ income: 0, expense: 2299 });
    // Una fila que quitas deja su línea tal cual: pasa al resto
    const b = structuredClone(a);
    b.extraDebts = [];
    expect(restOfPlan(existing, buildDrafts(b, ctx)).expense).toBe(2300);
    const s = withRest(summarize(d, 2026, 11), { income: 100, expense: 2299 });
    expect(s.net).toBe(summarize(d, 2026, 11).net + 100 - 2299);
  });

  it("sin plan, arranca desde cero (no cambia el punto de partida)", () => {
    expect(answersFromPlan([], [], base(), labels, true)).toEqual(base());
    expect(answersFromPlan([lines[1]], [], base(), labels, true).incomes).toEqual(base().incomes); // solo un pago único: nada que leer
  });
});

describe("asistente: dos partes (patrimonio y flujo de caja)", async () => {
  const lib = await import("@/app/(onboarding)/asistente/lib");
  const { patrimonio } = await import("@/lib/engine");
  const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const pat = (d: ReturnType<typeof buildDrafts>, extra: Partial<Parameters<typeof lib.wealthSummary>[0]> = {}) =>
    lib.wealthSummary({ accounts: [], debts: [], assets: [], goals: [], coveredDebts: [], coveredGoals: [], ...extra }, d, ctx.today);

  it("orden de pasos y partes; cada paso de la parte 1 se puede saltar", () => {
    expect(visibleSteps(true)).toEqual(["accounts", "debts", "investments", "goals", "income", "home", "basics", "family", "plan"]);
    expect(visibleSteps(false)).not.toContain("family");
    expect(lib.PART1_STEPS.map((k) => lib.partOf(k))).toEqual([1, 1, 1, 1]);
    expect(lib.PART2_STEPS.map((k) => lib.partOf(k))).toEqual([2, 2, 2, 2, 2]);
    expect(lib.PART1_STEPS.every((k) => lib.canSkip(k))).toBe(true);
    expect(lib.PART2_STEPS.some((k) => lib.canSkip(k))).toBe(false);
    expect(base().step).toBe("accounts");
  });

  it("AC2: una tarjeta se guarda en negativo y el patrimonio la resta", () => {
    const a = base();
    a.accounts = [{ key: "k1", name: "Visa", kind: "card", amount: "1450" }, { key: "k2", name: "Ubank", kind: "bank", amount: "6250" }];
    const d = buildDrafts(a, ctx);
    expect(d.accounts.find((x) => x.name === "Visa")?.balanceCents).toBe(-145000);
    const p = pat(d);
    expect(p.cardsCents).toBe(145000);
    expect(p.totalCents).toBe(625000 - 145000);
  });

  it("la cuenta de empresa queda fuera del patrimonio y del pronóstico", () => {
    const a = base();
    a.accounts = [{ key: "k1", name: "Mi empresa", kind: "business", amount: "9000" }, { key: "k2", name: "Efectivo", kind: "cash", amount: "100" }];
    const d = buildDrafts(a, ctx);
    expect(d.accounts[0]).toMatchObject({ inNetworth: false, inForecast: false, balanceCents: 900000 });
    expect(d.accounts[1]).toMatchObject({ inNetworth: true, inForecast: true });
    expect(pat(d).totalCents).toBe(10000);
  });

  it("inversiones y bienes: el bien suma al patrimonio como bien, no como inversión", () => {
    const a = base();
    a.investments = [
      { name: "Stake", kind: "etf", amount: "3000", put: "2500", platform: "Stake", belonging: false },
      { name: "Mi carro", kind: "property", amount: "8000", put: "", platform: "Binance", belonging: true },
      { name: "", kind: "other", amount: "", put: "", platform: "", belonging: false },
    ];
    const d = buildDrafts(a, ctx);
    expect(d.assets).toEqual([
      { name: "Stake", kind: "etf", valueCents: 300000, putCents: 250000, platform: "Stake", belonging: false },
      { name: "Mi carro", kind: "property", valueCents: 800000, putCents: 800000, platform: null, belonging: true },
    ]);
    const p = pat(d);
    expect(p.investmentsCents).toBe(300000);
    expect(p.assetsCents).toBe(800000);
    expect(p.totalCents).toBe(1100000);
  });

  it("deudas con saldo y tasa; el saldo resta del patrimonio", () => {
    const a = base();
    a.debts.car = { on: true, amount: "400", balance: "12000", rate: "7.5" };
    const d = buildDrafts(a, ctx);
    expect(d.debts[0]).toMatchObject({ paymentCents: 40000, balanceCents: 1200000, rateBps: 750 });
    expect(pat(d).totalCents).toBe(-1200000);
  });

  it("AC3: una meta con cuenta propia queda ligada a la cuenta y en modo own", () => {
    const a = base();
    a.accounts = [{ key: "k1", name: "Ahorro viaje", kind: "savings", amount: "4600" }];
    a.goals = [{ name: "Ir a Colombia", amount: "10000", date: "", place: "own", account: "k1" }, { name: "Sin cuenta", amount: "", date: "" }];
    const d = buildDrafts(a, ctx);
    expect(d.goals[0]).toMatchObject({ accountKey: "k1", accountMode: "own" });
    expect(d.goals[1].accountKey).toBeUndefined();
    // elegir "En ninguna cuenta" no deja cuenta aunque quede una elegida
    a.goals[0] = { ...a.goals[0], place: undefined };
    expect(buildDrafts(a, ctx).goals[0].accountKey).toBeUndefined();
  });

  it("AC4: reabrir con cuentas existentes las cuenta, pero no las vuelve a crear", () => {
    const existing = {
      accounts: [
        { id: U(1), name: "Ubank", kind: "bank" as const, balanceCents: 625000, inNetworth: true },
        { id: U(2), name: "NAB Visa", kind: "card" as const, balanceCents: -118000, inNetworth: true },
      ],
      debts: [{ id: U(3), name: "Préstamo del carro", balanceCents: 500000 }],
      assets: [{ id: U(4), name: "Super", valueCents: 2000000, belonging: false, retirement: true }],
      goals: [], coveredDebts: [], coveredGoals: [],
    };
    const d = buildDrafts(base(), ctx); // no agregó nada
    expect(d.accounts).toEqual([]);
    expect(d.assets).toEqual([]);
    const p = pat(d, existing);
    expect(p.accountsCents).toBe(625000);
    expect(p.cardsCents).toBe(118000);
    expect(p.retirementCents).toBe(2000000);
    expect(p.totalCents).toBe(625000 - 118000 + 2000000 - 500000);
    expect(p).toEqual(patrimonio({
      accounts: existing.accounts.map((x) => ({ id: x.id, kind: x.kind, balanceCents: x.balanceCents, balanceDate: ctx.today, inNetworth: true, inForecast: true })),
      investments: [{ valueCents: 2000000, retirement: true }], assets: [], debts: [{ balanceCents: 500000 }],
    }));
    // una deuda ligada a una línea del plan (ya existe) no se cuenta dos veces
    const linked = base();
    linked.debts.car = { on: true, amount: "400", balance: "9999", lineId: U(5) };
    expect(pat(buildDrafts(linked, ctx), existing).totalCents).toBe(p.totalCents);
  });

  it("inversión: vale hoy vacío = lo puesto; plataforma escrita a mano; operación inicial por saldo", () => {
    const a = base();
    a.investments = [
      { name: "VOO", kind: "etf", amount: "", put: "1000", platform: "  Otra app ", belonging: false },
      { name: "Vieja", kind: "crypto", amount: "500", put: "", platform: "", belonging: false },
    ];
    const d = buildDrafts(a, ctx);
    expect(d.assets[0]).toMatchObject({ valueCents: 100000, putCents: 100000, platform: "Otra app" });
    expect(d.assets[1]).toMatchObject({ valueCents: 50000, putCents: 50000, platform: null });
    expect(initialOperation(d.assets[0], "u1", "a1", ctx.today)).toEqual({
      user_id: "u1", asset_id: "a1", date: ctx.today, kind: "buy", amount_cents: 100000, source: "manual", quantity: null, unit_price_cents: null,
    });
    expect(initialOperation({ putCents: 0 }, "u1", "a1", ctx.today)).toBeNull();
  });
  it("AC5: un borrador viejo (sin cuentas ni inversiones) con step income sigue funcionando; un paso desconocido empieza en Cuentas", () => {
    const old = JSON.parse(JSON.stringify(base())) as Record<string, unknown>;
    delete old.accounts;
    delete old.investments;
    old.step = "income";
    const r = readAnswers(old, base());
    expect(r.step).toBe("income");
    expect(r.accounts).toEqual([]);
    expect(r.investments).toEqual([]);
    expect(readAnswers({ ...old, step: "paso-que-ya-no-existe" }, base()).step).toBe("accounts");
  });
});
