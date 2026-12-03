import type { Metadata } from "next";
import Link from "next/link";
import { fill } from "@/i18n";
import { Empty, PageHeader } from "@/components/ui/basics";
import { goalPlan, monthName } from "@/lib/engine";
import {
  goalOutlook, milestonesReached, monthContributions, nextMilestone,
} from "@/lib/engine/metas";
import { fetchAll, must } from "@/server/data";
import { requireUser } from "@/server/session";
import { asContribFreq, entryEditable, customKind, goalStatus, kindLabel, objectiveSuggestions, planOutlook, savedFor, sortGoals, typeOf, type AccountMode, type Contribution } from "./lib";
import { M } from "./messages";
import { Metas, type GoalView } from "./Metas";
import { celebrateOwn, leftoverFor, raw, syncGoalLinks } from "./server";

export const metadata: Metadata = { title: "Metas" };
type Search = Promise<{ nueva?: string }>;

type GoalRow = {
  id: string; name: string; kind: string; why: string; target_cents: number; target_date: string | null; is_emergency_fund: boolean;
  completed_at: string | null; account_id: string | null; account_mode: AccountMode | null; account_linked_on: string | null;
};
type EntryRow = { id: string; goal_id: string; date: string; amount_cents: number; note: string; kind: string; transaction_id: string | null };

