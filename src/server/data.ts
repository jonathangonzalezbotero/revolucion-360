import "server-only";
import { cache } from "react";
import {
  cellMap, cellOf, daysInMonth, iso, lineMonthStatus, progressOf, splitMarks,
  type AccountKind, type AccountLite, type Cents, type Frequency, type ISODate, type LineMonth, type PlanCell, type PlanLine,
} from "@/lib/engine";
import { recomputeCells, parts, addDays, diffDays } from "@/lib/engine";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Session } from "./session";

/** Una consulta que falla NUNCA se pinta como "sin datos" o "$0": se lanza y la atrapa `run()` o la página de error. */
export function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(`db: ${r.error.message}`);
  return r.data as NonNullable<T>;
}
/** Supabase devuelve máximo 1,000 filas por consulta. Esto trae TODAS, de a 1,000, para que ningún total quede truncado. */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const SIZE = 1000, out: T[] = [];
  for (let from = 0; ; from += SIZE) {
    const rows = must(await page(from, from + SIZE - 1));
    out.push(...rows);
    if (rows.length < SIZE) return out;
  }
}

// Cargadores compartidos. Todas las pantallas leen el plan, las cuentas y los movimientos por aquí,
// para que un mismo número salga igual en Inicio, Plan, Detalle del mes, Cierre, Diagnóstico y Proyección.

export type CategoryKind = "income" | "expense" | "debt" | "saving" | "goal";
export type Category = { id: string; name: string; kind: CategoryKind; color: string; isBasic: boolean; sort: number };
/** `fixed` (Tipo de gasto elegido a mano) y `passive` (ingreso pasivo) llegan con la línea (`select("*")`): no hace falta otra consulta. */
export type Line = PlanLine & { sort: number; fixed?: boolean | null; passive?: boolean };
export type PlanData = {
  year: number; categories: Category[]; lines: Line[]; cells: PlanCell[];
  /** Marcas COMPLETAS ("lineId:mes"): el mes entero, o todos los pagos de un concepto semanal/quincenal. */
  marks: Set<string>;
  /** Pagos por fecha (migración 20261203000046): "lineId:mes" → cuántos pagos van marcados, solo si van a medias (1 de 3). */
  paidCounts: Map<string, number>;
  /** ¿Existe `plan_marks.paid_count`? Sin la migración todo se marca por mes entero, como antes. */
  perPayment: boolean;
  /** "Dar por cerrado con $X" (tabla `plan_closes`, migración 20261125000042), como "lineId:mes". Vacío si la migración aún no está aplicada. */
  closes?: Set<string>;
};

export const loadCategories = cache(async (s: Session): Promise<Category[]> => {
  const data = must(await s.supabase.from("categories").select("id, name, kind, color, is_basic, sort").order("sort").order("created_at"));
  return data.map((c) => ({ id: c.id, name: c.name, kind: c.kind as CategoryKind, color: c.color, isBasic: c.is_basic, sort: c.sort }));
});

type LineRow = { id: string; name: string; kind: string; category_id: string; year: number; frequency: string; amount_cents: number; first_pay_date: string | null; sort: number; debt_id: string | null; goal_id: string | null; investment_id: string | null; fixed?: boolean | null; passive?: boolean | null };
const toLine = (l: LineRow): Line => ({
  id: l.id, name: l.name, kind: l.kind as Line["kind"], categoryId: l.category_id, year: l.year, frequency: l.frequency as Frequency,
  amountCents: l.amount_cents, firstPayDate: l.first_pay_date, sort: l.sort, debtId: l.debt_id, goalId: l.goal_id, investmentId: l.investment_id,
  fixed: typeof l.fixed === "boolean" ? l.fixed : null, passive: l.passive === true,
});
const loadLines = async (s: Session, year: number) =>
  fetchAll<LineRow>((a, b) => s.supabase.from("plan_lines").select("*").eq("year", year).is("archived_at", null).order("sort").order("created_at").range(a, b));

/**
 * Cambio de año: si `year` no tiene plan y el año anterior sí, se copia UNA sola vez.
 * - semanal y quincenal: siguen su cadencia real (el primer pago del año nuevo respeta el ciclo de 7 o 14 días)
 * - mensual y anual: mismo día, año nuevo · pagos únicos ("once"): no se copian
 * - líneas editadas mes a mes ("custom"): se copian sus 12 montos como punto de partida
 * `plan_years` evita que dos pestañas lo copien dos veces.
 */
