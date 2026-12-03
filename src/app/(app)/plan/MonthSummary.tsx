import { fill } from "@/i18n";
import { formatMoney, monthName, type MoneyFormat } from "@/lib/engine";
import type { MonthView } from "@/server/data";
import { flowText } from "./lib";
import type { PlanText } from "./messages";
import css from "./plan.module.css";

/**
 * Cómo va el mes en curso, arriba del Plan anual (Jonathan, 3 dic 2026): es lo que quedó de la pestaña "Plan vs. real".
 * Pagado de lo planeado, lo que falta y el flujo de caja del mes. Se refresca con cada marca (las acciones revalidan /plan).
 */
export function MonthSummary({ view, fmt, locale, m }: { view: MonthView; fmt: MoneyFormat; locale: "es" | "en"; m: PlanText }) {
  const t = m.mes;
  const money = (c: number) => formatMoney(c, fmt);
  const share = view.plan.expense > 0 ? Math.min(1, view.paidCents / view.plan.expense) : 0;
  const net = view.plan.net;
  return (
    <section aria-label={fill(t.summary, { month: monthName(view.month, locale) })} className={css.progress}>
      <div className={css.progressTop}>
        <div>
          <span>
            <strong>{fill(t.summary, { month: monthName(view.month, locale) })}</strong>{" · "}
            <span className="only-desktop">{fill(t.paidOf, { amount: money(view.plan.expense) })}</span>
            <span className="only-mobile">{fill(t.paidOfShort, { amount: money(view.plan.expense) })}</span>
          </span>
          <span className={`num big ${css.progressBig}`}>{money(view.paidCents)}</span>
        </div>
        <div className={css.stats}>
          <div><span><span className="only-desktop">{t.income}</span><span className="only-mobile">{t.incomeShort}</span></span><span className="num">{money(view.plan.income)}</span></div>
          <div><span>{t.pending}</span><span className="num">{money(view.missingCents)}</span></div>
          <div><span>{net < 0 ? t.missing : t.left}</span><span className="num">{flowText(net, money)}</span></div>
        </div>
      </div>
      <div className={css.progressBar} role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}><span style={{ width: `${share * 100}%` }} /></div>
    </section>
  );
}
