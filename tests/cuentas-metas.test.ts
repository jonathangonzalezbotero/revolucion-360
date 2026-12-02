// Cálculos propios de Cuentas y Metas (los del motor se prueban en engine.test.ts).
import { describe, expect, it } from "vitest";
import { expectedBalance, goalPlan, monthsUntil, type AccountLite } from "@/lib/engine";
import { balanceCheck, cardBalance, defaultsFor, initialOf, KINDS, transferBalances, transferError, transferRows } from "@/app/(app)/cuentas/lib";
import {
  accountConflict, atFreeLimit, canUse, customKind, endOfMonth, entryEditable, fundTaken, goalStatus, groupByMonth, HISTORY_RECENT, isYm, kindLabel, monthOptions, objectiveSuggestions, pendingMilestones, planRange, resolveAccount, resolveFund, resolveTargetDate, savedFor, sortGoals, typeOf, visibleEntries, whenLabel, ymOf,
} from "@/app/(app)/metas/lib";
import { wantedEntries, type SyncGoal, type SyncTx } from "@/lib/engine/metas";
import { readObjectives, withObjectives, withoutObjective } from "@/app/(onboarding)/bienvenida/lib";

describe("cuentas", () => {
  it("la cuenta de empresa nace fuera del patrimonio y de la proyección", () => {
    expect(defaultsFor("business")).toEqual({ inNetworth: false, inForecast: false });
    for (const k of ["bank", "savings", "card", "cash", "other"] as const) expect(defaultsFor(k)).toEqual({ inNetworth: true, inForecast: true });
  });

  it("aviso de saldo: te faltan por registrar, registraste de más o cuadra", () => {
    // regla cerrada: $5,000 el 1 nov −$1,330 +$5,418 = $9,088 esperado
    const acc: AccountLite = { id: "a", kind: "bank", balanceCents: 500_000, balanceDate: "2026-11-01", inNetworth: true, inForecast: true };
    const expected = expectedBalance(acc, [
      { accountId: "a", date: "2026-11-03", amountCents: -133_000 }, { accountId: "a", date: "2026-11-05", amountCents: 541_800 },
      { accountId: "a", date: "2026-11-01", amountCents: -9_900 }, // mismo día del saldo: ya está incluido
      { accountId: "b", date: "2026-11-04", amountCents: -50_000 },
    ]);
    expect(expected).toBe(908_800);
    expect(balanceCheck(908_800, expected)).toEqual({ state: "ok", cents: 0 });
    expect(balanceCheck(901_800, expected)).toEqual({ state: "missing", cents: 7_000 });   // tiene menos: le faltan $70 de gastos por registrar
    expect(balanceCheck(910_000, expected)).toEqual({ state: "extra", cents: 1_200 });
    expect(balanceCheck(908_750, expected).state).toBe("ok");                               // menos de $1 no se avisa
    expect(balanceCheck(908_700, expected)).toEqual({ state: "missing", cents: 100 });
  });

  it("aviso de saldo en tarjetas (negativo)", () => {
    expect(balanceCheck(-192_000, -180_000)).toEqual({ state: "missing", cents: 12_000 });   // debe más de lo que dicen sus movimientos
    expect(balanceCheck(-150_000, -180_000)).toEqual({ state: "extra", cents: 30_000 });
  });

  it("transferencia: valida cuentas distintas y monto positivo", () => {
    expect(transferError("a", "a", 100)).toBe("same");
    expect(transferError("", "b", 100)).toBe("same");
    expect(transferError("a", "b", null)).toBe("amount");
    expect(transferError("a", "b", 0)).toBe("amount");
    expect(transferError("a", "b", -500)).toBe("amount");
    expect(transferError("a", "b", 30_000)).toBeNull();
  });

  it("transferencia: dos movimientos con el mismo par que suman cero", () => {
    const [out, inn] = transferRows("u1", { id: "a", name: "Día a día" }, { id: "b", name: "Ahorro" }, 30_000, "2026-11-24", "pair-1", { to: "Transferencia a {name}", from: "Transferencia desde {name}" });
    expect(out).toMatchObject({ user_id: "u1", account_id: "a", amount_cents: -30_000, kind: "transfer", transfer_pair_id: "pair-1", date: "2026-11-24", description: "Transferencia a Ahorro", status: "ok", source: "manual" });
    expect(inn).toMatchObject({ user_id: "u1", account_id: "b", amount_cents: 30_000, kind: "transfer", transfer_pair_id: "pair-1", description: "Transferencia desde Día a día" });
    expect(out.amount_cents + inn.amount_cents).toBe(0);
    // y mueve el saldo esperado de las dos cuentas (por eso no se filtra con `counts`)
    const txs = [out, inn].map((r) => ({ accountId: r.account_id, date: r.date, amountCents: r.amount_cents }));
    const base = { kind: "bank" as const, balanceDate: "2026-11-01", inNetworth: true, inForecast: true };
    expect(expectedBalance({ ...base, id: "a", balanceCents: 100_000 }, txs)).toBe(70_000);
    expect(expectedBalance({ ...base, id: "b", balanceCents: 0 }, txs)).toBe(30_000);
  });

  it("tarjetas: un saldo positivo se guarda en negativo (lo que debe)", () => {
    expect(cardBalance("card", 192_000)).toBe(-192_000);
    expect(cardBalance("card", -192_000)).toBe(-192_000);
    expect(cardBalance("card", 0)).toBe(0);
    expect(cardBalance("bank", 192_000)).toBe(192_000);
    expect(cardBalance("other", 5_000)).toBe(5_000);
    expect(KINDS).toContain("other");
  });

  it("transferencia: mueve los dos saldos escritos y, con fecha de hoy, no se cuenta doble", () => {
    const next = transferBalances(234_000, 685_000, 30_000);
    expect(next).toEqual({ from: 204_000, to: 715_000 });
    expect(next.from + next.to).toBe(234_000 + 685_000);
    // pagar la tarjeta: la deuda baja
    expect(transferBalances(234_000, -192_000, 50_000)).toEqual({ from: 184_000, to: -142_000 });
    // el saldo queda con fecha de hoy y el movimiento también: el esperado es el mismo saldo
    const today = "2026-11-24";
    const acc: AccountLite = { id: "a", kind: "bank", balanceCents: next.from, balanceDate: today, inNetworth: true, inForecast: true };
    expect(expectedBalance(acc, [{ accountId: "a", date: today, amountCents: -30_000 }])).toBe(204_000);
  });

  it("inicial del cuadro de la cuenta", () => {
    expect(initialOf("  ubank spend")).toBe("U");
    expect(initialOf("")).toBe("");
  });
});

