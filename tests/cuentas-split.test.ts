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
