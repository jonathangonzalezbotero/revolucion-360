import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { fill } from "@/i18n";
import { Empty, PageHeader, Skeleton } from "@/components/ui/basics";
import { fixedReasons, type FixedReason } from "@/lib/engine/habito";
import { loadAccounts, loadLinkedTx, loadMonthView, loadPlan, must } from "@/server/data";
import { requireUser, type Session } from "@/server/session";
import { FlowTabs } from "@/components/shell/FlowTabs";
import { abonosByLine, clampMonth, clampYear, linkedByMonth, marksByLine, paidByLine, monthState, toCellState, type LineLite, type LinkOptions } from "./lib";
import { M } from "./messages";
import { loadFixedInput } from "../repaso/data";
import { MonthSummary } from "./MonthSummary";
import { PlanGrid } from "./PlanGrid";
import { loadPlanStartMonth } from "./start";

type PlanMessages = (typeof M)[keyof typeof M];
import { Soon } from "./Soon";

export const metadata: Metadata = { title: "Plan anual" };

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ anio?: string | string[]; mes?: string | string[] }> }) {
  const s = await requireUser();
  const m = M[s.locale];
  if (s.config.menu.plan !== "on") return <Soon title={s.t.nav.plan} t={m.soon} />;
  const sp = await searchParams;
  const year = clampYear(sp.anio, s.year);
  // `?mes=`: el mes que abre en el celular (vienen del Cierre y de los enlaces viejos de "Plan vs. real").
  const month = clampMonth(sp.mes) ?? (year === s.year ? s.month : 1);
  // Pantalla por partes (Jonathan, 3 dic 2026): las pestañas salen enseguida y la rejilla llega en su propio bloque.
  // FlowTabs pide `closureTarget` (en caché por petición) en paralelo con los datos de la rejilla.
  return (
    <main className="page" style={{ maxWidth: 1280 }}>
      <FlowTabs s={s} active="plan" />
      <Suspense fallback={<Skeleton blocks={[44, 52, 420]} label={s.t.actions.loading} />}>
        <PlanBody s={s} m={m} year={year} month={month} />
      </Suspense>
    </main>
  );
}

