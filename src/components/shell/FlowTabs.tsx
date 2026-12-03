import Link from "next/link";
import { closureTarget } from "@/server/closure";
import type { Session } from "@/server/session";
import { flowSubTabs, type SubTabKey } from "./nav-lib";
import css from "./flow-tabs.module.css";

const T = {
  es: { aria: "Secciones de Flujo de caja", plan: "Plan", vsreal: "Vs. real", cierre: "Cierre", gastos: "Gastos", pending: "Hay un mes por cerrar" },
  en: { aria: "Cash flow sections", plan: "Plan", vsreal: "Vs. actual", cierre: "Close", gastos: "Spending", pending: "A month is waiting to be closed" },
} as const;

/**
 * Pestañas chicas de Flujo de caja (Plan · Vs. real · Cierre · Gastos), debajo de la barra superior. Las oculta lo que admin apagó.
 * `pending`: si la página ya sabe si hay un mes por cerrar, lo pasa; si no, se consulta aquí.
 */
export async function FlowTabs({ s, active, pending }: { s: Session; active: SubTabKey; pending?: boolean }) {
  const t = T[s.locale];
  const menu = s.config.menu;
  const tabs = flowSubTabs(menu, `/plan/mes/${s.month}`);
  if (tabs.length === 0) return null;
  const due = tabs.some((x) => x.key === "cierre") && (pending ?? (await closureTarget(s)) !== null);
  return (
    <nav aria-label={t.aria} className={css.tabs}>
      {tabs.map((x) => (
        <Link key={x.key} href={x.href} className={css.tab} aria-current={x.key === active ? "page" : undefined}>
          {t[x.key]}
          {x.key === "cierre" && due ? <><span aria-hidden="true" className={css.dot} /><span className="sr-only">{t.pending}</span></> : null}
        </Link>
      ))}
    </nav>
  );
}
