import { describe, expect, it } from "vitest";
import { cards, closeLine, flowTone, monthFlow, movementsLine, perDayCents } from "@/app/(app)/flujo/lib";

const z = { income: 0, expense: 0, net: 0 };

describe("flujo: protagonista del mes", () => {
  it("usa lo real si ya hay movimiento, con signo", () => {
    const f = monthFlow({ income: 500_000, expense: 400_000, net: 100_000 }, { income: 200_000, expense: 260_000, net: -60_000 });
    expect(f).toEqual({ cents: -60_000, basis: "real", planCents: 100_000 });
  });
  it("sin movimientos usa el plan", () => {
    expect(monthFlow({ income: 500_000, expense: 400_000, net: 100_000 }, z)).toEqual({ cents: 100_000, basis: "plan", planCents: 100_000 });
  });
  it("tono", () => { expect(flowTone(5)).toBe("up"); expect(flowTone(-5)).toBe("down"); expect(flowTone(0)).toBe("flat"); });
});

describe("flujo: puedes gastar por día", () => {
  it("redondea hacia abajo a centavos", () => expect(perDayCents({ state: "ok", remainingCents: 10_000, daysLeft: 3 })).toBe(3_333));
  it("si te pasaste, $0; sin cifra, null", () => {
    expect(perDayCents({ state: "over" })).toBe(0);
    expect(perDayCents({ state: "none" })).toBeNull();
  });
  it("un solo día restante y cero días no dividen por cero", () => {
    expect(perDayCents({ state: "ok", remainingCents: 7_000, daysLeft: 1 })).toBe(7_000);
    expect(perDayCents({ state: "ok", remainingCents: 7_000, daysLeft: 0 })).toBe(7_000);
  });
});

describe("flujo: línea de estado de las tarjetas", () => {
  it("movimientos: sin nada, solo conteo, con por revisar", () => {
    expect(movementsLine(0, 0).key).toBe("none");
    expect(movementsLine(12, 0)).toEqual({ key: "count", n: 12, review: 0 });
    expect(movementsLine(12, 3)).toEqual({ key: "review", n: 12, review: 3 });
  });
  it("cierre: toca, atrasado o al día", () => {
    expect(closeLine({ month: 12, overdue: false })).toEqual({ key: "due", month: 12 });
    expect(closeLine({ month: 11, overdue: true })).toEqual({ key: "late", month: 11 });
    expect(closeLine(null).key).toBe("done");
  });
});

describe("flujo: tarjetas por menú", () => {
  const on = { plan: "on", movimientos: "on", proyeccion: "on", analisis: "on", cierre: "on" } as const;
  it("AC1: 5 tarjetas en orden, 6 con ingreso hoy", () => {
    expect(cards(on, false).map((c) => c.key)).toEqual(["plan", "movimientos", "proyeccion", "analisis", "cierre"]);
    expect(cards(on, true).map((c) => c.key)).toEqual(["plan", "movimientos", "proyeccion", "analisis", "cierre", "dia-de-pago"]);
  });
  it("AC3: off oculta, soon atenúa", () => {
    const c = cards({ ...on, analisis: "off", cierre: "soon" }, false);
    expect(c.map((x) => x.key)).toEqual(["plan", "movimientos", "proyeccion", "cierre"]);
    expect(c.find((x) => x.key === "cierre")?.state).toBe("soon");
  });
});

import { flowFromMonth } from "@/app/(app)/flujo/lib";
describe("flujo: flujo de aquí a diciembre", () => {
  const months = Array.from({ length: 12 }, (_, i) => ({ net: (i + 1) * 100 }));
  it("suma desde el mes dado", () => { expect(flowFromMonth(months, 12)).toBe(1200); expect(flowFromMonth(months, 11)).toBe(2300); });
  it("desde enero es el año entero", () => { expect(flowFromMonth(months, 1)).toBe(7800); });
});