describe("metas", () => {
  const today = "2026-11-24";

  it("el mes elegido se guarda al último día: reproduce los meses del mockup", () => {
    expect(endOfMonth("2027-12")).toBe("2027-12-31");
    expect(endOfMonth("2028-02")).toBe("2028-02-29"); // bisiesto
    expect(endOfMonth("2027-02")).toBe("2027-02-28");
    expect(monthsUntil(today, endOfMonth("2027-03"))).toBe(4);
    expect(monthsUntil(today, endOfMonth("2027-06"))).toBe(7);
    expect(monthsUntil(today, endOfMonth("2027-12"))).toBe(13);
    expect(monthsUntil(today, endOfMonth("2028-12"))).toBe(25);
  });

  it("opciones de mes: desde el mes actual, cruzando años", () => {
    const o = monthOptions(today, 15);
    expect(o).toHaveLength(15);
    expect(o[0]).toBe("2026-11");
    expect(o[1]).toBe("2026-12");
    expect(o[2]).toBe("2027-01");
    expect(o[14]).toBe("2028-01");
    expect(monthOptions(today)).toHaveLength(72);
    expect(o.every(isYm)).toBe(true);
  });

  it("fecha que se guarda: sin mes no hay fecha; si el mes no cambia conserva el día", () => {
    expect(resolveTargetDate("", null)).toBeNull();
    expect(resolveTargetDate("2027-13", null)).toBeNull();
    expect(resolveTargetDate("2027-03", null)).toBe("2027-03-31");
    expect(resolveTargetDate("2027-03", "2027-03-01")).toBe("2027-03-01");
    expect(resolveTargetDate("2027-04", "2027-03-01")).toBe("2027-04-30");
    expect(ymOf("2027-03-01")).toBe("2027-03");
    expect(whenLabel("2027-12-31")).toBe("Dic 2027");
    expect(whenLabel("2027-12", "en")).toBe("Dec 2027");
  });

  it("tipo libre: reconoce las sugerencias en los dos idiomas", () => {
    const labels = [
      { trip: "Viaje", fund: "Fondo de emergencia", buy: "Comprar algo", debt: "Pagar una deuda", invest: "Inversión", other: "Otra" },
      { trip: "Trip", fund: "Emergency fund", buy: "Buy something", debt: "Pay off a debt", invest: "Investment", other: "Other" },
    ];
    expect(typeOf("Viaje", labels)).toBe("trip");
    expect(typeOf(" fondo de emergencia ", labels)).toBe("fund");
    expect(typeOf("Investment", labels)).toBe("invest");
    expect(typeOf("Mascota", labels)).toBe("other");
    expect(typeOf("", labels)).toBe("other");
  });

  it("límite del plan Gratis: solo aplica a Gratis y desde el tope", () => {
    expect(atFreeLimit("free", 1, 2)).toBe(false);
    expect(atFreeLimit("free", 2, 2)).toBe(true);
    expect(atFreeLimit("free", 3, 2)).toBe(true);
    expect(atFreeLimit("pro", 9, 2)).toBe(false);
    expect(atFreeLimit("free", 0, 0)).toBe(true);
  });

  it("línea del plan: del mes actual hasta la fecha, sin salir del año en curso", () => {
    expect(planRange(today, "2027-03-31")).toEqual({ fromMonth: 11, toMonth: 12 }); // la meta sigue el año próximo
    expect(planRange(today, "2026-12-31")).toEqual({ fromMonth: 11, toMonth: 12 });
    expect(planRange("2026-03-10", "2026-08-31")).toEqual({ fromMonth: 3, toMonth: 8 });
    expect(planRange(today, "2026-11-30")).toEqual({ fromMonth: 11, toMonth: 11 });
    expect(planRange(today, "2026-06-30")).toEqual({ fromMonth: 11, toMonth: 11 });   // fecha vencida este año
    expect(planRange(today, "2025-06-30")).toEqual({ fromMonth: 11, toMonth: 11 });   // fecha vencida de otro año
  });

  it("estado de la meta", () => {
    const st = (target: number, entries: number[], date: string | null) => goalStatus(goalPlan(target, entries, date, today), target, date, today);
    expect(st(0, [50_000], "2027-12-31")).toBe("setup");            // sin monto
    expect(st(300_000, [100_000], null)).toBe("noDate");            // una meta sin fecha no calcula aporte
    expect(st(300_000, [200_000, 100_000], null)).toBe("reached");
    expect(st(300_000, [400_000, -50_000], "2027-12-31")).toBe("reached");
    expect(st(300_000, [140_000], "2027-12-31")).toBe("saving");
    expect(st(300_000, [140_000], "2026-06-30")).toBe("late");
  });

  it("aporte mensual y semanal con la fecha del selector", () => {
    // $5,118 − $1,200 ahorrados = $3,918 en 13 meses → $301.39 al mes (se redondea hacia arriba al centavo)
    const gp = goalPlan(511_800, [120_000], endOfMonth("2027-12"), today);
    expect(gp.remainingCents).toBe(391_800);
    expect(gp.monthsLeft).toBe(13);
    expect(gp.monthlyCents).toBe(30_139);
    expect(gp.weeklyCents).toBe(Math.ceil((30_139 * 12) / 52));
    expect(goalPlan(511_800, [120_000], null, today).monthlyCents).toBeNull();
  });

  it("usar dinero: nunca más de lo ahorrado", () => {
    expect(canUse(50_000, 120_000)).toBe(true);
    expect(canUse(120_000, 120_000)).toBe(true);
    expect(canUse(120_001, 120_000)).toBe(false);
    expect(canUse(0, 120_000)).toBe(false);
    expect(canUse(100, 0)).toBe(false);
  });
});

