// Menú: decisiones puras (qué pestaña está activa, adónde va "Aprender", qué ve el sub-menú). Sin React; pruebas en tests/nav.test.ts.

export type MenuState = "on" | "soon" | "off";
export type MenuLike = Partial<Record<string, MenuState>>;

export type TabKey = "inicio" | "flujo" | "patrimonio" | "aprender";
export type FlowKey = "plan" | "movimientos" | "proyeccion" | "analisis" | "cierre";

/** Las 5 pantallas del grupo Flujo de caja, en el orden del sub-menú. */
export const FLOW_KEYS: readonly FlowKey[] = ["plan", "movimientos", "proyeccion", "analisis", "cierre"];

/** Rutas que marcan activa cada pestaña de la barra inferior. */
export const TAB_PATHS: Record<TabKey, readonly string[]> = {
  inicio: ["/inicio"],
  flujo: ["/flujo", "/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago"],
  patrimonio: ["/patrimonio", "/cuentas", "/metas", "/deudas", "/inversiones", "/libertad"],
  aprender: ["/academia", "/retos"],
};

const under = (path: string, base: string) => path === base || path.startsWith(base + "/");

/** Pestaña de la barra inferior que se marca en esa ruta (null si ninguna, p. ej. /mas). */
export function activeTab(path: string): TabKey | null {
  for (const k of Object.keys(TAB_PATHS) as TabKey[]) if (TAB_PATHS[k].some((p) => under(path, p))) return k;
  return null;
}

/** Pantalla del grupo Flujo de caja en esa ruta (null fuera del grupo). */
export function flowSection(path: string): FlowKey | null {
  return FLOW_KEYS.find((k) => under(path, "/" + k)) ?? null;
}

/** "Aprender" va a Academia; si admin la apagó, a Retos. */
export function learnHref(academia: MenuState | undefined): "/academia" | "/retos" {
  return academia === "off" ? "/retos" : "/academia";
}

/** Retos no tiene interruptor propio: sigue a Metas. */
export const retosState = (menu: MenuLike): MenuState => menu.metas ?? "on";

/** Estado de "Aprender": el de su destino (Academia, o Retos si Academia está apagada). */
export function learnState(menu: MenuLike): MenuState {
  return menu.academia === "off" ? retosState(menu) : (menu.academia ?? "on");
}

/** Estado de "Patrimonio" en la barra (/patrimonio sigue a Cuentas). */
export const patrimonioState = (menu: MenuLike): MenuState => menu.cuentas ?? "on";

/** Pestañas del sub-menú de Flujo de caja: las que admin no apagó. */
export function flowTabs(menu: MenuLike): FlowKey[] {
  return FLOW_KEYS.filter((k) => (menu[k] ?? "on") !== "off");
}

/** Pestaña "Flujo de caja" de la barra: primera pantalla del grupo que no esté apagada (null si todas). */
export function flowHref(menu: MenuLike): string | null {
  const first = flowTabs(menu).find((k) => menu[k] !== "soon") ?? flowTabs(menu)[0];
  return first ? "/" + first : null;
}

// ───────── Barra superior ─────────

export type GroupKey = "flujo" | "patrimonio";
/** Página resumen de cada grupo (a donde lleva "‹ Flujo de caja" / "‹ Patrimonio"). */
export const GROUP_HOME: Record<GroupKey, string> = { flujo: "/flujo", patrimonio: "/patrimonio" };
/** Secciones de cada grupo que muestran "‹ Grupo" arriba en vez del título. */
export const GROUP_PATHS: Record<GroupKey, readonly string[]> = {
  flujo: ["/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre", "/dia-de-pago"],
  patrimonio: ["/cuentas", "/metas", "/deudas", "/inversiones", "/libertad"],
};

/** Título de pantallas fuera de un grupo: clave de texto (t.nav o NAV_M). */
const TITLE_PATHS: [string, string][] = [
  ["/flujo", "flujo"], ["/patrimonio", "patrimonio"], ["/academia", "academia"], ["/retos", "retos"],
  ["/registrar", "registrar"], ["/perfil", "perfil"], ["/notificaciones", "notificaciones"], ["/suscripcion", "suscripcion"],
  ["/ayuda", "ayuda"], ["/admin", "admin"], ["/diagnostico", "diagnostico"], ["/asistente", "asistente"], ["/mas", "tuCuenta"],
];

export type BarLeft =
  | { kind: "home" }
  | { kind: "group"; group: GroupKey; href: string }
  | { kind: "parent"; key: string; href: string }
  | { kind: "title"; key: string };

/** Pantallas hijas: "‹ <padre>" arriba, a la pantalla desde donde se llega (key = clave de texto del padre). */
export function parentOf(path: string): { key: string; href: string } | null {
  if (/^\/plan\/mes\/[^/]+/.test(path)) return { key: "plan", href: "/plan" };
  if (under(path, "/movimientos/importar")) return { key: "movimientos", href: "/movimientos" };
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
  const hit = TITLE_PATHS.find(([p]) => under(path, p));
  return hit ? { kind: "title", key: hit[1] } : { kind: "home" };
}
