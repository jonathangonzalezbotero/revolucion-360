import { describe, expect, it } from "vitest";
import { activeTab, flowHref, flowSection, flowTabs, learnHref, learnState, patrimonioState } from "@/components/shell/nav-lib";
import { tourStops } from "@/components/shell/tour-lib";

describe("activeTab (barra inferior)", () => {
  it("Inicio", () => expect(activeTab("/inicio")).toBe("inicio"));
  it("las 5 pantallas de flujo de caja marcan Flujo de caja", () => {
    for (const p of ["/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/movimientos/importar"]) expect(activeTab(p)).toBe("flujo");
  });
  it("cuentas, metas, deudas, inversiones y libertad marcan Patrimonio", () => {
    for (const p of ["/patrimonio", "/cuentas", "/metas", "/deudas", "/inversiones", "/libertad", "/cuentas/abc"]) expect(activeTab(p)).toBe("patrimonio");
  });
  it("academia y retos marcan Aprender", () => {
    expect(activeTab("/academia")).toBe("aprender");
    expect(activeTab("/retos")).toBe("aprender");
  });
  it("otras rutas no marcan nada y no confunde prefijos", () => {
    expect(activeTab("/mas")).toBeNull();
    expect(activeTab("/planeta")).toBeNull();
  });
});

describe("learnHref", () => {
  it("Academia, salvo que esté apagada", () => {
    expect(learnHref("on")).toBe("/academia");
    expect(learnHref("soon")).toBe("/academia");
    expect(learnHref(undefined)).toBe("/academia");
    expect(learnHref("off")).toBe("/retos");
  });
  it("estado de Aprender: sigue a Retos (Metas) si Academia está apagada", () => {
    expect(learnState({ academia: "off", metas: "off" })).toBe("off");
    expect(learnState({ academia: "off", metas: "on" })).toBe("on");
    expect(learnState({ academia: "soon" })).toBe("soon");
  });
});

describe("sub-menú de Flujo de caja", () => {
  it("detecta la pestaña por ruta", () => {
    expect(flowSection("/plan")).toBe("plan");
    expect(flowSection("/analisis/categorias")).toBe("analisis");
    expect(flowSection("/cierre")).toBe("cierre");
    expect(flowSection("/cuentas")).toBeNull();
    expect(flowSection("/planeta")).toBeNull();
  });
  it("respeta lo apagado", () => {
    expect(flowTabs({})).toEqual(["plan", "movimientos", "proyeccion", "analisis", "cierre"]);
    expect(flowTabs({ plan: "off", analisis: "off" })).toEqual(["movimientos", "proyeccion", "cierre"]);
    expect(flowHref({ plan: "off" })).toBe("/movimientos");
    expect(flowHref({ plan: "soon" })).toBe("/movimientos");
    expect(flowHref({ plan: "off", movimientos: "off", proyeccion: "off", analisis: "off", cierre: "off" })).toBeNull();
  });
  it("Patrimonio sigue a Cuentas", () => {
    expect(patrimonioState({ cuentas: "off" })).toBe("off");
    expect(patrimonioState({})).toBe("on");
  });
});

describe("recorrido", () => {
  it("5 paradas con el menú completo", () => {
    expect(tourStops({}).map((s) => s.key)).toEqual(["inicio", "flujo", "registrar", "patrimonio", "cierre"]);
  });
  it("salta lo apagado", () => {
    expect(tourStops({ cuentas: "off", cierre: "off" }).map((s) => s.key)).toEqual(["inicio", "flujo", "registrar"]);
    expect(tourStops({ plan: "off", movimientos: "off", proyeccion: "off", analisis: "off", cierre: "off" }).map((s) => s.key)).toEqual(["inicio", "registrar", "patrimonio"]);
  });
  it("en móvil el cierre cae en la pestaña Flujo de caja", () => {
    expect(tourStops({}).find((s) => s.key === "cierre")!.targets).toEqual([["cierre"], ["flujo"]]);
  });
});