describe("metas: objetivos de la bienvenida, tipo legible y orden (25 nov 2026)", () => {
  const es = { trip: "Viaje", fund: "Fondo de emergencia", buy: "Comprar algo", debt: "Pagar una deuda", invest: "Inversión", other: "Otra" };
  const en = { trip: "Trip", fund: "Emergency fund", buy: "Buy something", debt: "Pay off a debt", invest: "Investment", other: "Other" };
  const labels = [es, en];

  it("la clave de un objetivo nunca se muestra: se traduce a un tipo", () => {
    expect(typeOf("invest", labels)).toBe("invest");
    expect(typeOf("debts", labels)).toBe("debt");
    expect(typeOf("emergency", labels)).toBe("fund");
    expect(typeOf("business", labels)).toBe("other");
    expect(kindLabel("business", es, labels)).toBe("Otra");
    expect(kindLabel("clarity", en, labels)).toBe("Other");
    expect(kindLabel("invest", es, labels)).toBe("Inversión");
    expect(kindLabel("trip", es, labels)).toBe("Viaje");
    expect(kindLabel("", es, labels)).toBe("Otra");
  });

  it("un tipo reconocido sale en el idioma de la pantalla; uno escrito a mano, tal cual", () => {
    expect(kindLabel("Trip", es, labels)).toBe("Viaje");
    expect(kindLabel("Fondo de emergencia", en, labels)).toBe("Emergency fund");
    expect(kindLabel("Other", es, labels)).toBe("Otra");
    expect(kindLabel("Mascota", en, labels)).toBe("Mascota");
    expect(customKind("Mascota", labels)).toBe("Mascota");
    expect(customKind("business", labels)).toBe("");
    expect(customKind("Otra", labels)).toBe("");
    expect(customKind("Viaje", labels)).toBe("");
  });

  it("orden: primero las que tienen ahorro (de mayor a menor), después las de $0 en su orden", () => {
    const g = (id: string, savedCents: number) => ({ id, savedCents });
    const out = sortGoals([g("a", 0), g("b", 5_000), g("c", 0), g("d", 120_000), g("e", 5_000), g("f", -300)]);
    expect(out.map((x) => x.id)).toEqual(["d", "b", "e", "a", "c", "f"]);
    expect(sortGoals([])).toEqual([]);
  });

  it("sugerencias: solo los objetivos guardados en el perfil, con su tipo para prellenar", () => {
    expect(objectiveSuggestions({})).toEqual([]);
    expect(objectiveSuggestions({ objectives: "invest" })).toEqual([]);
    expect(objectiveSuggestions({ objectives: ["business", "raro", "invest", "invest", 3] })).toEqual([
      { key: "invest", type: "invest" }, { key: "business", type: "other" },
    ]);
    expect(objectiveSuggestions({ objectives: ["emergency", "debts"] }).map((x) => x.type)).toEqual(["debt", "fund"]);
  });

  it("crear o descartar una sugerencia la quita del perfil sin tocar las demás preferencias", () => {
    const prefs = withObjectives({ notify: { close: true } }, ["invest", "trip", "nada"]);
    expect(prefs).toEqual({ notify: { close: true }, objectives: ["trip", "invest"] });
    const after = withoutObjective(prefs, "invest");
    expect(after).toEqual({ notify: { close: true }, objectives: ["trip"] });
    expect(readObjectives(withoutObjective(after, "trip"))).toEqual([]);
  });
});