export async function ensurePlanYear(s: Session, year: number): Promise<boolean> {
  if (!s.canEdit) return false;
  const claim = await s.supabase.from("plan_years").insert({ user_id: s.userId, year, copied_from: year - 1 });
  if (claim.error) return false; // ya existe: otro proceso lo creó
  const [prevLines, debtsRes, goalsRes] = await Promise.all([
    loadLines(s, year - 1),
    s.supabase.from("debts").select("id, kind, closed_at, balance_cents"),
    s.supabase.from("goals").select("id, completed_at, archived_at, target_date"),
  ]);
  // "Tipo de gasto" (`plan_lines.fixed`, migración 20261125000035) viaja al año nuevo. loadLines usa select("*"): llega solo si la
  // columna existe; se copia solo cuando es true/false, así el insert no la nombra mientras la migración no esté aplicada.
  const fixedOf = new Map(prevLines.map((r) => [r.id, (r as { fixed?: boolean | null }).fixed]));
  // Ingresos pasivos (1 dic 2026): siguen marcados en el año nuevo (Libertad financiera los usa).
  const passiveOf = new Set(prevLines.filter((r) => (r as { passive?: boolean }).passive === true).map((r) => r.id));
  const debts = new Map(must(debtsRes).map((d) => [d.id, d]));
  const goals = new Map(must(goalsRes).map((g) => [g.id, g]));
  // No se copian: pagos únicos, cuotas de deudas saldadas o de compra-ahora-paga-después (son de 4 pagos),
  // ni aportes a metas cumplidas, archivadas o con fecha antes del año nuevo.
  const prev = prevLines.map(toLine).filter((l) => {
    if (l.frequency === "once") return false;
    const d = l.debtId ? debts.get(l.debtId) : null;
    if (d && (d.closed_at || d.kind === "bnpl")) return false;
    const g = l.goalId ? goals.get(l.goalId) : null;
    if (g && (g.completed_at || g.archived_at || (g.target_date && g.target_date < `${year}-01-01`))) return false;
    return true;
  });
  if (prev.length === 0) return false;
  const prevCells = await fetchAll<{ line_id: string; month: number; amount_cents: number }>((a, b) =>
    s.supabase.from("plan_cells").select("line_id, month, amount_cents").in("line_id", prev.map((l) => l.id)).range(a, b));
  const jan1 = `${year}-01-01`;
  for (const l of prev) {
    let first = l.firstPayDate;
    if (first && (l.frequency === "weekly" || l.frequency === "fortnightly")) {
      const step = l.frequency === "weekly" ? 7 : 14, gap = diffDays(jan1, first);
      first = gap <= 0 ? first : addDays(first, Math.ceil(gap / step) * step);
    } else if (first) {
      const p = parts(first);
      first = `${year}-${String(p.m).padStart(2, "0")}-${String(Math.min(p.d, 28)).padStart(2, "0")}`;
      if (l.frequency === "monthly") first = `${year}-01-${String(Math.min(p.d, 28)).padStart(2, "0")}`;
    }
    const row = must(await s.supabase.from("plan_lines").insert({
      user_id: s.userId, year, category_id: l.categoryId, name: l.name, kind: l.kind, frequency: l.frequency, amount_cents: l.amountCents,
      first_pay_date: first, sort: l.sort, debt_id: l.debtId ?? null, goal_id: l.goalId ?? null, investment_id: l.investmentId ?? null,
      // `as never` puntual hasta regenerar los tipos con la columna `fixed`.
      ...(typeof fixedOf.get(l.id) === "boolean" ? ({ fixed: fixedOf.get(l.id) } as never) : {}),
      ...(l.kind === "income" && passiveOf.has(l.id) ? { passive: true } : {}),
    }).select("id").single());
    const cells = l.frequency === "custom"
      ? prevCells.filter((c) => c.line_id === l.id).map((c) => ({ lineId: row.id, month: c.month, amountCents: c.amount_cents, manual: false }))
      : recomputeCells({ ...l, id: row.id, year, firstPayDate: first }, []);
    if (cells.length) must(await s.supabase.from("plan_cells").insert(cells.map((c) => ({ line_id: row.id, user_id: s.userId, month: c.month, amount_cents: c.amountCents, manual: false }))).select("month"));
  }
  return true;
}

