"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Empty } from "@/components/ui/basics";
import { Icon } from "@/components/ui/Icon";
import { sectionOf, type AdminSection } from "../actividad/roles";
import css from "./admin.module.css";
import type { AdminText } from "./messages";
import { bottomTabs, currentLabel, isActive, tabActive, topLinks, visibleGroups, type NavItem } from "./nav-lib";

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Menú del panel, con el mismo sistema que la app: lateral agrupado en escritorio; barra fija arriba (título de la sección,
 * Resumen, Actividad y Volver a la app) y, en móvil, barra inferior con las categorías. Una categoría con varios ítems abre
 * una hoja desde abajo; con uno solo, va directo. Cada subrol solo ve lo suyo (`allowed`).
 */
export function AdminNav({ t, allowed }: { t: AdminText["nav"]; allowed: readonly AdminSection[] }) {
  const path = usePathname() ?? "/admin";
  const groups = visibleGroups(allowed);
  const tabs = bottomTabs(allowed);
  // La hoja está abierta solo para la ruta en la que se abrió: al navegar se cierra sola.
  const [openFor, setOpenFor] = useState<{ path: string; tab: string } | null>(null);
  const openTab = openFor && openFor.path === path ? tabs.find((x) => x.id === openFor.tab) ?? null : null;
  const close = () => setOpenFor(null);
  const trigger = useRef<HTMLElement | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openTab) return;
    const opener = trigger.current;
    sheet.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpenFor(null); return; }
      if (e.key !== "Tab" || !sheet.current) return;
      const els = Array.from(sheet.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (els.length === 0) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!sheet.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); opener?.focus(); };
  }, [openTab]);

  const item = (i: NavItem, cls: string) => {
    const on = isActive(path, i.href);
    return (
      <Link key={i.href} href={i.href} className={cls} aria-current={on ? "page" : undefined}>
        {on && cls === css.link ? <span aria-hidden="true" className={css.mark} /> : null}
        <Icon name={i.icon} color={on ? "var(--tinta)" : "var(--gris-3)"} />{t[i.label]}
      </Link>
    );
  };

  return (
    <>
      <nav aria-label={t.label} className={css.nav}>
        <div className={css.brand}>
          <Image src="/brand/sello.png" alt="" width={38} height={38} style={{ width: 38, height: 38 }} />
          <span className={css.brandText}><strong>{t.brand}</strong><span className={css.brandSub}>{t.admin}</span></span>
        </div>
        <div className={css.links}>
          {groups.map((g) => (
            <div key={g.id} className={css.group}>
              {g.label ? <span className={css.groupTitle}>{t[g.label]}</span> : null}
              {g.items.map((i) => item(i, css.link))}
            </div>
          ))}
        </div>
        <div className={css.foot}><p className={css.note}>{t.privacy}</p></div>
      </nav>

      <nav aria-label={t.menuTitle} className={css.tabbar}>
        {tabs.map((x) => {
          const on = tabActive(x, path);
          const inner = (
            <>
              {on ? <span aria-hidden="true" className={css.tabMark} /> : null}
              <Icon name={x.icon} size={22} stroke={on ? 1.9 : 1.6} />{t[x.label]}
            </>
          );
          return x.href ? (
            <Link key={x.id} href={x.href} className={css.tab} aria-current={on ? "page" : undefined}>{inner}</Link>
          ) : (
            <button key={x.id} type="button" className={css.tab} aria-current={on ? "page" : undefined} aria-haspopup="dialog" aria-expanded={openTab?.id === x.id}
              onClick={(e) => { trigger.current = e.currentTarget; setOpenFor({ path, tab: x.id }); }}>{inner}</button>
          );
        })}
      </nav>
      {openTab ? (
        <div className={css.overlay} onClick={close}>
          <div ref={sheet} role="dialog" aria-modal="true" aria-label={t[openTab.label]} className={css.sheet} onClick={(e) => e.stopPropagation()}>
            <div className={css.sheetHead}>
              <strong>{t[openTab.label]}</strong>
              <button type="button" className={css.burger} aria-label={t.menuClose} onClick={close}><Icon name="x" size={20} stroke={2} /></button>
            </div>
            <div className={css.links}>{openTab.items.map((i) => item(i, css.sheetLink))}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}

/**
 * Si la ruta es de una sección que el subrol no usa, no se pinta. Es solo la capa visible: la página ya
 * redirige por servidor (`requireAdmin` lee la ruta) y la base bloquea los datos.
 */
export function SectionGate({ t, allowed, children }: { t: AdminText["nav"]; allowed: readonly AdminSection[]; children: React.ReactNode }) {
  const section = sectionOf(usePathname() ?? "/admin");
  if (section && !allowed.includes(section)) {
    return (
      <main className={css.page}>
        <Empty icon="lock" title={t.noAccess} text={t.noAccessSub}><Link href="/admin" className="btn btn-secondary btn-sm">{t.toResumen}</Link></Empty>
      </main>
    );
  }
  return <>{children}</>;
}

/** Barra superior fija (móvil y escritorio): título de la sección y, a la derecha, lo que no cabe en las categorías. */
export function AdminTopBar({ t, allowed }: { t: AdminText["nav"]; allowed: readonly AdminSection[] }) {
  const path = usePathname() ?? "/admin";
  return (
    <header className={css.topbar}>
      <p className={css.ttitle}>{t[currentLabel(path)]}</p>
      <nav aria-label={t.label} className={css.tright}>
        {topLinks(allowed).map((i) => (
          <Link key={i.href} href={i.href} className={css.tlink} aria-current={isActive(path, i.href) ? "page" : undefined}>{t[i.label]}</Link>
        ))}
        <Link href="/inicio" className={`${css.tlink} ${css.tback}`}><Icon name="back" size={16} />{t.back}</Link>
      </nav>
    </header>
  );
}