describe("metas: dónde guardas esta plata", () => {
  it("cuenta propia: lo ahorrado es el saldo de la cuenta (los aportes no cuentan); compartida o sin cuenta: los aportes", () => {
    expect(savedFor("own", 250_000, [10_000, 20_000])).toBe(250_000);
    expect(savedFor("own", -5_000, [10_000])).toBe(0);
    expect(savedFor("shared", 250_000, [10_000, 20_000, -5_000])).toBe(25_000);
    expect(savedFor(null, 250_000, [10_000])).toBe(10_000);
    // el avance de una meta de cuenta propia sale del saldo también en el plan
    expect(goalPlan(1_000_000, [savedFor("own", 250_000, [])], null, "2026-12-01").progress).toBeCloseTo(0.25);
  });

  it("cuenta y modo: sin cuenta no hay modo; modo sin cuenta falla; cuenta sin modo (dato viejo) queda compartida", () => {
    expect(resolveAccount({ accountId: "", accountMode: null })).toEqual({ accountId: null, accountMode: null });
    expect(resolveAccount({ accountId: "", accountMode: "own" })).toBeNull();
    expect(resolveAccount({ accountId: "a1", accountMode: "own" })).toEqual({ accountId: "a1", accountMode: "own" });
    expect(resolveAccount({ accountId: "a1", accountMode: "shared" })).toEqual({ accountId: "a1", accountMode: "shared" });
    expect(resolveAccount({ accountId: "a1", accountMode: null })).toEqual({ accountId: "a1", accountMode: "shared" });
  });

  it("un solo fondo de emergencia: otra meta activa lo ocupa; la cumplida o la misma meta no", () => {
    const fund = { id: "f", isEmergencyFund: true, completed: false };
    const trip = { id: "t", isEmergencyFund: false, completed: false };
    expect(fundTaken([trip], null)).toBe(false);
    expect(fundTaken([fund, trip], null)).toBe(true);
    expect(fundTaken([fund, trip], "f")).toBe(false); // editando el propio fondo
    expect(fundTaken([{ ...fund, completed: true }, trip], null)).toBe(false);
  });

  it("transferencia a la cuenta de una meta propia no crea aporte; a una compartida, sí (como syncGoalLinks)", () => {
    const tx: SyncTx = { id: "x", accountId: "acc", date: "2026-12-02", amountCents: 50_000, kind: "transfer", pairId: null, deleted: false, isSplit: false, goalId: null, goalRole: null };
    const goal = (mode: "own" | "shared"): SyncGoal => ({ id: "g", accountId: mode === "own" ? null : "acc", linkedOn: "2026-12-01", archived: false, completed: false }); // syncGoalLinks: own → sin cuenta
    expect(wantedEntries([tx], [goal("own")], []).size).toBe(0);
    expect(wantedEntries([tx], [goal("shared")], []).get("x")).toMatchObject({ goalId: "g", amountCents: 50_000, kind: "auto" });
  });
});

