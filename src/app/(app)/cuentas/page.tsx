import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/ui/basics";
import { cardDebt, cashToday, expectedBalance, netWorth } from "@/lib/engine";
import { loadAccounts, loadCategories, loadTx, must } from "@/server/data";
import { requireUser } from "@/server/session";
import { term } from "@/server/terms";
import { Cuentas, type AccountView } from "./Cuentas";
import { accountLine, type AccountGoal } from "./lib";
import { M } from "./messages";
import { movMode } from "@/lib/engine/registro";

export const metadata: Metadata = { title: "Cuentas" };

export default async function CuentasPage() {
  const s = await requireUser();
  const m = M[s.locale];
  if (s.config.menu.cuentas !== "on") {
    return (
      <main className="page">
        <PageHeader title={m.title} eyebrow={m.eyebrow} />
        <Empty icon="wallet" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }

  const [accounts, categories, goalRows] = await Promise.all([
    loadAccounts(s), loadCategories(s),
    // Una sola consulta: metas activas con cuenta y sus aportes.
    s.supabase.from("goals").select("id, name, target_cents, account_id, account_mode, goal_entries(amount_cents)")
      .is("completed_at", null).is("archived_at", null).order("created_at").then((r) => must(r)),
  ]);
  const byAccount = new Map<string, AccountGoal[]>();
  const entries: Record<string, number> = {};
  const activeGoals = goalRows.map((g) => ({ id: g.id, name: g.name, accountId: g.account_id, mode: g.account_id ? (g.account_mode === "own" ? "own" as const : "shared" as const) : null }));
  for (const g of goalRows) {
    if (!g.account_id) continue;
    entries[g.id] = (g.goal_entries ?? []).reduce((n, e) => n + e.amount_cents, 0);
    byAccount.set(g.account_id, [...(byAccount.get(g.account_id) ?? []), { id: g.id, name: g.name, targetCents: g.target_cents, mode: g.account_mode === "own" ? "own" : "shared" }]);
  }
  const since = accounts.reduce((min, a) => (a.balanceDate < min ? a.balanceDate : min), s.today);
  const [txs, lasts] = await Promise.all([
    accounts.length ? loadTx(s, since, s.today) : Promise.resolve([]),
    Promise.all(accounts.map(async (a) => must(await s.supabase.from("transactions").select("id, description, amount_cents, kind, category_id")
      .eq("account_id", a.id).is("deleted_at", null).eq("is_split", false).order("date", { ascending: false }).order("created_at", { ascending: false }).limit(4)))),
  ]);
  // Saldo esperado: las transferencias SÍ mueven la cuenta; solo se excluye el padre de un movimiento dividido (cuentan sus partes).
  const moving = txs.filter((t) => !t.isSplit);
  const cat = new Map(categories.map((c) => [c.id, c.name]));

  const views: AccountView[] = accounts.map((a, i) => ({
    id: a.id, name: a.name, institution: a.institution, kind: a.kind, balanceCents: a.balanceCents, balanceDate: a.balanceDate,
    inNetworth: a.inNetworth, inForecast: a.inForecast, line: accountLine(a.balanceCents, byAccount.get(a.id) ?? [], entries),
    expectedCents: expectedBalance(a, moving),
    // Sin movimientos por cuenta no hay con qué comparar: el aviso solo sale si el usuario los registra.
    reconcile: movMode(s.profile.movLevel) === "diario" || lasts[i].length > 0,
    last: lasts[i].map((t) => ({ id: t.id, title: t.description || m.noCategory, sub: t.kind === "transfer" ? m.between : (t.category_id && cat.get(t.category_id)) || m.noCategory, amountCents: t.amount_cents })),
  }));

  return (
    <Cuentas
      accounts={views} goals={activeGoals} fmt={s.fmt} locale={s.locale} canEdit={s.canEdit} m={m} t={s.t.actions}
      totals={{ net: netWorth(accounts), avail: cashToday(accounts), cards: cardDebt(accounts), businessOut: accounts.some((a) => a.kind === "business" && !a.inNetworth) }}
      company={term(s, "company")} auRule={s.profile.country === "AU"} companyHref={s.config.menu.deudas === "on" ? "/impuestos#empresa" : null}
      movHref={s.config.menu.movimientos === "on" ? "/movimientos" : null}
    />
  );
}
