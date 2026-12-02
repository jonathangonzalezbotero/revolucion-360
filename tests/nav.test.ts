import { describe, expect, it } from "vitest";
import { activeTab, barLeft, flowHref, flowSection, flowTabs, learnHref, learnState, patrimonioState } from "@/components/shell/nav-lib";
import { tourStops } from "@/components/shell/tour-lib";

describe("activeTab (barra inferior)", () => {
  it("Inicio", () => expect(activeTab("/inicio")).toBe("inicio"));
  it("las 5 pantallas de flujo de caja marcan Flujo de caja", () => {
    for (const p of ["/flujo", "/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago", "/movimientos/importar"]) expect(activeTab(p)).toBe("flujo");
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

describe("barra superior (izquierda)", () => {
  it("Inicio muestra el logo", () => expect(barLeft("/inicio")).toEqual({ kind: "home" }));
  it("secciones de Patrimonio: ‹ Patrimonio a /patrimonio", () => {
    for (const p of ["/cuentas", "/metas", "/deudas", "/inversiones", "/libertad", "/metas/abc"]) expect(barLeft(p)).toEqual({ kind: "group", group: "patrimonio", href: "/patrimonio" });
  });
  it("secciones de Flujo de caja: ‹ Flujo de caja a /flujo", () => {
    for (const p of ["/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago"]) expect(barLeft(p)).toEqual({ kind: "group", group: "flujo", href: "/flujo" });
  });
  it("rutas hijas: ‹ padre a la pantalla de origen", () => {
    expect(barLeft("/plan/mes/3")).toEqual({ kind: "parent", key: "plan", href: "/plan" });
    expect(barLeft("/movimientos/importar")).toEqual({ kind: "parent", key: "movimientos", href: "/movimientos" });
    expect(barLeft("/academia/ahorro")).toEqual({ kind: "parent", key: "academia", href: "/academia" });
    expect(barLeft("/academia/ahorro/clase-2")).toEqual({ kind: "parent", key: "curso", href: "/academia/ahorro" });
  });
  it("la raíz de cada hija sigue igual", () => {
    expect(barLeft("/plan")).toEqual({ kind: "group", group: "flujo", href: "/flujo" });
    expect(barLeft("/movimientos")).toEqual({ kind: "group", group: "flujo", href: "/flujo" });
    expect(barLeft("/academia")).toEqual({ kind: "title", key: "academia" });
    expect(barLeft("/retos")).toEqual({ kind: "title", key: "retos" });
  });
  it("las páginas resumen y las demás llevan su título", () => {
    expect(barLeft("/flujo")).toEqual({ kind: "title", key: "flujo" });
    expect(barLeft("/patrimonio")).toEqual({ kind: "title", key: "patrimonio" });
    expect(barLeft("/notificaciones")).toEqual({ kind: "title", key: "notificaciones" });
    expect(barLeft("/mas")).toEqual({ kind: "title", key: "tuCuenta" });
    expect(barLeft("/planeta")).toEqual({ kind: "home" });
  });
});