/** Rejilla del plan. Todo lo que necesita se pide en UNA ronda a la base (`Promise.all`); nada espera a otra consulta. */
async function PlanBody({ s, m, year, month }: { s: Session; m: PlanMessages; year: number; month: number }) {
  const [plan, startMonth, next, fixedInput, goals, debts, assets, linkedRows, accounts, view] = await Promise.all([
    loadPlan(s, year),
    loadPlanStartMonth(s, year),
    // "Duplicar como plan N+1" solo se ofrece si el año siguiente aún no existe (abrirlo lo copia: `loadPlan`).
    year === s.year ? s.supabase.from("plan_lines").select("id", { count: "exact", head: true }).eq("year", year + 1).is("archived_at", null) : Promise.resolve(null),
    // "Tipo de gasto": lo que eligió el usuario y cómo la clasifica hoy la regla automática (sin su elección), para explicarlo en pantalla.
    loadFixedInput(s, year),
    // "Unir a": metas, deudas y activos del usuario. Los cumplidos, saldados o de jubilación solo se muestran si la línea ya está unida a ellos.
    s.supabase.from("goals").select("id, name, completed_at").is("archived_at", null).order("created_at").then(must),
    s.supabase.from("debts").select("id, name, closed_at").order("created_at").then(must),
    s.supabase.from("assets").select("id, name, kind, plan_line_id").is("archived_at", null).order("created_at").then(must),
    // Abonos: los movimientos unidos a cada línea este año (misma consulta que usa la regla de fijos: se pide una vez).
    loadLinkedTx(s, year),
    loadAccounts(s),
    // "Cómo va {mes}": solo el mes en curso (lo que quedó de "Plan vs. real").
    year === s.year ? loadMonthView(s, s.year, s.month) : Promise.resolve(null),
  ]);

  if (plan.lines.length === 0) {
    // Mismo ancho que antes (`.page` = 1220 px − 96 de márgenes): el contenedor de 1280 es solo para la rejilla.
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 1124 }}>
        <PageHeader title={fill(m.title, { year })} />
        <Empty icon="plan" title={fill(m.empty.title, { year })} text={year === s.year ? m.empty.text : m.empty.other}>
          <div className="row wrap">
            {year !== s.year ? <Link href="/plan" className="btn btn-secondary btn-sm">{fill(m.empty.back, { year: s.year })}</Link> : null}
            {s.canEdit && year >= s.year ? <Link href="/asistente" className="btn btn-sm">{m.empty.cta}</Link> : null}
          </div>
        </Empty>
      </div>
    );
  }
  if (next?.error) throw new Error(`db: ${next.error.message}`);

  const { overrides, ...rule } = fixedInput;
  const reasons = fixedReasons(rule);
  const auto: Record<string, FixedReason | null> = Object.fromEntries(plan.lines.filter((l) => l.kind === "expense").map((l) => [l.id, reasons.get(l.id) ?? null]));
  const lines: LineLite[] = plan.lines.map((l) => ({
    id: l.id, name: l.name, kind: l.kind, categoryId: l.categoryId, year: l.year, frequency: l.frequency, amountCents: l.amountCents, firstPayDate: l.firstPayDate,
    debtId: l.debtId ?? null, goalId: l.goalId ?? null, fixed: overrides?.get(l.id) ?? null, passive: l.kind === "income" && l.passive === true,
  }));
  // "Pagado" en la rejilla: movimientos unidos del año (ya los trae la regla de fijos) y marcas a mano.
  const linked = linkedByMonth(rule.linked, year);
  const linkedCount: Record<string, number> = {};
  for (const t of rule.linked) linkedCount[t.lineId] = (linkedCount[t.lineId] ?? 0) + 1;
  const abonos = abonosByLine(linkedRows.filter((t) => t.plan_line_id && t.kind === "normal" && !t.is_split)
    .map((t) => ({ id: t.id, lineId: t.plan_line_id!, date: t.date, amountCents: t.amount_cents, description: t.description, parentId: t.parent_id })), year);
  const links: LinkOptions = {
    goals: goals.map((g) => ({ id: g.id, name: g.name, off: !!g.completed_at })),
    debts: debts.map((d) => ({ id: d.id, name: d.name, off: !!d.closed_at })),
    assets: assets.map((a) => ({ id: a.id, name: a.name, off: a.kind === "retirement", lineId: a.plan_line_id })),
  };

  return (
    <PlanGrid key={`${year}-${month}`} year={year} curYear={s.year} defaultMonth={year === s.year ? s.month : 1} openMonth={month}
      summary={view && s.month >= startMonth && (view.plan.expense > 0 || view.plan.income > 0) ? <MonthSummary view={view} fmt={s.fmt} locale={s.locale} m={m} /> : null} canEdit={s.canEdit} startMonth={startMonth} nextExists={(next?.count ?? 0) > 0}
      states={Array.from({ length: 12 }, (_, i) => monthState(year, i + 1, s.year, s.month))}
      categories={plan.categories} lines={lines} auto={auto} cells={toCellState(lines, plan.cells)} fmt={s.fmt} locale={s.locale} m={m}
      linked={linked} marks={marksByLine(lines.map((l) => l.id), plan.marks)} paid={paidByLine(lines.map((l) => l.id), plan.paidCounts)} perPayment={plan.perPayment} linkedCount={linkedCount} links={links}
      closes={marksByLine(lines.map((l) => l.id), plan.closes ?? [])} abonos={abonos} today={s.today} accounts={accounts.map((a) => ({ id: a.id, name: a.name }))}
      t={{ cancel: s.t.actions.cancel, saving: s.t.actions.saving, close: s.t.actions.close, errName: s.t.errors.name, errAmount: s.t.errors.amount, errDate: s.t.errors.date }} />
  );
}
