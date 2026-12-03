import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/ui/basics";
import { cellMap, cellOf, todayIn, yearTotals } from "@/lib/engine";
import { fetchAll, loadAccounts, loadPlan, must } from "@/server/data";
import { requireUser } from "@/server/session";
import { term } from "@/server/terms";
import { Deudas, type DebtView } from "./Deudas";
import { parseSchedule, type DebtKind, type PayFreq } from "./lib";
import { M } from "./messages";

export const metadata: Metadata = { title: "Deudas" };

// Solo deudas desde el 3 dic 2026 (Jonathan): el apartado para impuestos y la cuenta de la empresa viven en /impuestos.

export default async function DeudasPage() {
  const s = await requireUser();
  const m = M[s.locale];
  if (s.config.menu.deudas !== "on") {
    return (
      <main className="page">
        <PageHeader title={m.title} eyebrow={m.eyebrow} />
        <Empty icon="receipt" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }

  const jan1 = `${s.year}-01-01`;
  const [debtsRes, payments, plan, accounts, countryRes, futureRes] = await Promise.all([
    s.supabase.from("debts").select("id, name, kind, balance_cents, start_balance_cents, rate_bps, payment_cents, payment_frequency, next_due, schedule, closed_at").order("created_at"),
    fetchAll<{ debt_id: string; amount_cents: number }>((a, b) => s.supabase.from("debt_payments").select("debt_id, amount_cents").gte("date", jan1).lte("date", `${s.year}-12-31`).order("id").range(a, b)),
    loadPlan(s, s.year), loadAccounts(s),
    s.supabase.from("countries").select("terms").eq("code", s.profile.country).maybeSingle(),
    s.supabase.from("plan_lines").select("debt_id").gt("year", s.year).is("archived_at", null).not("debt_id", "is", null),
  ]);
  const debts = must(debtsRes), future = new Set(must(futureRes).map((l) => l.debt_id));
  const countryRow = must(countryRes);
  const countryTerms = (countryRow?.terms ?? {}) as Record<string, string>;
  const bnpl = term(s, "bnpl", countryTerms);

  // Plan: cuota del año por deuda (de su línea), ingresos del mes y del año para los porcentajes.
  const cells = cellMap(plan.cells);
  const year = yearTotals(plan.lines, plan.cells);
  const paidBy = new Map<string, number>();
  for (const pay of payments) paidBy.set(pay.debt_id, (paidBy.get(pay.debt_id) ?? 0) + pay.amount_cents);
  const tz = s.profile.timezone || "Australia/Sydney";

  const views: DebtView[] = debts.map((d) => {
    const lines = plan.lines.filter((l) => l.debtId === d.id);
    const vals = lines.flatMap((l) => Array.from({ length: 12 }, (_, i) => cellOf(cells, l.id, i + 1)));
    const later = lines.some((l) => Array.from({ length: 12 - s.month }, (_, i) => cellOf(cells, l.id, s.month + 1 + i)).some((v) => v > 0)) || future.has(d.id);
    return {
      id: d.id, name: d.name, kind: d.kind as DebtKind, balanceCents: d.balance_cents, startBalanceCents: d.start_balance_cents, rateBps: d.rate_bps,
      paymentCents: d.payment_cents, paymentFrequency: d.payment_frequency as PayFreq, nextDue: d.next_due, schedule: parseSchedule(d.schedule),
      closed: !!d.closed_at, closedDate: d.closed_at ? todayIn(tz, new Date(d.closed_at)) : null,
      paidYearCents: paidBy.get(d.id) ?? 0, range: vals.length ? [Math.min(...vals), Math.max(...vals)] : null, inPlan: lines.length > 0,
      askRemove: !!d.closed_at && later,
    };
  });
  const debtCat = plan.categories.find((c) => c.kind === "debt");

  return (
    <main className="page">
      <Deudas
        debts={views} monthIncomeCents={year[s.month - 1].income} yearIncomeCents={year.reduce((a, x) => a + x.income, 0)}
        paidYearCents={payments.reduce((a, x) => a + x.amount_cents, 0)}
        fmt={s.fmt} locale={s.locale} today={s.today} year={s.year} canEdit={s.canEdit} m={m} t={{ cancel: s.t.actions.cancel, save: s.t.actions.save }}
        bnpl={bnpl} category={debtCat?.name ?? m.category} planOn={s.config.menu.plan === "on"} cardsInAccounts={accounts.some((a) => a.kind === "card")}
      />
    </main>
  );
}
