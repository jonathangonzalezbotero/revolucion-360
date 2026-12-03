import Link from "next/link";
import { fill } from "@/i18n";
import { monthName, parts } from "@/lib/engine";
import { counts, fetchAll, loadAccounts, loadCategories, loadPlan, loadTx, monthRange, must } from "@/server/data";
import { inheritTags, watchTotals } from "@/lib/engine/registro";
import { choiceOfEntry } from "@/lib/engine/metas";
import type { Session } from "@/server/session";
import { MAX_WATCHED } from "../analisis/lib";
import { raw, syncGoalLinks } from "../metas/server";
import { Watches, type WatchItem } from "./Watches";
import { Detail, type Period } from "./Detail";
import { buildRows, canGoNext, goalTakesTxs, isFutureMonth, monthTitle, movHref, scheduledInMonth, shiftMonth, STATES, type Filter, type Query, type RecFrequency, type StateFilter } from "./lib";
import type { M } from "./messages";
import css from "./mov.module.css";
import { Recurring, type RecItem } from "./Recurring";
import { Rules, type RuleItem } from "./Rules";
import { generateDueRecurring, txAnyDate } from "./server";
import type { Ctx, LineOpt } from "./types";

type Messages = (typeof M)[keyof typeof M];
type SP = { [key: string]: string | string[] | undefined };

/**
 * Cuerpo de Control de gastos (la página pinta FlowTabs y este bloque llega en su `<Suspense>`).
 * Rondas: R1 (recurrentes vencidos ∥ lecturas independientes) → R2 (aportes a metas ∥ lecturas que dependen de los recurrentes) → R3 (aportes leídos ∥ planes de otros años).
 */