describe("metas: cuenta propia, fondo y hitos (reglas nuevas)", () => {
  const g = (id: string, accountId: string | null, accountMode: string | null, completed = false) => ({ id, name: `M${id}`, accountId, accountMode, completed });
  it("una cuenta propia es de una sola meta activa", () => {
    expect(accountConflict([g("1", "a", "own")], "a", "own", null)).toEqual({ name: "M1", reason: "own" });
    expect(accountConflict([g("1", "a", "own")], "a", "shared", null)).toEqual({ name: "M1", reason: "own" });
    expect(accountConflict([g("1", "a", "shared")], "a", "own", null)).toEqual({ name: "M1", reason: "shared" });
    expect(accountConflict([g("1", "a", null)], "a", "own", null)?.reason).toBe("shared");      // dato viejo = compartida
    expect(accountConflict([g("1", "a", "shared"), g("2", "a", "shared")], "a", "shared", null)).toBeNull();
    expect(accountConflict([g("1", "a", "own")], "a", "own", "1")).toBeNull();                  // editándose a sí misma
    expect(accountConflict([g("1", "a", "own", true)], "a", "own", null)).toBeNull();           // cumplida: libera la cuenta
    expect(accountConflict([g("1", "b", "own")], "a", "own", null)).toBeNull();
  });
  it("fondo: sin cambio de tipo se conserva; la regla solo al pasar de no-fondo a fondo", () => {
    expect(resolveFund({ curIsFund: true, curType: "fund", newType: "fund", wantsFund: true })).toEqual({ isFund: true, checkOther: false });
    expect(resolveFund({ curIsFund: true, curType: "other", newType: "other", wantsFund: false })).toEqual({ isFund: true, checkOther: false }); // fondo viejo con otro tipo
    expect(resolveFund({ curIsFund: false, curType: "trip", newType: "fund", wantsFund: true })).toEqual({ isFund: true, checkOther: true });
    expect(resolveFund({ curIsFund: true, curType: "fund", newType: "trip", wantsFund: false })).toEqual({ isFund: false, checkOther: false });
    expect(resolveFund({ curIsFund: true, curType: "trip", newType: "fund", wantsFund: true })).toEqual({ isFund: true, checkOther: false });
  });
  it("solo se piden los hitos cruzados que no estén dados", () => {
    expect(pendingMilestones("g", [25, 50, 75], new Set(["g:25", "x:50"]))).toEqual([50, 75]);
    expect(pendingMilestones("g", [25], new Set(["g:25"]))).toEqual([]);
    expect(pendingMilestones("g", [], new Set())).toEqual([]);
  });
});

