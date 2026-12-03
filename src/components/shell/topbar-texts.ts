import type { Session } from "@/server/session";
import { NAV_M } from "./messages";
import type { TopBarProps } from "./TopBar";

/** Textos de la barra superior (títulos por clave y etiquetas del panel), resueltos en el servidor. Los usan AppShell y el layout del asistente. */
export function topBarTexts(s: Session): { titles: Record<string, string>; m: TopBarProps["m"] } {
  const t = s.t;
  const n = NAV_M[s.locale];
  return {
    titles: {
      inicio: t.nav.inicio, hoy: n.hoy, flujo: n.flujo, patrimonio: n.patrimonio, academia: t.nav.academia, retos: t.nav.retos, registrar: n.registroTitle, perfil: t.nav.perfil,
      notificaciones: t.nav.notificaciones, suscripcion: t.nav.suscripcion, ayuda: t.nav.ayuda, admin: t.nav.admin, diagnostico: t.nav.diagnostico,
      asistente: n.asistente, tuCuenta: n.tuCuenta, plan: t.nav.plan, movimientos: t.nav.movimientos, curso: n.curso,
    },
    m: {
      back: n.back, close: n.close, install: n.install, viewProfile: n.viewProfile, bell: n.bell, account: n.tuCuenta, perfil: t.nav.perfil, suscripcion: t.nav.suscripcion,
      diagnostico: t.nav.diagnostico, asistente: n.asistente, ayuda: t.nav.ayuda, admin: t.nav.admin, salir: t.nav.salir, notificaciones: t.nav.notificaciones, logoAlt: "Revolución 360 · Revolución del Dinero",
    },
  };
}
