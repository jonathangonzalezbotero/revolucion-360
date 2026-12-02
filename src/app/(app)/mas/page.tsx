import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { fill } from "@/i18n";
import { Icon, type IconName } from "@/components/ui/Icon";
import { requireUser } from "@/server/session";
import { signOut } from "@/app/(auth)/actions";
import { InstallHelp } from "@/components/pwa/Pwa";
import { M as PM } from "../perfil/messages";
import { M } from "./messages";
import css from "./mas.module.css";

export const metadata: Metadata = { title: "Tu cuenta" };

type Row = { key: string; href: string; icon: IconName; label: string; sub: string };

/** "Tu cuenta" (mockup Mas-movil): perfil, avisos, suscripción, ayuda y salir. Ya no es un menú "Más": las secciones viven en la barra y el menú lateral. */
export default async function MasPage() {
  const s = await requireUser();
  const m = M[s.locale];
  const nav = s.t.nav;
  const unreadRes = await s.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  if (unreadRes.error) throw new Error(`db: ${unreadRes.error.message}`);
  const unread = unreadRes.count ?? 0;
  const name = s.profile.name || s.profile.email;
  const initial = name.trim().charAt(0).toUpperCase();

  const account: Row[] = [
    { key: "perfil", href: "/perfil", icon: "user", label: m.perfil, sub: m.sub.perfil },
    { key: "notificaciones", href: "/notificaciones", icon: "bell", label: nav.notificaciones, sub: unread === 0 ? m.sub.notifNone : unread === 1 ? m.sub.notifOne : fill(m.sub.notifUnread, { n: unread }) },
    { key: "suscripcion", href: "/suscripcion", icon: "card", label: nav.suscripcion, sub: PM[s.locale].plan.states[s.entitlement.state] },
    { key: "ayuda", href: "/ayuda", icon: "help", label: nav.ayuda, sub: m.sub.ayuda },
  ];
  const numbers: Row[] = [
    { key: "diagnostico", href: "/diagnostico", icon: "spark", label: m.diagnostico, sub: m.sub.diagnostico },
    ...(s.canEdit ? [{ key: "asistente", href: "/asistente", icon: "wand" as IconName, label: m.asistente, sub: m.sub.asistente }] : []),
    ...(s.isAdmin ? [{ key: "admin", href: "/admin", icon: "shield" as IconName, label: nav.admin, sub: m.sub.admin }] : []),
  ];

  const list = (rows: Row[], last?: React.ReactNode) => (
    <div className={css.list}>
      {rows.map((r) => (
        <Link key={r.key} href={r.href} className={css.row}>
          <span aria-hidden="true" className={css.icon}><Icon name={r.icon} size={19} /></span>
          <span className={css.text}><span className={css.label}>{r.label}</span><span className={css.sub}>{r.sub}</span></span>
          <span aria-hidden="true" className={css.chev}>›</span>
        </Link>
      ))}
      {last}
    </div>
  );

  return (
    <main className="page" style={{ maxWidth: 720 }}>
      <header className="page-header">
        <h1>{m.title}</h1>
      </header>
      <Link href="/perfil" className={css.profile}>
        <span aria-hidden="true" className="avatar" style={{ width: 44, height: 44, fontSize: 16 }}>{initial}</span>
        <span className={css.text}><span className={css.label} style={{ fontSize: 16 }}>{name}</span><span className={css.sub}>{m.viewProfile}</span></span>
        <span aria-hidden="true" className={css.chev}>›</span>
      </Link>
      <section aria-label={m.groupAccount} className={css.group}>
        <h2 className="eyebrow" style={{ margin: "8px 4px 0" }}>{m.groupAccount}</h2>
        {list(account)}
      </section>
      <section aria-label={m.groupNumbers} className={css.group}>
        <h2 className="eyebrow" style={{ margin: "8px 4px 0" }}>{m.groupNumbers}</h2>
        {list(numbers, (
          <form action={signOut} style={{ display: "contents" }}>
            <button type="submit" className={css.row}>
              <span aria-hidden="true" className={css.icon}><Icon name="out" size={19} /></span>
              <span className={css.text}><span className={css.label}>{nav.salir}</span><span className={css.sub}>{m.sub.salir}</span></span>
            </button>
          </form>
        ))}
      </section>
      <div className="card" style={{ padding: 16 }}><InstallHelp locale={s.locale} /></div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 4px" }}>
        <Image src="/brand/sello.png" alt="Revolución del Dinero" width={36} height={36} />
        <span className="xs muted">{s.t.endorsement1} <strong style={{ color: "var(--tinta)" }}>{s.t.endorsement2}</strong></span>
      </div>
    </main>
  );
}