/** Plan anual completo de un año: categorías, líneas, celdas y marcas de "Pagado · a mano". Crea el año nuevo si hace falta. */
export const loadPlan = cache(async (s: Session, year: number): Promise<PlanData> => {
  // Categorías y líneas a la vez: cada ronda a la base es un viaje de ida y vuelta.
  const [categories, firstLines] = await Promise.all([loadCategories(s), loadLines(s, year)]);
  let lines = firstLines;
  if (lines.length === 0 && (year === s.year || year === s.year + 1) && (await ensurePlanYear(s, year))) lines = await loadLines(s, year);
  const ids = lines.map((l) => l.id);
  const [cells, marks, closes] = ids.length
    ? await Promise.all([
        fetchAll<{ line_id: string; month: number; amount_cents: number; manual: boolean }>((a, b) => s.supabase.from("plan_cells").select("line_id, month, amount_cents, manual").in("line_id", ids).order("line_id").order("month").range(a, b)),
        loadMarks(s, ids),
        loadCloses(s, ids),
      ])
    : [[], { rows: [], perPayment: true }, new Set<string>()];
  const planLines = lines.map(toLine);
  const split = splitMarks(marks.rows, planLines);
  return {
    year, categories, lines: planLines,
    cells: cells.map((c) => ({ lineId: c.line_id, month: c.month, amountCents: c.amount_cents, manual: c.manual })),
    marks: split.complete, paidCounts: split.partial, perPayment: marks.perPayment,
    closes,
  };
});

/** Error de PostgREST/Postgres cuando una columna no existe (migración sin aplicar). */
export const missingColumn = (e: { code?: string } | null | undefined) => !!e && (e.code === "42703" || e.code === "PGRST204");

/**
 * Marcas del plan con `paid_count` (pagos por fecha, migración 20261203000046). Si la columna aún no existe, se leen como
 * antes (todas = mes entero) y `perPayment` queda en false: nada se rompe mientras la migración no esté aplicada.
 */
async function loadMarks(s: Session, ids: string[]): Promise<{ rows: { lineId: string; month: number; paidCount: number | null }[]; perPayment: boolean }> {
  const out: { lineId: string; month: number; paidCount: number | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const r = await s.supabase.from("plan_marks").select("line_id, month, paid_count").in("line_id", ids).order("line_id").order("month").range(from, from + 999);
    if (r.error) {
      if (!missingColumn(r.error)) throw new Error(`db: ${r.error.message}`);
      const old = await fetchAll<{ line_id: string; month: number }>((a, b) => s.supabase.from("plan_marks").select("line_id, month").in("line_id", ids).order("line_id").order("month").range(a, b));
      return { rows: old.map((m) => ({ lineId: m.line_id, month: m.month, paidCount: null })), perPayment: false };
    }
    for (const m of r.data ?? []) out.push({ lineId: m.line_id, month: m.month, paidCount: m.paid_count ?? null });
    if ((r.data ?? []).length < 1000) return { rows: out, perPayment: true };
  }
}

/**
 * Líneas y meses "dados por cerrados" (tabla `plan_closes`, migración 20261125000042, sin tipos generados todavía).
 * Si la tabla aún no existe, no hay ninguno: nunca rompe una pantalla por eso.
 */
async function loadCloses(s: Session, ids: string[]): Promise<Set<string>> {
  const db = s.supabase as unknown as SupabaseClient;
  const out = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const r = await db.from("plan_closes").select("line_id, month").in("line_id", ids).not("closed_at", "is", null).order("line_id").order("month").range(from, from + 999);
    if (r.error) {
      if (r.error.code === "PGRST205" || r.error.code === "42P01") return out;
      throw new Error(`db: ${r.error.message}`);
    }
    for (const c of (r.data ?? []) as { line_id: string; month: number }[]) out.add(`${c.line_id}:${c.month}`);
    if ((r.data ?? []).length < 1000) return out;
  }
}

export type Account = AccountLite & { name: string; institution: string; isEmergencyFund: boolean; sort: number };
export const loadAccounts = cache(async (s: Session): Promise<Account[]> => {
  const data = must(await s.supabase.from("accounts").select("*").is("archived_at", null).order("sort").order("created_at"));
  return data.map((a) => ({
    id: a.id, name: a.name, kind: a.kind as AccountKind, institution: a.institution, balanceCents: a.balance_cents, balanceDate: a.balance_date,
    inNetworth: a.in_networth, inForecast: a.in_forecast, isEmergencyFund: a.is_emergency_fund, sort: a.sort,
  }));
});

