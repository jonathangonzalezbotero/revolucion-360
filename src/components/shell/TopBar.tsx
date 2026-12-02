"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { InstallHelp } from "@/components/pwa/Pwa";
import { signOut } from "@/app/(auth)/actions";
import type { Locale } from "@/i18n";
import { barLeft } from "./nav-lib";
import css from "./nav.module.css";

export type TopBarProps = {
  locale: Locale;
  /** Textos ya resueltos en el servidor: títulos por clave, "Flujo de caja"/"Patrimonio", etc. */
  titles: Record<string, string>;
  m: { back: string; close: string; install: string; viewProfile: string; bell: string; account: string; perfil: string; suscripcion: string; diagnostico: string; asistente: string; ayuda: string; admin: string; salir: string; notificaciones: string; logoAlt: string };
  name: string;
  email: string;
  initial: string;
  unread: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  /** Pantallas sin menú (asistente de quien ya terminó el onboarding): "‹ Inicio" fijo a la izquierda en vez del título de la ruta. */
  backHome?: boolean;
};

const FOCUSABLE = 'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Barra fija de arriba: título, "‹ Grupo" o "‹ Padre" a la izquierda; campana y foto (abre el panel de la cuenta) a la derecha. */
export function TopBar({ locale, titles, m, name, email, initial, unread, canEdit, isAdmin, backHome }: TopBarProps) {
  const path = usePathname();
  const left = backHome ? ({ kind: "parent", key: "inicio", href: "/inicio" } as const) : barLeft(path);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = trigger.current;
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.key !== "Tab" || !panel.current) return;
      const els = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (els.length === 0) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!panel.current.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); opener?.focus(); };
  }, [open]);

  const row = (href: string, icon: IconName, label: string) => (
    <Link href={href} className={css.item}><Icon name={icon} size={18} color="var(--gris-3)" />{label}</Link>
  );

  return (
    <header className={css.bar}>
      <div className={css.left}>
        {left.kind === "home" ? (
          <>
            <Image src="/brand/logo-360.webp" alt={m.logoAlt} width={900} height={219} priority className={css.logo} />
            <p className={`${css.title} ${css.homeTitle}`}>{titles.inicio}</p>
          </>
        ) : left.kind === "group" ? (
          <Link href={left.href} className={css.back} aria-label={`${m.back} ${titles[left.group]}`}>
            <Icon name="back" size={20} />{titles[left.group]}
          </Link>
        ) : left.kind === "parent" ? (
          <Link href={left.href} className={css.back} aria-label={`${m.back} ${titles[left.key]}`}>
            <Icon name="back" size={20} />{titles[left.key]}
          </Link>
        ) : <p className={css.title}>{titles[left.key] ?? ""}</p>}
      </div>
      <div className={css.right}>
        <Link href="/notificaciones" className={css.btn} aria-label={m.bell} title={m.bell}>
          <Icon name="bell" size={21} />
          {unread ? <span aria-hidden="true" className={css.dot} /> : null}
        </Link>
        <button ref={trigger} type="button" className={css.btn} aria-label={m.account} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}>
          <span aria-hidden="true" className="avatar">{initial}</span>
        </button>
      </div>
      {open ? (
        <>
          <div className={css.scrim} onClick={() => setOpen(false)} aria-hidden="true" />
          <div ref={panel} role="dialog" aria-modal="true" aria-label={m.account} className={css.panel}
            onClick={(e) => { if ((e.target as HTMLElement).closest("a[href]")) setOpen(false); }}>
            <div className={css.panelHead}>
              <Link href="/perfil" className={css.profile}>
                <span aria-hidden="true" className="avatar" style={{ width: 40, height: 40, fontSize: 15 }}>{initial}</span>
                <span className={css.who}><strong>{name}</strong><span>{email}</span></span>
              </Link>
              <button type="button" className={css.btn} aria-label={m.close} onClick={() => setOpen(false)}><Icon name="x" size={20} /></button>
            </div>
            <div className={css.sep} />
            {row("/perfil", "user", m.perfil)}
            {row("/notificaciones", "bell", m.notificaciones)}
            {row("/suscripcion", "card", m.suscripcion)}
            {row("/diagnostico", "spark", m.diagnostico)}
            {canEdit ? row("/asistente", "wand", m.asistente) : null}
            <details className={css.install}>
              <summary className={css.item}><Icon name="download" size={18} color="var(--gris-3)" />{m.install}</summary>
              <div className={css.installBody}><InstallHelp locale={locale} /></div>
            </details>
            {row("/ayuda", "help", m.ayuda)}
            {isAdmin ? row("/admin", "shield", m.admin) : null}
            <div className={css.sep} />
            <form action={signOut}>
              <button type="submit" className={css.item}><Icon name="out" size={18} color="var(--gris-3)" />{m.salir}</button>
            </form>
          </div>
        </>
      ) : null}
    </header>
  );
}
