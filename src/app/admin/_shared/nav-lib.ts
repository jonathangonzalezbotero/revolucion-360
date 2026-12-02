// Menú del panel: funciones puras (sin React) para armar los grupos visibles según el subrol y marcar el ítem actual.
import type { IconName } from "@/components/ui/Icon";
import { sectionOf, type AdminSection } from "../actividad/roles";
import type { AdminText } from "./messages";

export type NavLabel = keyof AdminText["nav"];
export type NavItem = { section: AdminSection; label: NavLabel; href: string; icon: IconName };
export type NavGroup = { id: string; label: NavLabel | null; items: readonly NavItem[] };

/**
 * Grupos del menú, en orden. `section` decide quién ve cada ítem (ver `ROLE_SECTIONS`); Retos y Conexiones web aún no
 * tienen sección propia en `roles.ts`: Retos usa "retos" y Conexiones "crm" (solo del Dueño). Resumen va suelto, sin título.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  { id: "resumen", label: null, items: [{ section: "resumen", label: "resumen", href: "/admin", icon: "home" }] },
  { id: "usuarios", label: "gUsuarios", items: [
    { section: "usuarios", label: "usuarios", href: "/admin/usuarios", icon: "user" },
    { section: "grupos", label: "grupos", href: "/admin/grupos", icon: "users" },
  ] },
  { id: "contenido", label: "gContenido", items: [
    { section: "academia", label: "academia", href: "/admin/academia", icon: "cap" },
    { section: "retos", label: "retos", href: "/admin/retos", icon: "flag" },
    { section: "paises", label: "paises", href: "/admin/paises", icon: "globe" },
  ] },
  { id: "comunicacion", label: "gComunicacion", items: [
    { section: "crm", label: "contactos", href: "/admin/crm", icon: "chat" },
    { section: "crm", label: "campanas", href: "/admin/campanas", icon: "upload" },
    { section: "crm", label: "automatizaciones", href: "/admin/automatizaciones", icon: "wand" },
    { section: "crm", label: "conexiones", href: "/admin/conexiones", icon: "download" },
  ] },
  { id: "negocio", label: "gNegocio", items: [
    { section: "planes", label: "planes", href: "/admin/planes", icon: "card" },
  ] },
  { id: "sistema", label: "gSistema", items: [
    { section: "menu", label: "menu", href: "/admin/menu", icon: "filter" },
    { section: "soporte", label: "soporte", href: "/admin/soporte", icon: "help" },
    { section: "actividad", label: "actividad", href: "/admin/actividad", icon: "receipt" },
  ] },
];

/** Grupos con solo los ítems que el subrol puede usar; un grupo sin ítems no aparece. */
export function visibleGroups(allowed: readonly AdminSection[]): NavGroup[] {
  return NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((i) => allowed.includes(i.section)) }))
    .filter((g) => g.items.length > 0);
}

/** ¿El ítem `href` es la página actual (o una de sus subpáginas)? Resumen solo en /admin exacto. */
export function isActive(path: string, href: string): boolean {
  const p = path.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  return href === "/admin" ? p === "/admin" : p === href || p.startsWith(`${href}/`);
}

/** Ítem marcado para una ruta (null si la ruta no es de ningún ítem, p. ej. /admin/otra). */
export function currentItem(path: string): NavItem | null {
  for (const g of NAV_GROUPS) for (const i of g.items) if (isActive(path, i.href)) return i;
  return null;
}

/** Título de la barra móvil: el ítem actual, o Resumen si la ruta no lo tiene. */
export const currentLabel = (path: string): NavLabel => currentItem(path)?.label ?? (sectionOf(path) === "resumen" ? "resumen" : "admin");

/** Ícono de cada categoría en la barra inferior móvil. */
const TAB_ICON: Record<string, IconName> = { usuarios: "users", contenido: "cap", comunicacion: "chat", negocio: "card", sistema: "dots" };
/** Ítems que viven en la barra superior (siempre a la vista) y por eso no van en las pestañas de abajo. */
const TOP_SECTIONS: readonly AdminSection[] = ["resumen", "actividad"];

/** Pestaña de la barra inferior: una categoría. Con un solo ítem va directo (`href`); con varios abre una hoja (`href` null). */
export type BottomTab = { id: string; label: NavLabel; icon: IconName; items: readonly NavItem[]; href: string | null };

/** Pestañas de abajo para un subrol: las categorías con algún ítem visible, sin Resumen ni Actividad (van arriba). */
export function bottomTabs(allowed: readonly AdminSection[]): BottomTab[] {
  const tabs: BottomTab[] = [];
  for (const g of visibleGroups(allowed)) {
    const items = g.items.filter((i) => !TOP_SECTIONS.includes(i.section));
    if (!g.label || items.length === 0) continue;
    tabs.push({ id: g.id, label: g.label, icon: TAB_ICON[g.id] ?? "dots", items, href: items.length === 1 ? items[0].href : null });
  }
  return tabs;
}

/** ¿La pestaña es la categoría de la ruta actual? */
export const tabActive = (tab: BottomTab, path: string): boolean => tab.items.some((i) => isActive(path, i.href));

/** Enlaces fijos de la barra superior: Resumen siempre; Actividad solo si el subrol la ve. */
export function topLinks(allowed: readonly AdminSection[]): NavItem[] {
  return NAV_GROUPS.flatMap((g) => g.items).filter((i) => TOP_SECTIONS.includes(i.section) && allowed.includes(i.section));
}
