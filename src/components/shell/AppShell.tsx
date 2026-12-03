import Image from "next/image";
import Link from "next/link";
import { fill } from "@/i18n";
import { Icon } from "@/components/ui/Icon";
import { ToastProvider } from "@/components/ui/client";
import type { Session } from "@/server/session";
import { CenterLink, SideLink, TabLink, TabSoon } from "./NavLink";
import { NAV_M, TOUR_M } from "./messages";
import { TAB_PATHS, centerButton, flowHref, flowTabs, learnState, patrimonioState, retosState, sideFlowKeys, type FlowKey, type MenuState } from "./nav-lib";
import css from "./nav.module.css";
import { Tour } from "./Tour";
import { TopBar } from "./TopBar";
import { topBarTexts } from "./topbar-texts";
import { tourSeen, tourStops } from "./tour-lib";
import type { IconName } from "@/components/ui/Icon";
import { freeMonths, usdShort } from "@/app/(app)/suscripcion/lib";
import { loadRetoSignal } from "@/app/(app)/retos/server";
import { loadTaxesActive } from "@/app/(app)/impuestos/server";
import { pointsTotal } from "@/server/rewards";

const FLOW_ICON: Record<FlowKey, IconName> = { plan: "plan", movimientos: "mov", proyeccion: "trend", analisis: "pie", cierre: "check" };

type Item = { key: string; href: string; icon: IconName; label: string; state: MenuState; tour?: string };