export type Tx = {
  id: string; accountId: string | null; date: ISODate; amountCents: Cents; description: string; rawDescription: string;
  categoryId: string | null; planLineId: string | null; kind: "normal" | "transfer"; status: "ok" | "review";
  source: "manual" | "csv" | "recurring"; parentId: string | null; isSplit: boolean; note: string; edited: boolean; recurringId: string | null; createdAt: string;
  /** Etiquetas a mano (#café). `transactions.tags`, migración 20261125000042: antes de aplicarla no llega y queda []. */
  tags: string[];
};
type TxRow = { id: string; account_id: string | null; date: string; amount_cents: number; description: string; raw_description: string; category_id: string | null; plan_line_id: string | null; kind: "normal" | "transfer"; status: "ok" | "review"; source: "manual" | "csv" | "recurring"; parent_id: string | null; is_split: boolean; note: string; edited_at: string | null; recurring_id: string | null; created_at: string; tags?: string[] | null };
export const toTx = (r: TxRow): Tx => ({
  id: r.id, accountId: r.account_id, date: r.date, amountCents: r.amount_cents, description: r.description, rawDescription: r.raw_description,
  categoryId: r.category_id, planLineId: r.plan_line_id, kind: r.kind, status: r.status, source: r.source, parentId: r.parent_id, isSplit: r.is_split, note: r.note, edited: !!r.edited_at, recurringId: r.recurring_id, createdAt: r.created_at,
  tags: Array.isArray(r.tags) ? r.tags : [],
});

