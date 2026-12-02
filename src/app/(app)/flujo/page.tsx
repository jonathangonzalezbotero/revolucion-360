import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Money, PageHeader } from "@/components/ui/basics";
import { type IconName } from "@/components/ui/Icon";
import { fill } from "@/i18n";
import { formatMoney, monthName } from "@/lib/engine";
import { closureTarget } from "@/server/closure";
import { loadMonthView, loadPlan, monthRange } from "@/server/data";
import { requireUser } from "@/server/session";
import { Tiles, type Tile } from "../patrimonio/Tiles";
import { incomeToday } from "../inicio/lib";
import { loadHabit } from "../repaso/data";
import { cards, closeLine, monthFlow, movementsLine, perDayCents, type CardKey } from "./lib";
import { flowFrom } from "../plan/lib";
import { loadPlanStartMonth } from "../plan/start";
import { M } from "./messages";
import s from "./flujo.module.css";

export const metadata: Metadata = { title: "Flujo de caja" };

const ICON: Record<CardKey, IconName> = { plan: "plan", movimientos: "mov", proyeccion: "trend", analisis: "pie", cierre: "check", "dia-de-pago": "wallet" };
const HREF: Record<CardKey, string> = { plan: "/plan", movimientos: "/movimientos", proyeccion: "/proyeccion", analisis: "/analisis", cierre: "/cierre", "dia-de-pago": "/dia-de-pago" };

export default async function FlujoPage() {
  const u = await requireUser();
  const m = M[u.locale];
  const menu = u.config.menu;
  if (menu.plan !== "on") {
    return (
      <main className="page">
        <PageHeader title={m.title} eyebrow={m.eyebrow} />
        <Empty icon="wallet" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }
  const { fmt, locale } = u;
  const signed = (c: number) => formatMoney(c, fmt, { sign: true });
  const [view, plan, habit, target, startMonth] = await Promise.all([loadMonthView(u, u.year, u.month), loadPlan(u, u.year), loadHabit(u), closureTarget(u), loadPlanStartMonth(u, u.year)]);
  const [from, to] = monthRange(u.year, u.month);
  const [txRes, reviewRes] = await Promise.all([
    u.supabase.from("transactions").select("id", { count: "exact", head: true }).is("deleted_at", null).gte("date", from).lte("date", to),
    u.supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "review").is("deleted_at", null),
  ]);
  const flow = monthFlow(view.plan, view.real);
  const day = perDayCents(habit.available);
  const payday = incomeToday({ lines: plan.lines, cells: plan.cells, today: u.today }).length > 0;
  const mov = movementsLine(txRes.count ?? 0, reviewRes.count ?? 0);
  const close = closeLine(target);

  const title: Record<CardKey, string> = { plan: m.planCard, movimientos: u.t.nav.movimientos, proyeccion: m.proyCard, analisis: m.anaCard, cierre: m.cierreCard, "dia-de-pago": m.payCard };
  const text: Record<CardKey, string> = {
    // Mismo criterio que el Plan anual: los meses antes de que la persona empezó no suman (decidido 2 dic 2026).
    plan: startMonth > 1
      ? fill(m.planLineFrom, { month: monthName(startMonth, u.locale).toLowerCase(), amount: signed(flowFrom(plan.lines, plan.cells, startMonth).total.net) })
      : fill(m.planLineYear, { amount: signed(flowFrom(plan.lines, plan.cells, 1).total.net) }),
    movimientos: mov.key === "none" ? m.movNone : mov.key === "count" ? fill(mov.n === 1 ? m.movCountOne : m.movCount, { n: mov.n }) : fill(mov.review === 1 ? m.movReviewOne : m.movReview, { n: mov.n, r: mov.review }),
    proyeccion: m.proyLine,
    analisis: m.anaLine,
    cierre: close.key === "done" ? m.cierreDone : fill(close.key === "late" ? m.cierreLate : m.cierreDue, { month: monthName(close.month, locale).toLowerCase() }),
    "dia-de-pago": m.payLine,
  };
  const tiles: Tile[] = cards(menu, payday).map((x) => ({ key: x.key, href: HREF[x.key], icon: ICON[x.key], title: title[x.key], text: text[x.key], state: x.state }));

  return (
    <main className="page">
      <PageHeader title={m.title} eyebrow={m.eyebrow} />

      <section className={s.hero} aria-labelledby="flj">
        <h2 id="flj" className={s.heroLabel}>{fill(m.label, { month: monthName(u.month, locale) })}</h2>
        <Money cents={flow.cents} fmt={fmt} sign colored className={`big ${s.total}`} />
        <span className={`${s.change} muted`}>{flow.basis === "plan" ? m.plan : fill(m.planAlso, { amount: signed(flow.planCents) })}</span>
        {day !== null ? <p className={s.perDay}>{fill(habit.available.state === "over" ? m.perDayOver : m.perDay, { amount: formatMoney(day, fmt) })}</p> : null}
      </section>

      <Tiles tiles={tiles} label={m.parts} soon={m.soonTitle} />

      <p className="xs muted">{m.note}</p>
    </main>
  );
}