export default async function MetasPage({ searchParams }: { searchParams: Search }) {
  const s = await requireUser();
  const m = M[s.locale];
  const q = await searchParams;
  if (s.config.menu.metas !== "on") {
    return (
      <main className="page">
        <PageHeader title={m.title} eyebrow={m.eyebrow} />
        <Empty icon="target" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }

  // Transferencias a la cuenta de la meta (también las que llegaron por CSV, recurrentes o Cuentas) y lo elegido en Movimientos.
  // syncGoalLinks escribe goal_entries: solo la lectura de goal_entries espera a que termine; lo demás va en paralelo con ella.
  const db = raw(s);
  const synced = syncGoalLinks(s);
  const [crossed, goalsRes, entries, linesRes, accountsRes, closuresRes, decidedRes] = await Promise.all([
    synced,
    db.from("goals").select("id, name, kind, why, target_cents, target_date, is_emergency_fund, completed_at, account_id, account_mode, account_linked_on").is("archived_at", null).order("created_at"),
    synced.then(() => fetchAll<EntryRow>((a, b) =>
      db.from("goal_entries").select("id, goal_id, date, amount_cents, note, kind, transaction_id").order("date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b))),
    s.supabase.from("plan_lines").select("goal_id, amount_cents, frequency").eq("year", s.year).is("archived_at", null).not("goal_id", "is", null).order("created_at"),
    s.supabase.from("accounts").select("id, name, archived_at, balance_cents").order("sort").order("created_at"),
    s.supabase.from("month_closures").select("year, month, reopened_at, snapshot").is("reopened_at", null).order("year", { ascending: false }).order("month", { ascending: false }).limit(1),
    db.from("goal_leftovers").select("year, month"),
  ]);
  const accounts = must(accountsRes);
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const accountBalance = new Map(accounts.map((a) => [a.id, a.balance_cents]));
  const goals = must(goalsRes) as GoalRow[];
  const goalLines = must(linesRes);
  const inPlan = new Set(goalLines.map((l) => l.goal_id));
  // El aporte de cada meta: su línea del plan de este año (la primera, si hubiera más de una). De ahí sale el ritmo.
  const contributions = new Map<string, Contribution>();
  for (const l of goalLines) {
    const frequency = asContribFreq(l.frequency);
    if (l.goal_id && frequency && l.amount_cents > 0 && !contributions.has(l.goal_id)) contributions.set(l.goal_id, { amountCents: l.amount_cents, frequency });
  }
  const labels = [M.es.types, M.en.types];
  // Cómo guarda cada meta su plata. Una cuenta con meta y sin modo (dato viejo) cuenta como compartida; sin cuenta, ninguna.
  const modeOf = (g: GoalRow): "own" | "shared" | "none" => (!g.account_id ? "none" : g.account_mode === "own" ? "own" : "shared");
  const savedOfGoal = (g: GoalRow, amounts: number[]) => savedFor(modeOf(g) === "own" ? "own" : null, accountBalance.get(g.account_id ?? "") ?? 0, amounts);

  // Hitos que el saldo ya cruzó en metas con cuenta propia (activas): se otorgan al cargar, sin repetirse.
  const crossedOwn = await celebrateOwn(s, goals.filter((g) => modeOf(g) === "own" && !g.completed_at).map((g) => ({
    id: g.id, name: g.name, target_cents: g.target_cents, target_date: g.target_date, savedCents: savedOfGoal(g, []), isEmergencyFund: g.is_emergency_fund,
  })));

  /** Historial: de dónde vino cada aporte o uso. Un aporte que quedó en 0 no se muestra. */
  const label = (e: EntryRow): string => {
    switch (e.kind) {
      case "auto": return fill(m.hAuto, { desc: e.note || m.hTransfer });
      case "tx_in": return fill(m.hTxIn, { desc: e.note || m.entryIn });
      case "used": return fill(m.hUsed, { desc: e.note || m.entryOut });
      case "leftover": return fill(m.hLeftover, { month: monthName(Number(e.note.slice(5, 7)) || 1, s.locale).toLowerCase() });
      default: return e.note || (e.amount_cents >= 0 ? m.entryIn : m.entryOut);
    }
  };

  // Primero las que tienen algo ahorrado (de mayor a menor), después las de $0 (aprobado por Jonathan el 25 nov 2026).
  const views: GoalView[] = sortGoals(goals.map((g) => {
    const own = entries.filter((e) => e.goal_id === g.id);
    const amounts = own.map((e) => e.amount_cents);
    const plan = goalPlan(g.target_cents, modeOf(g) === "own" ? [savedOfGoal(g, amounts)] : amounts, g.target_date, s.today);
    const lite = own.map((e) => ({ date: e.date, amountCents: e.amount_cents }));
    return {
      id: g.id, name: g.name, kind: g.kind, kindLabel: kindLabel(g.kind, m.types, labels), custom: customKind(g.kind, labels), why: g.why ?? "", type: typeOf(g.kind, labels), targetCents: g.target_cents, targetDate: g.target_date, isEmergencyFund: g.is_emergency_fund,
      accountId: g.account_id, accountName: (g.account_id && accountName.get(g.account_id)) || "",
      accountMode: modeOf(g),
      completed: !!g.completed_at, inPlan: inPlan.has(g.id), plan, status: goalStatus(plan, g.target_cents, g.target_date, s.today),
      contribution: contributions.get(g.id) ?? null,
      outlook: planOutlook(
        goalOutlook({ targetCents: g.target_cents, savedCents: plan.savedCents, targetDate: g.target_date, entries: lite, today: s.today }),
        contributions.get(g.id) ?? null, plan.remainingCents, s.today,
      ),
      reached: milestonesReached(g.target_cents, plan.savedCents), next: nextMilestone(g.target_cents, plan.savedCents),
      entries: own.filter((e) => e.amount_cents !== 0).map((e) => ({ id: e.id, date: e.date, amountCents: e.amount_cents, label: label(e), editable: entryEditable({ kind: e.kind, transactionId: e.transaction_id }) })),
      savedCents: plan.savedCents,
    };
  }));
  const active = views.filter((g) => !g.completed);
  const activeIds = new Set(active.map((g) => g.id));
  const monthIn = monthContributions(entries.filter((e) => activeIds.has(e.goal_id)).map((e) => ({ date: e.date, amountCents: e.amount_cents })), s.today);

  // "Cerraste noviembre y te sobraron $X": el último mes cerrado, si es reciente, sobró plata y aún no decidiste qué hacer.
  const last = must(closuresRes)[0];
  const decided = new Set((must(decidedRes) as { year: number; month: number }[]).map((d) => `${d.year}-${d.month}`));
  const leftCents = last && s.canEdit && active.length > 0 && !decided.has(`${last.year}-${last.month}`) ? await leftoverFor(s, last, last.snapshot) : 0;
  const leftover = last && leftCents > 0
    ? { year: last.year, month: last.month, monthLabel: monthName(last.month, s.locale).toLowerCase(), cents: leftCents } : null;

  const pts = s.config.points;
  return (
    <Metas
      goals={views} accounts={accounts.filter((a) => !a.archived_at).map((a) => ({ id: a.id, name: a.name }))} fmt={s.fmt} locale={s.locale} today={s.today} canEdit={s.canEdit} m={m} openNew={q.nueva === "1"}
      points={s.config.gamification ? { contrib: pts.goal_contrib ?? 0, done: pts.goal_done ?? 0, milestone: pts.goal_milestone ?? 20 } : null}
      planHref={s.config.menu.plan === "on" ? "/plan" : null}
      wall={null}
      monthIn={monthIn} leftover={leftover}
      suggestions={s.canEdit ? objectiveSuggestions(s.profile.prefs) : []}
      crossed={[...crossed, ...crossedOwn].map((c) => ({ text: fill(m.tMilestone, { pct: c.pct, name: c.name }), points: c.points }))}
    />
  );
}