describe("historial de metas: qué aportes se editan", () => {
  it("solo los hechos a mano (manual o used sin movimiento)", () => {
    expect(entryEditable({ kind: "manual", transactionId: null })).toBe(true);
    expect(entryEditable({ kind: "used", transactionId: null })).toBe(true);
  });
  it("nunca los automáticos, los que vienen de un movimiento ni lo que sobró", () => {
    expect(entryEditable({ kind: "auto", transactionId: null })).toBe(false);
    expect(entryEditable({ kind: "tx_in", transactionId: "t1" })).toBe(false);
    expect(entryEditable({ kind: "leftover", transactionId: null })).toBe(false);
    expect(entryEditable({ kind: "manual", transactionId: "t1" })).toBe(false);
    expect(entryEditable({ kind: "used", transactionId: "t1" })).toBe(false);
  });
});

describe("historial de metas: cuántos aportes se ven", () => {
  const list = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  it("muestra los últimos 5 y dice cuántos quedan ocultos", () => {
    expect(visibleEntries(list(12), false)).toEqual({ shown: [1, 2, 3, 4, 5], hidden: 7 });
  });
  it("con 5 o menos se ven todos", () => {
    expect(visibleEntries(list(5), false)).toEqual({ shown: list(5), hidden: 0 });
    expect(visibleEntries([], false)).toEqual({ shown: [], hidden: 0 });
  });
  it("Ver todo muestra todos", () => {
    expect(visibleEntries(list(12), true)).toEqual({ shown: list(12), hidden: 0 });
  });
});

describe("historial de una meta por meses", () => {
  const e = (id: string, date: string, amountCents: number) => ({ id, date, amountCents });
  it("agrupa por mes, el más reciente primero, con el total con signo", () => {
    const g = groupByMonth([e("a", "2026-11-20", 20000), e("b", "2026-11-03", 10000), e("c", "2026-10-15", 50000), e("d", "2026-10-01", -20000), e("e", "2025-12-31", 7000)]);
    expect(g.map((x) => [x.key, x.year, x.month, x.totalCents, x.entries.length])).toEqual([["2026-11", 2026, 11, 30000, 2], ["2026-10", 2026, 10, 30000, 2], ["2025-12", 2025, 12, 7000, 1]]);
  });
  it("conserva el orden recibido dentro del mes y ordena meses aunque lleguen mezclados", () => {
    const g = groupByMonth([e("a", "2026-09-02", 1), e("b", "2026-11-02", 2), e("c", "2026-09-01", 3)]);
    expect(g.map((x) => x.key)).toEqual(["2026-11", "2026-09"]);
    expect(g[1].entries.map((x) => x.id)).toEqual(["a", "c"]);
  });
  it("sin movimientos no hay grupos; la lista reciente muestra hasta 20", () => {
    expect(groupByMonth([])).toEqual([]);
    expect(HISTORY_RECENT).toBe(20);
  });
});