/** Movimientos vivos entre dos fechas (sin eliminados). Los padres divididos vienen con isSplit = true y NO cuentan en sumas. */
export const loadTx = cache(async (s: Session, from: ISODate, to: ISODate): Promise<Tx[]> => {
  const rows = await fetchAll<TxRow>((a, b) => s.supabase.from("transactions").select("*").is("deleted_at", null).gte("date", from).lte("date", to)
    .order("date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b) as unknown as PromiseLike<{ data: TxRow[] | null; error: { message: string } | null }>);
  return rows.map(toTx);
});
/**
 * Movimientos del año unidos a una línea del plan (sin eliminados). Una sola consulta por petición, compartida por la
 * regla de fijos (`loadFixedInput`) y los abonos de la rejilla del Plan.
 */
export type LinkedTxRow = { id: string; plan_line_id: string | null; date: string; amount_cents: number; description: string; parent_id: string | null; kind: string; is_split: boolean };
export const loadLinkedTx = cache(async (s: Session, year: number): Promise<LinkedTxRow[]> =>
  fetchAll<LinkedTxRow>((a, b) => s.supabase.from("transactions").select("id, plan_line_id, date, amount_cents, description, parent_id, kind, is_split")
    .is("deleted_at", null).not("plan_line_id", "is", null).gte("date", `${year}-01-01`).lte("date", `${year}-12-31`).order("date").order("id").range(a, b)));
export const monthRange = (year: number, month: number): [ISODate, ISODate] => [iso(year, month, 1), iso(year, month, daysInMonth(year, month))];
/** Movimientos que cuentan como ingreso o gasto: ni transferencias ni padres divididos. */
export const counts = (t: Tx) => t.kind === "normal" && !t.isSplit;

// ───────── Vista de un mes: plan frente a lo real, línea por línea ─────────
export type MonthLine = LineMonth & { line: Line; txIds: string[] };
export type MonthGroup = { category: Category; lines: MonthLine[]; plannedCents: Cents; realCents: Cents };
export type MonthView = {
  year: number; month: number; groups: MonthGroup[];
  plan: { income: Cents; expense: Cents; net: Cents };
  real: { income: Cents; expense: Cents; net: Cents };   // lo pagado o recibido (movimientos unidos + marcado a mano)
  paidCents: Cents;       // gastos del plan ya pagados
  missingCents: Cents;    // gastos del plan que faltan por pagar
  pending: MonthLine[];   // líneas de gasto pendientes o parciales, de mayor a menor
  unplanned: Tx[];        // movimientos del mes sin línea del plan
};

export const loadMonthView = cache(async (s: Session, year: number, month: number): Promise<MonthView> => {
  const [plan, txs] = await Promise.all([loadPlan(s, year), loadTx(s, ...monthRange(year, month))]);
  const map = cellMap(plan.cells);
  const live = txs.filter(counts);
  const byLine = new Map<string, Tx[]>();
  for (const t of live) if (t.planLineId) byLine.set(t.planLineId, [...(byLine.get(t.planLineId) ?? []), t]);

  const groups: MonthGroup[] = plan.categories.map((category) => {
    const lines = plan.lines.filter((l) => l.categoryId === category.id).map((line): MonthLine => {
      const linked = byLine.get(line.id) ?? [];
      const st = lineMonthStatus(cellOf(map, line.id, month), linked.map((t) => t.amountCents), plan.marks.has(`${line.id}:${month}`), !!plan.closes?.has(`${line.id}:${month}`),
        progressOf(line, month, plan.marks, plan.paidCounts, plan.perPayment));
      return { ...st, line, txIds: linked.map((t) => t.id) };
    });
    return { category, lines, plannedCents: lines.reduce((a, l) => a + l.plannedCents, 0), realCents: lines.reduce((a, l) => a + l.realCents, 0) };
  }).filter((g) => g.lines.length > 0);

  const all = groups.flatMap((g) => g.lines);
  const inc = all.filter((l) => l.line.kind === "income"), exp = all.filter((l) => l.line.kind === "expense");
  const sumBy = (xs: MonthLine[], k: "plannedCents" | "realCents" | "missingCents") => xs.reduce((a, l) => a + l[k], 0);
  const planT = { income: sumBy(inc, "plannedCents"), expense: sumBy(exp, "plannedCents"), net: 0 };
  planT.net = planT.income - planT.expense;
  const realT = { income: sumBy(inc, "realCents"), expense: sumBy(exp, "realCents"), net: 0 };
  realT.net = realT.income - realT.expense;
  return {
    year, month, groups, plan: planT, real: realT,
    paidCents: exp.reduce((a, l) => a + Math.min(l.realCents, l.plannedCents), 0),
    missingCents: sumBy(exp, "missingCents"),
    pending: exp.filter((l) => l.missingCents > 0).sort((a, b) => b.missingCents - a.missingCents),
    unplanned: live.filter((t) => !t.planLineId),
  };
});

/** Datos para el diagnóstico de un mes, tomados del plan y de las cuentas y metas. */
export async function loadDiagnosticInput(s: Session, year: number, month: number) {
  const [plan, accounts, goalsRes] = await Promise.all([
    loadPlan(s, year), loadAccounts(s),
    s.supabase.from("goals").select("id, is_emergency_fund, account_id, account_mode, goal_entries(amount_cents)").eq("is_emergency_fund", true).is("archived_at", null),
  ]);
  const goals = must(goalsRes);
  const map = cellMap(plan.cells);
  const cat = new Map(plan.categories.map((c) => [c.id, c]));
  let income = 0, expense = 0, saving = 0, debt = 0, basic = 0, largest = 0;
  for (const l of plan.lines) {
    const v = cellOf(map, l.id, month), c = cat.get(l.categoryId);
    if (l.kind === "income") { income += v; largest = Math.max(largest, v); continue; }
    expense += v;
    if (c?.kind === "saving" || c?.kind === "goal") saving += v;
    if (c?.kind === "debt") debt += v;
    if (c?.isBasic) basic += v;
  }
  // El fondo de emergencia es una meta (1 dic 2026): con cuenta propia, lo ahorrado es el saldo de la cuenta; si no, sus aportes.
  const balanceOf = new Map(accounts.map((a) => [a.id, a.balanceCents]));
  const fundFromGoals = (goals ?? []).reduce((a, g) => a + (g.account_mode === "own" && g.account_id && balanceOf.has(g.account_id)
    ? Math.max(0, balanceOf.get(g.account_id) as number)
    : ((g.goal_entries as { amount_cents: number }[]) ?? []).reduce((x, e) => x + e.amount_cents, 0)), 0);
  const fundFromAccounts = accounts.filter((a) => a.isEmergencyFund).reduce((a, x) => a + x.balanceCents, 0);
  const hasEmergencyFund = goals.length > 0 || accounts.some((a) => a.isEmergencyFund);
  return { incomeCents: income, expenseCents: expense, savingCents: saving, debtPaymentsCents: debt, basicExpensesCents: basic, emergencyFundCents: Math.max(fundFromGoals, fundFromAccounts), largestIncomeCents: largest, hasEmergencyFund };
}
