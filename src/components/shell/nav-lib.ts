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
  flujo: ["/plan", "/movimientos", "/proyeccion", "/analisis", "/cierre"],
  patrimonio: ["/patrimonio", "/cuentas", "/metas", "/deudas", "/inversiones", "/libertad"],
  aprender: ["/academia", "/retos"],
};

const under = (path: string, base: string) => path === base || path.startsWith(base + "/");

/** Pestaña de la barra inferior que se marca en esa ruta (null si ninguna, p. ej. /mas). */
export function activeTab(path: string): TabKey | null {
  for (const k of Object.keys(TAB_PATHS) as TabKey[]) if (TAB_PATHS[k].some((p) => under(path, p))) return k;
  return null;
}

/** Pantalla del grupo Flujo de caja en esa ruta (null fuera del grupo): el sub-menú solo se pinta ahí. */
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
