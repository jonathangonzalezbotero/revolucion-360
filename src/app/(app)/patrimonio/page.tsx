import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Money, PageHeader } from "@/components/ui/basics";
import { type IconName } from "@/components/ui/Icon";
import { fill } from "@/i18n";
import { formatMoney, libertad, monthName } from "@/lib/engine";
import { loadMonthView, loadPlan } from "@/server/data";
import { loadPatrimonio } from "@/server/patrimonio";
import { requireUser } from "@/server/session";
import { loadRetoSignal } from "../retos/server";
import { loadTaxesActive } from "../impuestos/server";
import { retosState } from "@/components/shell/nav-lib";
import { Chart } from "./Chart";
import { Tiles, type Tile } from "./Tiles";
import { breakdown, buildChart, changeTone, chartPoints, savedInGoals } from "./lib";
import { M } from "./messages";
import s from "./patrimonio.module.css";

export const metadata: Metadata = { title: "Patrimonio" };

export default async function PatrimonioPage() {
  const u = await requireUser();
  const m = M[u.locale];
  if (u.config.menu.cuentas !== "on") {
    return (
      <main className="page">
        <PageHeader title={m.title} eyebrow={m.eyebrow} />
        <Empty icon="wallet" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }
  const { fmt, locale } = u;
  const p = await loadPatrimonio(u);
  const nothing = p.accounts.length === 0 && p.assets.length === 0 && p.debts.length === 0;
  if (nothing) {
    return (
      <main className="page">
        <PageHeader title={m.title} eyebrow={m.eyebrow} />
        <Empty icon="wallet" title={m.emptyTitle} text={m.emptyText}>
          <div className={s.empty}>
            <Link href="/cuentas" className="btn btn-primary btn-sm">{m.emptyAccounts}</Link>
            <Link href="/asistente" className="btn btn-secondary btn-sm">{m.emptyWizard}</Link>
          </div>
        </Empty>
      </main>
    );
  }

  const menu = u.config.menu;
  const b = breakdown({ accountsCents: p.accountsCents, investedCents: p.investedCents, retirementCents: p.retirementCents, belongingsCents: p.belongingsCents, cardsCents: p.cardsCents, debtsCents: p.debtsCents });
  const chart = buildChart(chartPoints(p.history, { year: u.year, month: u.month, totalCents: p.totalCents }));
  const tone = changeTone(p.changeCents);
  const since = p.changeFrom ? monthName(p.changeFrom.month, locale) : "";

  // Lo que sigue es independiente entre sí: una sola ronda (cada bloque con su condición de siempre).
  const [goalsData, libertadData, retos, taxes] = await Promise.all([
    menu.metas !== "off"
      ? Promise.all([
          u.supabase.from("goals").select("id, account_id, account_mode").is("archived_at", null).is("completed_at", null),
          u.supabase.from("goal_entries").select("goal_id, amount_cents"),
        ])
      : null,
    menu.inversiones !== "off" ? Promise.all([loadMonthView(u, u.year, u.month), loadPlan(u, u.year)]) : null,
    retosState(menu) === "off" ? null : loadRetoSignal(u),
    loadTaxesActive(u),
  ]);

  // Metas activas: ahorrado (cuenta propia = saldo; si no, aportes).
  let goalsLine = m.goalsNone;
  if (goalsData) {
    const [gr, er] = goalsData;
    if (gr.error || er.error) throw new Error("db: metas");
    const goals = (gr.data as unknown as { id: string; account_id: string | null; account_mode: string | null }[]).map((g) => ({ id: g.id, accountId: g.account_id, own: g.account_mode === "own" }));
    if (goals.length) {
      const saved = savedInGoals(goals, er.data.map((e) => ({ goalId: e.goal_id, amountCents: e.amount_cents })), (id) => p.accounts.find((a) => a.id === id)?.balanceCents ?? 0);
      goalsLine = fill(goals.length === 1 ? m.goalsOne : m.goalsLine, { n: goals.length, amount: formatMoney(saved, fmt) });
    }
  }

  // Libertad: cobertura de gastos con lo invertido + rentas del mes (aporte 0: solo el % de hoy).
  let libertadLine = m.libertadNone;
  if (libertadData) {
    const [view, yearPlan] = libertadData;
    const passive = new Set(yearPlan.lines.filter((l) => l.kind === "income" && l.passive === true).map((l) => l.id));
    const rents = view.groups.flatMap((g) => g.lines).filter((l) => passive.has(l.line.id)).reduce((a, l) => a + l.plannedCents, 0);
    // Gastos de vivir: sin ahorro, inversión ni aportes a metas (los pasivos no tienen que cubrir tu propio ahorro).
    const living = Math.max(0, view.plan.expense - view.groups.filter((g) => g.category.kind === "saving" || g.category.kind === "goal").reduce((a, g) => a + g.plannedCents, 0));
    const lib = libertad({ monthlyExpensesCents: living, investedCents: p.investedCents, retirementCents: p.retirementCents, rentsMonthlyCents: rents, monthlyContributionCents: 0 });
    if (living > 0) libertadLine = fill(m.libertadLine, { pct: Math.round(lib.progress * 100) });
  }

  const cardless = p.accounts.filter((a) => a.inNetworth && a.kind !== "card").length;
  const parts: Tile[] = [];
  const add = (key: string, state: string, icon: IconName, title: string, href: string, text: string) => { if (state !== "off") parts.push({ key, href, icon, title, text, state: state === "soon" ? "soon" : "on" }); };
  add("cuentas", menu.cuentas, "wallet", m.accounts, "/cuentas", fill(cardless === 1 ? m.accountsOne : m.accountsLine, { amount: formatMoney(p.accountsCents, fmt), n: cardless }));
  add("metas", menu.metas, "target", m.goals, "/metas", goalsLine);
  add("retos", retosState(menu), "flame", m.retos, "/retos", !retos || retos.active === 0 ? m.retosNone : retos.active === 1 ? m.retosOne : fill(m.retosMany, { n: retos.active }));
  add("deudas", menu.deudas, "card", m.debts, "/deudas", p.debtsCents > 0 ? fill(m.debtsLine, { amount: formatMoney(p.debtsCents, fmt) }) : m.debtsNone);
  // Impuestos y empresa: solo para quien la usa (apartado activo o cuenta de empresa). Los demás la abren desde Perfil.
  add("impuestos", taxes ? menu.deudas : "off", "receipt", m.taxes, "/impuestos", m.taxesLine);
  add("inversiones", menu.inversiones, "trend", m.investments, "/inversiones", p.investmentsCents > 0 ? fill(m.investmentsLine, { amount: formatMoney(p.investmentsCents, fmt) }) : m.investmentsNone);
  add("libertad", menu.inversiones, "flag", m.libertad, "/libertad", libertadLine);

  return (
    <main className="page">
      <PageHeader title={m.title} eyebrow={m.eyebrow}>
        {menu.cierre !== "off" ? <Link href="/cierre" className="btn btn-secondary btn-sm">{m.update}</Link> : null}
      </PageHeader>

      <section className={s.hero} aria-labelledby="ptd">
        <div className={s.heroTop}>
          <h2 id="ptd" className={s.heroLabel}>{m.today}</h2>
          <Money cents={p.totalCents} fmt={fmt} className={`big ${s.total}`} />
          {tone === "first" ? <span className={`${s.change} muted`}>{m.first}</span> : (
            <span className={`num ${s.change} ${tone === "up" ? "pos" : tone === "down" ? "neg" : ""}`}>
              <span aria-hidden="true">{tone === "up" ? "▲ " : tone === "down" ? "▼ " : ""}</span>
              {tone === "flat" ? fill(m.flat, { month: since }) : fill(tone === "up" ? m.up : m.down, { amount: formatMoney(Math.abs(p.changeCents ?? 0), fmt), month: since })}
            </span>
          )}
        </div>
      </section>

      <Tiles tiles={parts} label={m.parts} soon={m.soonTitle} />

      <div className={s.cols}>
        <section className={s.panel} aria-labelledby="bkd">
          <h2 id="bkd">{m.breakdown}</h2>
          <div className={s.sides}>
            <div>
              <h3>{m.have}</h3>
              <ul className={s.list}>
                {b.have.map((r) => <li key={r.key}><span>{m.rows[r.key][0]}<small>{m.rows[r.key][1]}</small></span><Money cents={r.cents} fmt={fmt} className="strong" /></li>)}
                <li className={s.sum}><span>{m.total}</span><Money cents={b.haveCents} fmt={fmt} /></li>
              </ul>
            </div>
            <div>
              <h3>{m.owe}</h3>
              <ul className={s.list}>
                {b.owe.map((r) => <li key={r.key}><span>{m.rows[r.key][0]}<small>{m.rows[r.key][1]}</small></span><span className="num neg">−{formatMoney(r.cents, fmt)}</span></li>)}
                <li className={s.sum}><span>{m.total}</span><span className="num neg">{b.oweCents > 0 ? "−" : ""}{formatMoney(b.oweCents, fmt)}</span></li>
              </ul>
            </div>
          </div>
          <p className={s.goalsNote}><strong>{m.goalsNote}</strong> {m.goalsNote2}</p>
        </section>

        <section className={s.panel} aria-label={m.chartAria}>
          {chart ? <Chart chart={chart} fmt={fmt} locale={locale} aria={m.chartAria} /> : (
            <Empty icon="trend" title={m.chartEmptyTitle} text={m.chartEmptyText} />
          )}
        </section>
      </div>

      <p className="xs muted">{m.note}</p>
    </main>
  );
}
