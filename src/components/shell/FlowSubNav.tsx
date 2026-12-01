"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { flowSection, type FlowKey } from "./nav-lib";
import css from "./nav.module.css";

/**
 * Sub-menú de Flujo de caja (mockup Plan-movil): pestañas arriba de Plan anual, Movimientos, Proyección, Análisis y Cierre.
 * Solo se pinta en esas rutas; la actual va marcada; en móvil se desliza de lado.
 */
export function FlowSubNav({ tabs, label }: { tabs: { key: FlowKey; label: string; soon?: boolean; soonLabel?: string }[]; label: string }) {
  const current = flowSection(usePathname());
  if (!current || tabs.length === 0) return null;
  return (
    <nav aria-label={label} className={css.sub}>
      {tabs.map((t) =>
        t.soon ? (
          <span key={t.key} aria-disabled="true" className={`${css.pill} ${css.pillSoon}`}>{t.label}{t.soonLabel ? <small>{t.soonLabel}</small> : null}</span>
        ) : (
          <Link key={t.key} href={"/" + t.key} aria-current={t.key === current ? "page" : undefined} className={css.pill} data-on={t.key === current || undefined}>{t.label}</Link>
        ),
      )}
    </nav>
  );
}
