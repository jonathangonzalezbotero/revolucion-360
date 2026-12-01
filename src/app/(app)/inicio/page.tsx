import type { Metadata } from "next";
import Link from "next/link";
import { fill } from "@/i18n";
import { Bar, Empty, ListLink, Money, PageHeader } from "@/components/ui/basics";
import { Icon } from "@/components/ui/Icon";
import { addDays, diffDays, formatDate, formatMoney, goalPlan, goalSaved, monthName, streak, weekStart, weekdayName, yearTotals } from "@/lib/engine";
import { closureTarget } from "@/server/closure";
import { loadAccounts, loadMonthView, loadPlan, must } from "@/server/data";
import { loadPatrimonio } from "@/server/patrimonio";
import { requireUser } from "@/server/session";
import { loadHabit } from "../repaso/data";
import { M as RM } from "../retos/messages";
import { loadRetoSignal, loadRetos } from "../retos/server";
import { sortGoals } from "../metas/lib";
import { RetoToday } from "./RetoToday";
import { incomeToday, dueToPay, perDay } from "./lib";
import { M } from "./messages";
import { ToPay } from "./ToPay";
import { YearChart } from "./YearChart";
import { ILLU } from "@/lib/images";

export const metadata: Metadata = { title: "Inicio" };

export default async function InicioPage() {
  const s = await requireUser();
  const m = M[s.locale];
  const [plan, view, accounts, target, goalsRes, reviewRes, companyRes, weeksRes, unreadRes] = await Promise.all([
    loadPlan(s, s.year), loadMonthView(s, s.year, s.month), loadAccounts(s), closureTarget(s),
    s.supabase.from("goals").select("id, name, target_cents, target_date, account_id, account_mode, goal_entries(amount_cents)").is("archived_at", null).is("completed_at", null).order("created_at"),
    s.supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "review").is("deleted_at", null),
    s.supabase.from("company_entries").select("amount_cents").eq("kind", "retiro").eq("class", "sin_clasificar"),
    s.supabase.from("activity_weeks").select("week_start, wildcard").gte("week_start", addDays(s.today, -70)),
    s.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const goals = must(goalsRes), company = must(companyRes), weeks = must(weeksRes);
  const unread = (unreadRes.count ?? 0) > 0;
  const month = monthName(s.month, s.locale).toLowerCase();
  const net = view.plan.net;
  const review = reviewRes.count ?? 0;
  const unclassified = company.reduce((a, r) => a + r.amount_cents, 0);
  const business = accounts.find((a) => a.kind === "business");
  const stale = accounts.length > 0 && accounts.every((a) => diffDays(s.today, a.balanceDate) > 35);
  const st = streak(weeks.map((w) => ({ weekStart: w.week_start, wildcard: w.wildcard })), weekStart(s.today));
  const year = yearTotals(plan.lines, plan.cells);
  const hasPlan = plan.lines.length > 0;
  const [habit, retoSignal, worth] = await Promise.all([hasPlan ? loadHabit(s) : null, loadRetoSignal(s), s.config.menu.cuentas === "on" ? loadPatrimonio(s) : null]);
  // Opción B (Jonathan, 25 nov 2026): con un reto activo, "Reto de hoy" va arriba de todo.
  const retos = retoSignal.active > 0 ? await loadRetos(s, { board: false }) : null;
  const reto = retos ? (retos.active.find((a) => a.mode === "ask") ?? retos.active[0] ?? null) : null;

  const money = (c: number) => formatMoney(c, s.fmt);
  const pd = habit ? perDay(habit.available) : null;
  const signed = (c: number) => `${c < 0 ? "−" : "+"}${money(Math.abs(c))}`;

  // Metas: lo ahorrado es el saldo de la cuenta si es solo de la meta ('own'); si no, sus aportes.
  const acc = new Map(accounts.map((a) => [a.id, a]));
  const goalViews = sortGoals(goals.map((g) => {
    const a = g.account_id ? acc.get(g.account_id) : undefined;
    const saved = goalSaved(g.account_mode === "own" && a ? { kind: "own", accountBalanceCents: a.balanceCents } : { kind: g.account_id ? "shared" : "none", entries: g.goal_entries.map((e) => e.amount_cents) });
    return { g, savedCents: saved, gp: goalPlan(g.target_cents, [saved], g.target_date, s.today), account: a?.name ?? "" };
  }));
  const [mainGoal, ...otherGoals] = goalViews;

  const paidAsk = !s.canEdit || !habit ? [] : dueToPay({ lines: plan.lines, cells: plan.cells, paid: habit.paid, today: s.today });
  const askItems = paidAsk.map((d) => ({ lineId: d.lineId, name: d.name, amount: money(d.amountCents), amountCents: d.amountCents }));
  const payday = incomeToday({ lines: plan.lines, cells: plan.cells, today: s.today });

  const todo: React.ReactNode[] = [];
  if (s.config.menu.plan === "on") for (const p of payday) todo.push(<ListLink key={`pd${p.lineId}`} href={`/dia-de-pago?linea=${p.lineId}`} icon="wallet" iconColor="var(--verde)" title={fill(m.payday, { name: p.name, amount: money(p.amountCents) })} text={m.paydaySub} />);
  if (review > 0 && s.config.menu.movimientos === "on") todo.push(<ListLink key="rev" href="/movimientos?ver=revisar" icon="mov" iconColor="var(--naranja)" title={review === 1 ? m.reviewOne : fill(m.review, { n: review })} text={m.reviewSub} />);
  if (unclassified > 0 && s.config.menu.deudas === "on") todo.push(<ListLink key="co" href="/deudas#empresa" icon="receipt" iconColor="var(--azul-oscuro)" title={fill(m.company, { amount: money(unclassified), name: business?.name ?? "" })} text={m.companySub} />);
  if (target) todo.push(<ListLink key="cl" href="/cierre" icon="check" title={fill(m.closure, { month: monthName(target.month, s.locale).toLowerCase() })} text={fill(m.closureSub, { next: monthName((target.month % 12) + 1, s.locale).toLowerCase() })} />);
  if (stale && s.config.menu.cuentas === "on") todo.push(<ListLink key="bal" href="/cuentas" icon="wallet" title={m.balances} text={m.balancesSub} />);
  if (st.missedWeek && st.wildcardAvailable && s.config.gamification) todo.push(<ListLink key="wc" href="/perfil#racha" icon="flame" iconColor="var(--amarillo-oscuro)" title={m.wildcard} text={m.wildcardSub} />);

  const initial = (s.profile.name || s.profile.email || "?").trim().charAt(0).toUpperCase();
  const goalCard = (x: (typeof goalViews)[number], main: boolean) => (
    <Link key={x.g.id} href="/metas" className="card card-tight" style={{ display: "flex", flexDirection: "column", gap: 12, textDecoration: "none" }}>
      {main ? <div className="row-between"><span className="xs muted">{m.mainGoal}</span>{x.account ? <span className="xs muted">{fill(m.liveIn, { account: x.account })}</span> : null}</div> : null}
      <div className="row-between"><strong style={{ fontSize: 15 }}>{x.g.name}</strong>{main ? <strong className="num">{Math.round(x.gp.progress * 100)} %</strong> : <span className="xs muted">{x.g.target_date ? formatDate(x.g.target_date, s.locale) : m.noDate}</span>}</div>
      <Bar value={x.gp.progress} tone="var(--amarillo-oscuro)" label={x.g.name} />
      <div className="row-between small muted"><span>{m.saved} <Money cents={x.savedCents} fmt={s.fmt} style={{ color: "var(--tinta)", fontWeight: 600 }} /></span><span>{fill(m.ofTarget, { target: money(x.g.target_cents) })}{main && x.g.target_date ? ` · ${formatDate(x.g.target_date, s.locale)}` : ""}</span></div>
    </Link>
  );

  return (
    <main className="page">
      <PageHeader title={m.title} eyebrow={<>{fill(m.hello, { name: s.profile.name || "" })}<span className="only-desktop"> · {weekdayName(s.today, s.locale)} {formatDate(s.today, s.locale, "day")}</span></>}>
        {target && s.canEdit ? (
          <Link href="/cierre" className="btn"><span className="only-desktop">{fill(m.closeCta, { month: monthName(target.month, s.locale).toLowerCase() })}</span><span className="only-mobile">{m.closeCtaShort}</span></Link>
        ) : null}
        <span className="only-mobile row" style={{ gap: 10 }}>
          <Link href="/notificaciones" aria-label={unread ? m.bellUnread : m.bell} style={{ position: "relative", display: "inline-flex", minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon name="bell" size={22} />
            {unread ? <span aria-hidden="true" style={{ position: "absolute", top: 9, right: 10, width: 9, height: 9, borderRadius: "50%", background: "var(--naranja)" }} /> : null}
          </Link>
          <Link href="/mas" aria-label={m.account} style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--amarillo-pastel)", color: "var(--tinta)", fontWeight: 600, display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}><span aria-hidden="true">{initial}</span></Link>
        </span>
      </PageHeader>

      {reto ? <RetoToday r={reto} t={m.reto} rm={RM[s.locale]} canEdit={s.canEdit} /> : null}

      {hasPlan && pd ? (
        <section aria-labelledby="fc" className="dark-block" style={{ display: "flex", flexWrap: "wrap", gap: 32, justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: "1 1 340px" }}>
            <h2 id="fc" style={{ fontSize: 14, fontWeight: 400, color: "var(--oscuro-texto)", margin: 0 }}>{fill(m.cash, { month })}</h2>
            {pd.state === "none" ? (
              <>
                <span style={{ fontSize: 15, color: "var(--oscuro-texto-2)", maxWidth: 460 }}>{m.habit.none}</span>
                {s.config.menu.plan === "on" ? <Link href="/plan" className="link">{m.habit.noneCta}</Link> : null}
              </>
            ) : (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px" }}>
                  <span style={{ fontSize: 16, color: "var(--oscuro-texto)" }}>{m.perDayLead}</span>
                  <span className="num big" style={{ fontSize: "clamp(44px, 6vw, 56px)" }}>{money(pd.perDayCents)}</span>
                  <span style={{ fontSize: 16, color: "var(--oscuro-texto)" }}>{m.perDayUnit}</span>
                </div>
                <span style={{ fontSize: 14, color: "var(--oscuro-texto-2)", maxWidth: 460 }}>
                  {pd.state === "ok"
                    ? fill(pd.daysLeft === 1 ? m.perDayTextOne : m.perDayText, { left: money(pd.remainingCents), days: pd.daysLeft })
                    : fill(m.habit.overPlain, { over: money(pd.overCents), month })}
                </span>
              </>
            )}
          </div>
          <div className="dark-inner" style={{ flex: "1 1 280px", maxWidth: 360, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontSize: 13, color: "var(--oscuro-texto)" }}>{m.cashMonth}</span>
              <strong className="num" style={{ fontSize: 22 }}>{signed(net)}</strong>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 20px", fontSize: 14, color: "var(--oscuro-texto-2)" }}>
              <span>{m.in} <Money cents={view.plan.income} fmt={s.fmt} style={{ color: "var(--blanco)", fontWeight: 600 }} /></span>
              <span>{m.out} <Money cents={view.plan.expense} fmt={s.fmt} style={{ color: "var(--blanco)", fontWeight: 600 }} /></span>
              <span className="only-desktop">{m.paid} <Money cents={view.paidCents} fmt={s.fmt} style={{ color: "var(--blanco)", fontWeight: 600 }} /></span>
            </div>
          </div>
        </section>
      ) : null}

      {worth || s.config.menu.metas === "on" ? (
        <div className="grid-auto">
          {worth ? (
            <Link href="/patrimonio" className="card card-tight" style={{ display: "flex", flexDirection: "column", gap: 8, textDecoration: "none" }}>
              <span className="xs muted">{m.worth}</span>
              <Money cents={worth.totalCents} fmt={s.fmt} className="big" />
              <span className="small">
                {worth.changeCents === null || !worth.changeFrom ? <span className="muted">{m.worthFirst}</span> : (
                  <strong className={worth.changeCents >= 0 ? "pos" : undefined} style={worth.changeCents < 0 ? { color: "var(--rojo)" } : undefined}>
                    {fill(worth.changeCents >= 0 ? m.worthUp : m.worthDown, { amount: money(Math.abs(worth.changeCents)), month: monthName(worth.changeFrom.month, s.locale).toLowerCase() })}
                  </strong>
                )}
                <span className="muted only-desktop"> · {m.worthSee}</span>
              </span>
            </Link>
          ) : null}
          {s.config.menu.metas === "on" && mainGoal ? goalCard(mainGoal, true) : null}
          {s.config.menu.metas === "on" && !mainGoal ? <Empty icon="target" image={ILLU.vacioMetas} title={m.noGoals} text={m.noGoalsSub}><Link href="/metas?nueva=1" className="btn btn-secondary btn-sm">{m.createGoal}</Link></Empty> : null}
        </div>
      ) : null}

      <section aria-labelledby="hoy" className="stack">
        <h2 id="hoy">{m.today}</h2>
        {askItems.length || payday.length || todo.length ? (
          <div className="list">
            <ToPay items={askItems} month={s.month} today={s.today} t={m.paidAsk} />
            {todo}
          </div>
        ) : <div className="list"><div><span className="icon-box"><Icon name="tick" size={19} color="var(--verde)" /></span><span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}><strong style={{ fontSize: 15 }}>{m.nothing}</strong><span className="xs muted">{m.nothingSub}</span></span></div></div>}
        {habit ? <Link href="/repaso" className="card card-tight" style={{ textDecoration: "none", display: "flex", justifyContent: "space-between", gap: 12 }}><strong style={{ fontSize: 14 }}>{m.habit.repaso}</strong><span aria-hidden="true">›</span></Link> : null}
      </section>

      {s.config.menu.metas === "on" && otherGoals.length ? (
        <section aria-labelledby="metas" className="stack">
          <div className="row-between"><h2 id="metas">{m.otherGoals}</h2><Link href="/metas?nueva=1" className="link">{m.newGoal}</Link></div>
          <div className="grid-auto">{otherGoals.slice(0, 2).map((x) => goalCard(x, false))}</div>
        </section>
      ) : null}

      {hasPlan ? (
        <section aria-labelledby="anio" className="card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="row-between wrap"><h2 id="anio">{m.year}</h2><Link href="/plan" className="link">{m.openPlan}</Link></div>
          <YearChart months={year.map((y) => ({ income: y.income, expense: y.expense }))} current={s.month} fmt={s.fmt} locale={s.locale} t={m} />
        </section>
      ) : null}

      <Link href="/diagnostico" className="card" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 18, padding: "22px 26px" }}>
        <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: 12, background: "var(--amarillo-pastel)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Icon name="spark" size={24} /></span>
        <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 3 }}><strong style={{ fontSize: 16 }}>{m.diag}</strong><span className="small muted">{m.diagSub}</span></span>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{m.see}</span>
      </Link>
    </main>
  );
}
