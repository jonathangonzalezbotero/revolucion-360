import { describe, expect, it } from "vitest";
import { accountLine } from "@/app/(app)/cuentas/lib";

describe("accountLine", () => {
  it("meta propia: saldo / monto, tope 100 %", () => {
    const g = [{ id: "g1", name: "Ir a Colombia", targetCents: 600000, mode: "own" as const }];
    expect(accountLine(240000, g, {})).toEqual({ kind: "own", goalName: "Ir a Colombia", pct: 40 });
    expect(accountLine(900000, g, {})).toMatchObject({ pct: 100 });
  });
  it("compartida: apartado por meta y libre", () => {
    const g = [{ id: "a", name: "Fondo de emergencia", targetCents: 1, mode: "shared" as const }, { id: "b", name: "Carro nuevo", targetCents: 1, mode: "shared" as const }];
    const l = accountLine(400000, g, { a: 200000, b: 80000 });
    expect(l).toMatchObject({ kind: "shared", freeCents: 120000, overCents: 0 });
    expect(l && l.kind === "shared" && l.parts.map((p) => p.savedCents)).toEqual([200000, 80000]);
  });
  it("sin metas: null", () => expect(accountLine(100, [], {})).toBeNull());
  it("apartaste de más", () => {
    const g = [{ id: "a", name: "A", targetCents: 1, mode: "shared" as const }];
    expect(accountLine(50000, g, { a: 80000 })).toMatchObject({ freeCents: 0, overCents: 30000 });
  });
});

import { accountAllowsGoals, linkGoalCheck, type LinkGoal } from "@/app/(app)/cuentas/lib";

describe("accountAllowsGoals", () => {
  it("tarjetas y empresa no; el resto sí", () => {
    expect(accountAllowsGoals("card")).toBe(false);
    expect(accountAllowsGoals("business")).toBe(false);
    for (const k of ["bank", "savings", "cash", "other"] as const) expect(accountAllowsGoals(k)).toBe(true);
  });
});

describe("linkGoalCheck", () => {
  const goal = (id: string, over: Partial<LinkGoal> = {}): LinkGoal => ({ id, name: id, accountId: null, accountMode: null, completed: false, ...over });
  const base = { kind: "savings" as const, archived: false, accountId: "acc" };
  it("AC1: une el fondo como propia en una cuenta libre", () => {
    expect(linkGoalCheck({ ...base, goals: [goal("fondo")], goalId: "fondo", mode: "own" })).toEqual({ ok: true });
  });
  it("AC2: con una propia ya unida no deja unir otra (ni propia ni compartida)", () => {
    const goals = [goal("fondo", { accountId: "acc", accountMode: "own" }), goal("carro")];
    expect(linkGoalCheck({ ...base, goals, goalId: "carro", mode: "shared" })).toEqual({ ok: false, error: "own", name: "fondo" });
    expect(linkGoalCheck({ ...base, goals, goalId: "carro", mode: "own" })).toMatchObject({ ok: false, error: "own" });
  });
  it("propia no cabe si ya hay compartidas; compartidas entre sí sí", () => {
    const goals = [goal("a", { accountId: "acc", accountMode: "shared" }), goal("b")];
    expect(linkGoalCheck({ ...base, goals, goalId: "b", mode: "own" })).toEqual({ ok: false, error: "shared", name: "a" });
    expect(linkGoalCheck({ ...base, goals, goalId: "b", mode: "shared" })).toEqual({ ok: true });
  });
  it("cambiar el modo de la misma meta no choca consigo misma", () => {
    const goals = [goal("fondo", { accountId: "acc", accountMode: "own" })];
    expect(linkGoalCheck({ ...base, goals, goalId: "fondo", mode: "shared" })).toEqual({ ok: true });
  });
  it("AC3: tarjeta, empresa o archivada se rechazan; meta cumplida o inexistente también", () => {
    const goals = [goal("fondo")];
    expect(linkGoalCheck({ ...base, kind: "card", goals, goalId: "fondo", mode: "own" })).toEqual({ ok: false, error: "kind" });
    expect(linkGoalCheck({ ...base, kind: "business", goals, goalId: "fondo", mode: "own" })).toEqual({ ok: false, error: "kind" });
    expect(linkGoalCheck({ ...base, archived: true, goals, goalId: "fondo", mode: "own" })).toEqual({ ok: false, error: "archived" });
    expect(linkGoalCheck({ ...base, goals: [goal("x", { completed: true })], goalId: "x", mode: "own" })).toEqual({ ok: false, error: "goal" });
    expect(linkGoalCheck({ ...base, goals, goalId: "nope", mode: "own" })).toEqual({ ok: false, error: "goal" });
  });
});