/** Marco de la app: menú lateral en escritorio, barra inferior en móvil. Admin decide qué secciones se ven. */
export async function AppShell({ s, children }: { s: Session; children: React.ReactNode }) {
  const t = s.t;
  const [points, { count: unread }, retos, taxes] = await Promise.all([
    // Una cifra calculada en la base (antes: hasta 5,000 filas sumadas aquí). Si falla, el menú sigue sin puntos, como antes.
    pointsTotal(s).catch(() => 0),
    s.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    loadRetoSignal(s), // retos activos y si falta el check-in de hoy (1 consulta, 2 si tiene retos; nunca lanza)
    loadTaxesActive(s), // "Impuestos y empresa" solo para quien la usa (nunca lanza)
  ]);
  const n = NAV_M[s.locale];
  const menu = s.config.menu;
  const initial = (s.profile.name || s.profile.email).trim().charAt(0).toUpperCase();
  const yearFree = freeMonths(s.config.billing.monthlyCents, s.config.billing.yearlyCents);
  // Recorrido general: solo cuentas activas que pueden escribir (nunca sin activar ni en solo lectura; /admin no usa AppShell).
  const tourOn = s.active && s.canEdit && s.profile.onboardingStep === "done";

  // Menú lateral: cada grupo lista solo lo que admin no apagó. Resumen sigue a Cuentas; Libertad financiera, a Inversiones; Retos (dentro de Patrimonio, después de Metas), a Metas.
  const flowKeys = flowTabs(menu);
  const center = centerButton(s.profile.movLevel, menu.plan === "on", s.canEdit, menu.movimientos === "on");
  const flow = sideFlowKeys(menu, s.profile.movLevel).map((k): Item => ({ key: k, href: "/" + k, icon: FLOW_ICON[k], label: t.nav[k], state: menu[k], tour: k === "cierre" ? "cierre" : undefined }));
  if (flow[0] && flow[0].tour !== "cierre") flow[0].tour = "flujo";
  const wealth = ([
    { key: "resumen", href: "/patrimonio", icon: "bars", label: n.resumen, state: menu.cuentas, tour: "patrimonio" },
    { key: "cuentas", href: "/cuentas", icon: "wallet", label: t.nav.cuentas, state: menu.cuentas },
    { key: "metas", href: "/metas", icon: "target", label: t.nav.metas, state: menu.metas },
    { key: "retos", href: "/retos", icon: "flame", label: t.nav.retos, state: retosState(menu) },
    { key: "deudas", href: "/deudas", icon: "card", label: t.nav.deudas, state: menu.deudas },
    { key: "impuestos", href: "/impuestos", icon: "receipt", label: t.nav.impuestos, state: taxes ? menu.deudas : "off" },
    { key: "inversiones", href: "/inversiones", icon: "trend", label: t.nav.inversiones, state: menu.inversiones },
    { key: "libertad", href: "/libertad", icon: "compass", label: n.libertad, state: menu.inversiones },
  ] satisfies Item[]).filter((i) => i.state !== "off");
  const learn = ([
    { key: "academia", href: "/academia", icon: "cap", label: t.nav.academia, state: menu.academia },
  ] satisfies Item[]).filter((i) => i.state !== "off");
  const groups: { title: string; items: Item[] }[] = [
    { title: n.flujo, items: flow }, { title: n.patrimonio, items: wealth }, { title: n.aprender, items: learn },
  ].filter((g) => g.items.length > 0);

  const { titles, m: barM } = topBarTexts(s);
  const flowTab = flowHref(menu);
  const learnTab = learnState(menu);
  const patTab = patrimonioState(menu);

  return (
    <ToastProvider ptsLabel={t.nav.pts}>
      <div className="shell">
        <nav aria-label={t.nav.principal} className="sidenav">
          <div style={{ padding: "0 4px 10px 8px" }}>
            <Link href="/inicio" style={{ display: "flex", alignItems: "center" }}>
              <Image src="/brand/logo-360.webp" alt="Revolución 360 · Revolución del Dinero" width={900} height={219} priority style={{ height: 38, width: "auto", maxWidth: "100%", objectFit: "contain", objectPosition: "left center" }} />
            </Link>
          </div>
          {center.key === "hoy" ? (
            <Link href="/hoy" data-tour="registrar" className={css.register}>
              <Icon name="check" size={18} stroke={2.2} />{n.hoy}
            </Link>
          ) : center.key === "registrar" ? (
            <Link href="/registrar" data-tour="registrar" className={css.register}>
              <Icon name="plus" size={18} stroke={2.2} />{n.registrar}
            </Link>
          ) : null}
          <SideLink href="/inicio" icon="home" label={t.nav.inicio} tour="inicio" />
          {groups.map((g) => (
            <div key={g.title} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span className="eyebrow" style={{ padding: "18px 12px 6px" }}>{g.title}</span>
              {g.items.map((i) => (
                <SideLink key={i.key} href={i.href} icon={i.icon} label={i.label} tour={i.tour}
                  soon={i.state === "soon"} soonLabel={t.nav.soon}
                  yellow={i.key === "retos" && retos.active > 0}
                  badge={i.key === "academia" && s.config.gamification ? <span className="pill pill-yellow num">{points} {t.nav.pts}</span>
                    : i.key === "retos" && retos.pending ? <RetoDot label={t.nav.retosPending} />
                    : i.key === "retos" && retos.active > 0 ? <span className="sr-only">{t.nav.retosActive}</span> : undefined} />
              ))}
            </div>
          ))}
          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8, paddingTop: 14, borderTop: "1px solid var(--linea)" }}>
            {/* Tu cuenta y la campana viven en la barra de arriba (2 dic 2026). */}
            <div style={{ display: "flex", flexDirection: "column", padding: "0 2px" }}>
              <Link href="/suscripcion" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--gris-2)", fontWeight: 450, padding: "6px 8px" }}>
                <Icon name="card" size={17} color="var(--gris-3)" />{t.nav.suscripcion}
              </Link>
              <Link href="/ayuda" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--gris-2)", fontWeight: 450, padding: "6px 8px" }}>
                <Icon name="help" size={17} color="var(--gris-3)" />{t.nav.ayuda}
              </Link>
              {s.isAdmin ? (
                <Link href="/admin" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--gris-2)", fontWeight: 450, padding: "6px 8px" }}>
                  <Icon name="shield" size={17} color="var(--gris-3)" />{t.nav.admin}
                </Link>
              ) : null}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px 0" }}>
              <Image src="/brand/sello.png" alt="Revolución del Dinero" width={30} height={30} />
              <span style={{ fontSize: 11, color: "var(--gris-3)", lineHeight: 1.35 }}>{t.endorsement1}<br /><span style={{ color: "var(--tinta)", fontWeight: 600 }}>{t.endorsement2}</span></span>
            </div>
          </div>
        </nav>

        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          {!s.canEdit ? (
            <div className="banner" role="note" style={{ borderRadius: 0, flexWrap: "wrap", gap: 10 }}>
              <span><strong>{t.readOnly.title}.</strong> {t.readOnly.body}</span>
              {s.plan === "read_only" ? (
                // Mockup Bloqueo-movil: reactivar mensual o anual (montos de app_config.billing) y exportar. Suspendido: solo el aviso.
                <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
                  <Link href="/activar" className="btn btn-sm">{fill(t.readOnly.monthly, { price: usdShort(s.config.billing.monthlyCents) })}</Link>
                  <Link href="/activar?plan=anual" className="link" style={{ fontSize: 14, fontWeight: 600 }}>
                    {yearFree > 0 ? fill(t.readOnly.yearly, { price: usdShort(s.config.billing.yearlyCents), free: yearFree }) : fill(t.readOnly.yearlyPlain, { price: usdShort(s.config.billing.yearlyCents) })}
                  </Link>
                  <Link href="/perfil#privacidad" className="link" style={{ fontSize: 14, fontWeight: 600 }}>{t.readOnly.export}</Link>
                </span>
              ) : null}
            </div>
          ) : null}
          <TopBar locale={s.locale} titles={titles} m={barM} name={s.profile.name || s.profile.email} email={s.profile.email} initial={initial} unread={(unread ?? 0) > 0} canEdit={s.canEdit} isAdmin={s.isAdmin} />
          {children}
        </div>

        <nav aria-label={t.nav.principal} className="tabbar">
          <TabLink href="/inicio" icon="home" label={t.nav.inicio} tour="inicio" />
          {flowTab && flowKeys.length > 0 ? (flowKeys.every((k) => menu[k] === "soon")
            ? <TabSoon icon="mov" label={n.flujo} soonLabel={t.nav.soon} />
            : <TabLink href={flowTab} icon="mov" label={n.flujo} tour="flujo" match={[...TAB_PATHS.flujo]} />) : <span />}
          <div className={css.plusSlot}>
            {center.key === "hoy" ? <CenterLink href="/hoy" icon="check" label={n.hoyAria} className={css.plus} />
              : center.key === "registrar" ? <CenterLink href="/registrar" icon="plus" label={n.registrarAria} className={css.plus} /> : null}
          </div>
          {patTab === "off" ? <span /> : patTab === "soon" ? <TabSoon icon="bars" label={n.patrimonio} soonLabel={t.nav.soon} />
            : <TabLink href="/patrimonio" icon="bars" label={n.patrimonio} tour="patrimonio" dot={retos.pending && retosState(menu) !== "off"} dotLabel={n.patrimonioPending} match={[...TAB_PATHS.patrimonio]} />}
          {learnTab === "off" ? <span /> : learnTab === "soon" ? <TabSoon icon="cap" label={n.aprender} soonLabel={t.nav.soon} />
            : <TabLink href="/academia" icon="cap" label={n.aprender} match={[...TAB_PATHS.aprender]} />}
        </nav>
        {tourOn ? <Tour m={center.key === "hoy" ? { ...TOUR_M[s.locale], stops: { ...TOUR_M[s.locale].stops, registrar: TOUR_M[s.locale].stops.hoy } } : TOUR_M[s.locale]} stops={tourStops(menu)} autoStart={!tourSeen(s.profile.prefs)} /> : null}
      </div>
    </ToastProvider>
  );
}

/** Punto amarillo "Falta marcar hoy" (mockup InicioRetoB): el texto va oculto para el lector de pantalla y en el `title`. */
function RetoDot({ label }: { label: string }) {
  return (
    <span title={label} style={{ display: "flex", alignItems: "center" }}>
      <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: "50%", background: "var(--amarillo)", boxShadow: "0 0 0 1.5px var(--amarillo-oscuro)" }} />
      <span className="sr-only">{label}</span>
    </span>
  );
}
