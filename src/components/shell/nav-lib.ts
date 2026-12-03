// Menú: decisiones puras (qué pestaña está activa, adónde va "Aprender", qué ve el sub-menú). Sin React; pruebas en tests/nav.test.ts.

import { movMode, type MovMode } from "@/lib/engine/registro";

export type MenuState = "on" | "soon" | "off";
export type MenuLike = Partial<Record<string, MenuState>>;

export type TabKey = "inicio" | "hoy" | "flujo" | "patrimonio" | "aprender";
export type FlowKey = "plan" | "movimientos" | "proyeccion" | "analisis" | "cierre";

/** Las 5 pantallas del grupo Flujo de caja, en el orden del sub-menú. */
export const FLOW_KEYS: readonly FlowKey[] = ["plan", "movimientos", "proyeccion", "analisis", "cierre"];

/** Rutas que marcan activa cada pestaña de la barra inferior. */
export const TAB_PATHS: Record<TabKey, readonly string[]> = {
  inicio: ["/inicio"],
  hoy: ["/hoy"],
  flujo: ["/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago"],
  patrimonio: ["/patrimonio", "/cuentas", "/metas", "/retos", "/deudas", "/impuestos", "/inversiones", "/libertad"],
  aprender: ["/academia"],
};

const under = (path: string, base: string) => path === base || path.startsWith(base + "/");

/**
 * Botón central de la barra inferior (y el de arriba del lateral): "Hoy" en modo Mensual si el Plan está prendido, "+ Registrar" si no
 * (o en Día a día). `key: null` = sin botón (Registrar apagado o solo lectura). `canEdit` por defecto true.
 */
export type CenterKey = "hoy" | "registrar";
export function centerButton(
  level: string | null | undefined, planOn = true, canEdit = true, registrarOn = true,
): { mode: MovMode; key: CenterKey | null; href: "/hoy" | "/registrar" | null } {
  const mode = movMode(level);
  if (mode === "mensual" && planOn && canEdit) return { mode, key: "hoy", href: "/hoy" };
  return registrarOn && canEdit ? { mode, key: "registrar", href: "/registrar" } : { mode, key: null, href: null };
}

/** Pestaña de la barra inferior que se marca en esa ruta (null si ninguna, p. ej. /mas). */
export function activeTab(path: string): TabKey | null {
  for (const k of Object.keys(TAB_PATHS) as TabKey[]) if (TAB_PATHS[k].some((p) => under(path, p))) return k;
  return null;
}

/** Pantalla del grupo Flujo de caja en esa ruta (null fuera del grupo). */
export function flowSection(path: string): FlowKey | null {
  return FLOW_KEYS.find((k) => under(path, "/" + k)) ?? null;
}

/** Retos vive en Patrimonio (después de Metas) y no tiene interruptor propio: sigue a Metas. */
export const retosState = (menu: MenuLike): MenuState => menu.metas ?? "on";

/** Estado de "Aprender": el de Academia (si admin la apaga, Aprender se oculta). */
export const learnState = (menu: MenuLike): MenuState => menu.academia ?? "on";

/** Estado de "Patrimonio" en la barra (/patrimonio sigue a Cuentas). */
export const patrimonioState = (menu: MenuLike): MenuState => menu.cuentas ?? "on";

/** Pestañas del sub-menú de Flujo de caja: las que admin no apagó. */
export function flowTabs(menu: MenuLike): FlowKey[] {
  return FLOW_KEYS.filter((k) => (menu[k] ?? "on") !== "off");
}

/**
 * Secciones del grupo Flujo de caja en el menú lateral: Proyección y Análisis ya no están (las rutas siguen existiendo).
 * "Control de gastos" (Movimientos) se ve siempre (en los dos modos), salvo que admin la apague. `level` queda por compatibilidad.
 */
export function sideFlowKeys(menu: MenuLike, level?: string | null): FlowKey[] {
  void level;
  return flowTabs(menu).filter((k) => k !== "proyeccion" && k !== "analisis");
}

export type SubTabKey = "plan" | "cierre" | "gastos";

/**
 * Pestañas chicas arriba de las pantallas de Flujo de caja (Plan · Gastos · Cierre).
 * "Vs. real" se quitó el 3 dic 2026 (Jonathan): repetía el Plan anual. Su resumen del mes vive arriba del Plan anual y
 * "Sin concepto del plan" es un filtro de Control de gastos.
 */