export async function MovimientosBody({ s, m, sp, year, kind, month, query, review, lineId }: {
  s: Session; m: Messages; sp: SP; year: number; kind: Period["kind"]; month: number | null; query: Query; review: boolean; lineId: string;
}) {
  const get = (k: string) => { const v = sp[k]; return typeof v === "string" ? v : ""; };
  const csv = s.config.flags.csv;
  const metasOn = s.config.menu.metas === "on";
  const linesOf = async (y: number): Promise<LineOpt[]> => (await loadPlan(s, y)).lines.map((l) => ({ id: l.id, name: l.name, categoryId: l.categoryId, kind: l.kind }));

  // R1. Recurrentes vencidos: se registran ANTES de leer los movimientos y los recurrentes (R2). Lo que no depende de ellos va en paralelo.
  const [generated, categories, accounts, goalsRes, ruleRows, watchRowsRaw, linesYear, linesNow] = await Promise.all([
    s.canEdit ? generateDueRecurring(s) : Promise.resolve(0),
    loadCategories(s),
    loadAccounts(s),
    // "¿Tiene que ver con una meta?": las metas para elegir.
    metasOn ? s.supabase.from("goals").select("id, name, completed_at, account_mode").is("archived_at", null).order("created_at").then(must) : Promise.resolve(null),
    s.supabase.from("category_rules").select("id, pattern, category_id, plan_line_id").order("created_at", { ascending: false }).then(must),
    // Vigilar un gasto. select("*"): `tag` es de la migración 20261125000042 (sin aplicar); si aún no existe, no llega.
    s.supabase.from("watched_merchants").select("*").order("created_at").then(must),
    linesOf(year),
    linesOf(s.year),
  ]);
  const watchRows = watchRowsRaw as { id: string; name: string; pattern: string; tag?: string | null }[];
  const ruleLineIds = [...new Set(ruleRows.map((r) => r.plan_line_id).filter((id): id is string => !!id))];

  // R2. Ya pasaron los recurrentes vencidos: movimientos, recurrentes y aportes a metas (los que nacen de un recurrente entran a la meta aquí).
  const [, txs, rec, first, yearTxAll, ruleLineRows, lineFallback] = await Promise.all([
    s.canEdit && metasOn ? syncGoalLinks(s) : Promise.resolve(),
    kind === "any"
      ? txAnyDate(s, review ? { review: true } : { lineId })
      : loadTx(s, ...(kind === "month" ? monthRange(year, month!) : ([`${year}-01-01`, `${year}-12-31`] as [string, string]))),
    // `select("*")`: `recurring.goal_id` es de la migración 20261125000040 (sin aplicar); si aún no existe, no viene y queda sin meta.
    s.supabase.from("recurring").select("*").order("active", { ascending: false }).order("next_date").then(must),
    s.supabase.from("transactions").select("date").is("deleted_at", null).order("date").limit(1).then(must),
    // "Este mes" y "en el año" son del mes y el año de hoy, sin importar el periodo que se mira abajo.
    watchRows.length ? loadTx(s, `${s.year}-01-01`, `${s.year}-12-31`) : Promise.resolve(null),
    ruleLineIds.length ? s.supabase.from("plan_lines").select("id, name").in("id", ruleLineIds).then(must) : Promise.resolve(null),
    lineId ? s.supabase.from("plan_lines").select("name").eq("id", lineId).limit(1).then(must) : Promise.resolve(null),
  ]);
  const rows = buildRows(txs);
  const txYears = [...new Set(rows.map((r) => parts(r.date).y))].sort((a, b) => b - a).slice(0, 4);
  const extraYears = txYears.filter((y) => y !== year && y !== s.year);

  // R3. Los aportes se leen después de sincronizarlos; los planes de los años de los movimientos no dependen de nada.
  const [linked, ...extraLines] = await Promise.all([
    metasOn
      ? fetchAll<{ transaction_id: string; goal_id: string; amount_cents: number }>((a, b) =>
        raw(s).from("goal_entries").select("transaction_id, goal_id, amount_cents").not("transaction_id", "is", null).order("id").range(a, b))
      : Promise.resolve([] as { transaction_id: string; goal_id: string; amount_cents: number }[]),
    ...extraYears.map((y) => linesOf(y)),
  ]);

  const ctx: Ctx = { t: m, c: s.t, fmt: s.fmt, locale: s.locale, today: s.today, canEdit: s.canEdit };
  const cats = categories.map((c) => ({ id: c.id, name: c.name, color: c.color, kind: c.kind }));
  const accs = accounts.map((a) => ({ id: a.id, name: a.name }));
  const eyebrow = accounts.length ? fill(m.eyebrow, { accounts: accounts.slice(0, 3).map((a) => a.name).join(", ") }) : m.eyebrowNone;

  const shown = kind === "month" ? { year, month: month! } : { year: year === s.year || kind === "any" ? s.year : year, month: year === s.year || kind === "any" ? s.month : 12 };
  const prev = shiftMonth(shown.year, shown.month, -1), next = shiftMonth(shown.year, shown.month, 1);
  const hrefOf = (t: { year: number; month: number }) => movHref({ ...query, anio: t.year === s.year ? "" : String(t.year), mes: String(t.month) });
  const hasNext = canGoNext(shown.year, shown.month, s.year);
  const months = (
    <div className="only-mobile">
      <div role="group" aria-label={m.months.label} className={css.monthNav}>
        <Link href={hrefOf(prev)} className={css.arrow} aria-label={m.months.prev}>‹</Link>
        <span className={css.monthTitle} aria-live="polite">{kind === "month" ? monthTitle(shown.year, shown.month, s.locale) : kind === "year" ? String(year) : m.months.any}</span>
        {hasNext ? <Link href={hrefOf(next)} className={css.arrow} aria-label={m.months.next}>›</Link> : <span className={css.arrow} aria-disabled="true" data-off="true">›</span>}
        <Link href={movHref({ ...query, mes: "all" })} className={css.allYear} aria-current={kind === "year" ? "true" : undefined}>{m.months.wholeYear}</Link>
      </div>
    </div>
  );
  const banners = (
    <>
      {!s.canEdit ? <div className="banner"><span>{m.readOnly}</span>{s.plan === "read_only" ? <Link href="/activar" className="link">{s.t.readOnly.cta}</Link> : null}</div> : null}
      {generated > 0 ? <p role="status" className="banner banner-info">{generated === 1 ? m.rec.generatedOne : fill(m.rec.generated, { n: generated })}</p> : null}
    </>
  );

  const goals = (goalsRes ?? []).filter(goalTakesTxs).map((g) => ({ id: g.id, name: g.name, active: !g.completed_at }));
  const goalChoice: Record<string, string> = Object.fromEntries(linked.map((e) => [e.transaction_id, choiceOfEntry({ goalId: e.goal_id, amountCents: e.amount_cents })]));

  const lineYears = [...new Set([year, s.year, ...txYears])];
  const linesMap = new Map<number, LineOpt[]>([[year, linesYear], [s.year, linesNow]]);
  extraYears.forEach((y, i) => linesMap.set(y, extraLines[i]));
  const linesByYear: Record<string, LineOpt[]> = Object.fromEntries(lineYears.map((y) => [String(y), linesMap.get(y)!] as const));
  const minYear = Math.min(first[0] ? parts(first[0].date).y : s.year, year, s.year);
  const years = Array.from({ length: Math.max(year, s.year) - minYear + 1 }, (_, i) => Math.max(year, s.year) - i);
  let lineName: string | null = null;
  if (lineId) lineName = Object.values(linesByYear).flat().find((l) => l.id === lineId)?.name ?? lineFallback?.[0]?.name ?? null;
  const state = (STATES as string[]).includes(get("estado")) ? (get("estado") as StateFilter) : review ? "revisar" : "";
  const initial: Filter = {
    cat: categories.some((c) => c.id === get("cat")) ? get("cat") : "", account: accounts.some((a) => a.id === get("cuenta")) ? get("cuenta") : "",
    state, q: get("q").slice(0, 80), line: lineName ? lineId : "",
  };
  const period: Period = {
    kind, year, month,
    label: kind === "month" ? `${monthName(month!, s.locale)} ${year}` : kind === "year" ? fill(m.months.allYear, { year }) : m.months.any,
  };

  // ───── "Más opciones": recurrentes y reglas ─────
  const items: RecItem[] = rec.map((r) => ({
    id: r.id, description: r.description, amountCents: r.amount_cents, frequency: r.frequency as RecFrequency, nextDate: r.next_date, anchorDay: r.anchor_day, active: r.active,
    accountId: r.account_id, categoryId: r.category_id, lineId: r.plan_line_id, goalId: (r as { goal_id?: string | null }).goal_id ?? null,
  }));
  const ruleLines = ruleLineRows ? new Map(ruleLineRows.map((l) => [l.id, l.name])) : new Map<string, string>();
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const rules: RuleItem[] = ruleRows.map((r) => ({
    id: r.id, pattern: r.pattern, category: (r.category_id && catName.get(r.category_id)) || null, line: (r.plan_line_id && ruleLines.get(r.plan_line_id)) || null,
  }));
  const recLines = linesByYear[String(s.year)] ?? linesNow;

  // ───── Vigilar un gasto ─────
  const yearTx = yearTxAll ? inheritTags(yearTxAll).filter(counts) : [];
  const watches: WatchItem[] = watchRows.map((w) => {
    const watch = { pattern: w.pattern, tag: w.tag ?? null };
    const st = watchTotals(yearTx, watch, s.year, s.month);
    return { id: w.id, name: w.name, pattern: w.pattern, tag: watch.tag, monthCents: st.monthCents, yearCents: st.yearCents, yearCount: st.yearCount };
  });

  const future = kind === "month" && isFutureMonth(year, month!, s.year, s.month)
    ? { month: monthName(month!, s.locale), items: scheduledInMonth(items, year, month!) } : null;

  return (
    <Detail future={future} header={{ title: m.title, eyebrow }} months={months} rows={rows} categories={cats} accounts={accs} linesByYear={linesByYear} period={period} years={years}
      initial={initial} lineName={lineName} query={query} flags={{ csv, recurring: true }} ctx={ctx} goals={goals} goalChoice={goalChoice}
      tools={{
        rules: <Rules items={rules} ctx={ctx} />, ruleCount: rules.length,
        recurring: <Recurring items={items} categories={cats} accounts={accs} linesByYear={{ ...linesByYear, [s.year]: recLines }} goals={goals} ctx={ctx} />, recCount: items.length,
        merchantsHref: s.config.menu.analisis === "on" ? "/analisis" : null,
      }}>
      {banners}
      <Watches items={watches} max={MAX_WATCHED} ctx={ctx} />
    </Detail>
  );
}
