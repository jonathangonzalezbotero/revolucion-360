import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Empty } from "@/components/ui/basics";
import { fill } from "@/i18n";
import { etapas, formatMoney, libertad, withoutDuplicateCards } from "@/lib/engine";
import { loadDiagnosticInput, loadMonthView } from "@/server/data";
import { loadPatrimonio } from "@/server/patrimonio";
import { requireUser } from "@/server/session";
import { term } from "@/server/terms";
import { Libertad } from "./Libertad";
import { consumerDebt, defaultContribution, rentsOf } from "./lib";
import { M } from "./messages";
import s from "./libertad.module.css";

export const metadata: Metadata = { title: "Libertad financiera" };

export default async function LibertadPage() {
  const u = await requireUser();
  const m = M[u.locale];
  if (u.config.menu.inversiones === "off") notFound();
  if (u.config.menu.inversiones !== "on") {
    return (
      <main className="page">
        <header className="page-header"><div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span className="muted" style={{ fontSize: 14 }}>{m.eyebrow}</span><h1>{m.title}</h1></div></header>
        <Empty icon="flag" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }
  const { fmt, locale } = u;
  const [p, view, diag, passiveRes, debtRes, countryRes] = await Promise.all([
    loadPatrimonio(u),
    loadMonthView(u, u.year, u.month),
    loadDiagnosticInput(u, u.year, u.month),
    u.supabase.from("plan_lines").select("id").eq("year", u.year).eq("kind", "income").eq("passive", true).is("archived_at", null),
    u.supabase.from("debts").select("kind, balance_cents").is("closed_at", null),
    u.supabase.from("countries").select("terms").eq("code", u.profile.country).maybeSingle(),
  ]);
  if (passiveRes.error || debtRes.error) throw new Error("db: libertad");
  const countryTerms = (countryRes.data?.terms ?? {}) as Record<string, string>;
  const retirement = term(u, "retirement", countryTerms);

  const passiveIds = new Set(passiveRes.data.map((r) => r.id));
  const rentsCents = rentsOf(view.groups.flatMap((g) => g.lines.map((l) => ({ id: l.line.id, plannedCents: l.plannedCents }))), passiveIds);
  const base = {
    expensesCents: Math.max(0, diag.expenseCents - diag.savingCents), investedCents: p.investedCents, retirementCents: p.retirementCents, rentsCents,
    contributionCents: defaultContribution(view.groups),
  };

  // Etapas con los números reales (no con los del "¿Qué pasa si…?").
  const lib = libertad({ monthlyExpensesCents: base.expensesCents, investedCents: base.investedCents, retirementCents: base.retirementCents, rentsMonthlyCents: rentsCents, monthlyContributionCents: base.contributionCents });
  const debtCents = consumerDebt(withoutDuplicateCards(debtRes.data.map((d) => ({ kind: d.kind, balanceCents: d.balance_cents })), p.accounts.some((a) => a.kind === "card")), p.cardsCents);
  const et = etapas({ emergencyFundCents: diag.emergencyFundCents, basicMonthlyCents: diag.basicExpensesCents, consumerDebtCents: debtCents, passiveMonthlyCents: lib.passiveMonthlyCents, monthlyExpensesCents: base.expensesCents });
  const fundGoal = diag.basicExpensesCents * 3;
  const pctOf = (x: number) => Math.round(x * 100);
  const detail = (n: number, progress: number, done: boolean): string => {
    if (n === 1) return fundGoal > 0 ? fill(m.stageFund, { saved: formatMoney(diag.emergencyFundCents, fmt), goal: formatMoney(fundGoal, fmt), pct: pctOf(progress) }) : m.stageFundNone;
    if (n === 2) return done ? m.stageDebtDone : fill(m.stageDebt, { amount: formatMoney(debtCents, fmt) });
    if (n === 3) return fill(m.stageIndep, { amount: formatMoney(diag.basicExpensesCents, fmt), pct: pctOf(progress) });
    return fill(m.stageFree, { amount: formatMoney(base.expensesCents, fmt), pct: pctOf(progress) });
  };
  const stages = (
    <section className={s.panel} aria-labelledby="led">
      <h2 id="led">{m.stagesTitle}</h2>
      <ol className={s.stages}>
        {et.list.map((e) => {
          const state = e.done ? "done" : e.n === et.current ? "current" : "pending";
          return (
            <li key={e.n} className={s.stage} data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span className={s.stageTop}><span>{fill(m.stage, { n: e.n })}</span><b>{state === "done" ? m.stageDone : state === "current" ? m.stageNow : m.stagePending}</b></span>
              <strong>{m.stageNames[e.n - 1]}</strong>
              <span>{detail(e.n, e.progress, e.done)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );

  return (
    <main className="page">
      <header className="page-header">
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Link href="/patrimonio" style={{ fontSize: 14, fontWeight: 600, alignSelf: "flex-start" }}>{m.back}</Link>
          <h1>{m.title}</h1>
        </div>
      </header>
      <Libertad m={m} locale={locale} fmt={fmt} startYear={u.year} base={base} retirement={retirement} stages={stages} />
      <p className={s.disclaimer}>{m.disclaimer} {u.t.disclaimer}</p>
    </main>
  );
}