export function flowSubTabs(menu: MenuLike): { key: SubTabKey; href: string }[] {
  const on = (k: FlowKey) => (menu[k] ?? "on") !== "off";
  const all: { key: SubTabKey; href: string; show: boolean }[] = [
    { key: "plan", href: "/plan", show: on("plan") },
    { key: "gastos", href: "/movimientos", show: on("movimientos") },
    { key: "cierre", href: "/cierre", show: on("cierre") },
  ];
  return all.filter((t) => t.show).map(({ key, href }) => ({ key, href }));
}

/** Pestaña chica activa en esa ruta (null si la pantalla no es una de las cuatro; /movimientos/importar no cuenta). */
export function subTabOf(path: string): SubTabKey | null {
  if (path === "/plan") return "plan";
  if (under(path, "/cierre")) return "cierre";
  if (path === "/movimientos") return "gastos";
  return null;
}

/** Pestaña "Flujo de caja" de la barra: primera pantalla del grupo que no esté apagada (null si todas). */
export function flowHref(menu: MenuLike): string | null {
  const first = flowTabs(menu).find((k) => menu[k] !== "soon") ?? flowTabs(menu)[0];
  return first ? "/" + first : null;
}

// ───────── Barra superior ─────────

export type GroupKey = "patrimonio";
/** Página resumen de cada grupo (a donde lleva "‹ Patrimonio"). Flujo de caja no tiene: su pestaña abre /plan. */
export const GROUP_HOME: Record<GroupKey, string> = { patrimonio: "/patrimonio" };
/** Secciones de cada grupo que muestran "‹ Grupo" arriba en vez del título. */
export const GROUP_PATHS: Record<GroupKey, readonly string[]> = {
  patrimonio: ["/cuentas", "/metas", "/retos", "/deudas", "/impuestos", "/inversiones", "/libertad"],
};

/** Título de pantallas fuera de un grupo: clave de texto (t.nav o NAV_M). */
const TITLE_PATHS: [string, string][] = [
  ["/hoy", "hoy"], ["/plan", "flujo"], ["/patrimonio", "patrimonio"], ["/academia", "academia"],
  ["/registrar", "registrar"], ["/perfil", "perfil"], ["/notificaciones", "notificaciones"], ["/suscripcion", "suscripcion"],
  ["/ayuda", "ayuda"], ["/admin", "admin"], ["/diagnostico", "diagnostico"], ["/asistente", "asistente"], ["/mas", "tuCuenta"],
];

export type BarLeft =
  | { kind: "home" }
  | { kind: "group"; group: GroupKey; href: string }
  | { kind: "parent"; key: string; href: string }
  | { kind: "title"; key: string };

/** Secciones de Flujo de caja que cuelgan del Plan anual: arriba dicen "‹ Plan anual". */
const FLOW_CHILD_PATHS = ["/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago"] as const;

/** Pantallas hijas: "‹ <padre>" arriba, a la pantalla desde donde se llega (key = clave de texto del padre). */
export function parentOf(path: string): { key: string; href: string } | null {
  // Raíces de las pestañas de Flujo de caja (Vs. real, Cierre, Gastos): sin "‹ Plan anual", la navegación son las pestañas.
  if (subTabOf(path)) return null;
  if (under(path, "/movimientos/importar")) return { key: "movimientos", href: "/movimientos" };
  if (FLOW_CHILD_PATHS.some((p) => under(path, p))) return { key: "plan", href: "/plan" };
  const clase = /^\/academia\/([^/]+)\/[^/]+/.exec(path);
  if (clase) return { key: "curso", href: "/academia/" + clase[1] };
  if (/^\/academia\/[^/]+/.test(path)) return { key: "academia", href: "/academia" };
  return null;
}

/** Qué va a la izquierda de la barra superior en esa ruta: el logo (Inicio), "‹ Padre" (pantallas hijas), "‹ Grupo" (secciones de un grupo) o el título. */
export function barLeft(path: string): BarLeft {
  if (under(path, "/inicio")) return { kind: "home" };
  const parent = parentOf(path);
  if (parent) return { kind: "parent", ...parent };
  for (const g of Object.keys(GROUP_PATHS) as GroupKey[]) if (GROUP_PATHS[g].some((p) => under(path, p))) return { kind: "group", group: g, href: GROUP_HOME[g] };
  if (subTabOf(path)) return { kind: "title", key: "flujo" };
  const hit = TITLE_PATHS.find(([p]) => under(path, p));
  return hit ? { kind: "title", key: hit[1] } : { kind: "home" };
}
