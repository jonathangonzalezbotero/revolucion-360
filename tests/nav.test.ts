import { describe, expect, it } from "vitest";
import { activeTab, barLeft, centerButton, flowHref, flowSection, flowSubTabs, flowTabs, learnState, parentOf, patrimonioState, retosState, sideFlowKeys, subTabOf } from "@/components/shell/nav-lib";
import { tourStops } from "@/components/shell/tour-lib";

describe("activeTab (barra inferior)", () => {
  it("Inicio", () => expect(activeTab("/inicio")).toBe("inicio"));
  it("Hoy es la pestaña central en /hoy", () => {
    expect(activeTab("/hoy")).toBe("hoy");
    expect(activeTab("/hoyo")).toBeNull();
  });
  it("las pantallas de flujo de caja marcan Flujo de caja", () => {
    for (const p of ["/plan", "/plan/mes/3", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago", "/movimientos/importar"]) expect(activeTab(p)).toBe("flujo");
  });
  it("cuentas, metas, deudas, inversiones y libertad marcan Patrimonio", () => {
    for (const p of ["/patrimonio", "/cuentas", "/metas", "/deudas", "/impuestos", "/inversiones", "/libertad", "/cuentas/abc"]) expect(activeTab(p)).toBe("patrimonio");
  });
  it("Academia marca Aprender; Retos marca Patrimonio", () => {
    expect(activeTab("/academia")).toBe("aprender");
    expect(activeTab("/retos")).toBe("patrimonio");
  });
  it("otras rutas no marcan nada y no confunde prefijos", () => {
    expect(activeTab("/mas")).toBeNull();
    expect(activeTab("/planeta")).toBeNull();
  });
});

describe("botón central por modo", () => {
  it("Mensual (y valores viejos o vacíos): Hoy", () => {
    for (const lvl of ["plan", "totals", "otro", null, undefined]) expect(centerButton(lvl)).toEqual({ mode: "mensual", key: "hoy", href: "/hoy" });
  });
  it("Día a día: + Registrar", () => expect(centerButton("detail")).toEqual({ mode: "diario", key: "registrar", href: "/registrar" }));
  it("Mensual con Plan apagado o sin permiso de editar: vuelve al + Registrar", () => {
    expect(centerButton("plan", false)).toEqual({ mode: "mensual", key: "registrar", href: "/registrar" });
    expect(centerButton("plan", true, false, true)).toEqual({ mode: "mensual", key: null, href: null });
  });
  it("sin Registrar disponible: sin botón", () => {
    expect(centerButton("plan", false, true, false)).toEqual({ mode: "mensual", key: null, href: null });
    expect(centerButton("detail", true, false)).toEqual({ mode: "diario", key: null, href: null });
  });
});

describe("menú lateral de Flujo de caja", () => {
  it("Mensual: Plan, Control de gastos y Cierre (sin Proyección ni Análisis)", () => {
    expect(sideFlowKeys({}, "plan")).toEqual(["plan", "movimientos", "cierre"]);
  });
  it("Día a día: lo mismo", () => {
    expect(sideFlowKeys({}, "detail")).toEqual(["plan", "movimientos", "cierre"]);
  });
  it("respeta lo apagado por admin", () => {
    expect(sideFlowKeys({ cierre: "off" }, "plan")).toEqual(["plan", "movimientos"]);
    expect(sideFlowKeys({ movimientos: "off" }, "detail")).toEqual(["plan", "cierre"]);
  });
});

describe("pestañas chicas de Flujo de caja", () => {
  const keys = (m: Parameters<typeof flowSubTabs>[0]) => flowSubTabs(m).map((t) => t.key);
  it("las tres, en orden, con su destino (sin \"Vs. real\" desde el 3 dic 2026)", () => {
    expect(flowSubTabs({})).toEqual([
      { key: "plan", href: "/plan" }, { key: "gastos", href: "/movimientos" }, { key: "cierre", href: "/cierre" },
    ]);
  });
  it("Gastos siempre está (no depende del modo)", () => expect(keys({})).toContain("gastos"));
  it("oculta la que admin apagó; Plan apagado quita Plan", () => {
    expect(keys({ cierre: "off" })).toEqual(["plan", "gastos"]);
    expect(keys({ movimientos: "off" })).toEqual(["plan", "cierre"]);
    expect(keys({ plan: "off" })).toEqual(["gastos", "cierre"]);
  });
  it("una sección \"pronto\" se ve", () => expect(keys({ cierre: "soon" })).toContain("cierre"));
  it("subTabOf marca la activa; las hijas hondas no", () => {
    expect(subTabOf("/plan")).toBe("plan");
    expect(subTabOf("/plan/mes/5")).toBeNull(); // la ruta vieja solo redirige al Plan anual
    expect(subTabOf("/cierre")).toBe("cierre");
    expect(subTabOf("/movimientos")).toBe("gastos");
    expect(subTabOf("/movimientos/importar")).toBeNull();
    expect(subTabOf("/proyeccion")).toBeNull();
  });
});

describe("learnState", () => {
  it("Aprender sigue a Academia; apagada, se oculta (ya no cae en Retos)", () => {
    expect(learnState({ academia: "off", metas: "on" })).toBe("off");
    expect(learnState({ academia: "soon" })).toBe("soon");
    expect(learnState({})).toBe("on");
  });
  it("Retos sigue a Metas", () => {
    expect(retosState({ metas: "off" })).toBe("off");
    expect(retosState({ metas: "soon" })).toBe("soon");
    expect(retosState({})).toBe("on");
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
    for (const p of ["/cuentas", "/metas", "/retos", "/deudas", "/impuestos", "/inversiones", "/libertad", "/metas/abc"]) expect(barLeft(p)).toEqual({ kind: "group", group: "patrimonio", href: "/patrimonio" });
  });
  it("secciones hijas de Flujo de caja sin pestaña: ‹ Plan anual a /plan", () => {
    for (const p of ["/proyeccion", "/analisis", "/dia-de-pago"]) expect(barLeft(p)).toEqual({ kind: "parent", key: "plan", href: "/plan" });
    expect(parentOf("/analisis")).toEqual({ key: "plan", href: "/plan" });
  });
  it("raíces de pestaña (Vs. real, Cierre, Gastos): título Flujo de caja, sin ‹ Plan anual", () => {
    for (const p of ["/movimientos", "/cierre", "/plan/mes/3"]) { expect(barLeft(p)).toEqual({ kind: "title", key: "flujo" }); expect(parentOf(p)).toBeNull(); }
  });
  it("/hoy es raíz con título Hoy", () => expect(barLeft("/hoy")).toEqual({ kind: "title", key: "hoy" }));
  it("rutas hijas: ‹ padre a la pantalla de origen", () => {
    expect(barLeft("/movimientos/importar")).toEqual({ kind: "parent", key: "movimientos", href: "/movimientos" });
    expect(barLeft("/academia/ahorro")).toEqual({ kind: "parent", key: "academia", href: "/academia" });
    expect(barLeft("/academia/ahorro/clase-2")).toEqual({ kind: "parent", key: "curso", href: "/academia/ahorro" });
  });
  it("la raíz de cada hija sigue igual", () => {
    expect(barLeft("/plan")).toEqual({ kind: "title", key: "flujo" });
    expect(barLeft("/academia")).toEqual({ kind: "title", key: "academia" });
    expect(barLeft("/retos")).toEqual({ kind: "group", group: "patrimonio", href: "/patrimonio" });
  });
  it("las páginas resumen y las demás llevan su título", () => {
    expect(barLeft("/patrimonio")).toEqual({ kind: "title", key: "patrimonio" });
    expect(barLeft("/notificaciones")).toEqual({ kind: "title", key: "notificaciones" });
    expect(barLeft("/mas")).toEqual({ kind: "title", key: "tuCuenta" });
    expect(barLeft("/planeta")).toEqual({ kind: "home" });
  });
});
