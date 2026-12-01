import "server-only";
import { cache } from "react";
import { patrimonio, withoutDuplicateCards, type Cents, type Patrimonio } from "@/lib/engine";
import { computeHolding } from "@/lib/engine/inversiones";
import { ASSET_COLS, OP_COLS, toState, untyped, type AssetRow, type OpRow } from "@/app/(app)/inversiones/lib";
import { fetchAll, loadAccounts, must, type Account } from "./data";
import type { Session } from "./session";

/** Un activo de Inversiones con su valor de hoy. `belonging` = bien (casa, carro): suma al patrimonio, no a lo invertido. */
export type AssetValue = { id: string; name: string; kind: string; valueCents: Cents; retirement: boolean; belonging: boolean };
export type DebtValue = { id: string; name: string; balanceCents: Cents };
export type NetworthMonth = { year: number; month: number; totalCents: Cents };

export type PatrimonioData = Patrimonio & {
  accounts: Account[];
  assets: AssetValue[];
  debts: DebtValue[];
  /** Invertido sin bienes ni super/jubilación: lo que usa la libertad financiera. */
  investedCents: Cents;
  /** Deudas de tipo tarjeta que no se restaron porque ya hay tarjetas en Cuentas. */
  cardDebtsSkipped: number;
  belongingsCents: Cents;
  /** Patrimonio de los meses anteriores (de `networth_months`), del más viejo al más nuevo, sin el mes actual. */
  history: NetworthMonth[];
  /** Cambio frente al último mes guardado; null si no hay meses anteriores. */
  changeCents: Cents | null;
  changeFrom: { year: number; month: number } | null;
};

/**
 * Patrimonio de hoy = cuentas + inversiones + bienes − tarjetas − deudas (decidido 1 dic 2026). Se resuelve una vez por
 * petición. Guarda el mes actual en `networth_months` (si la persona puede escribir) para el gráfico y el "subió desde…";
 * si eso falla, la pantalla se muestra igual.
 */
export const loadPatrimonio = cache(async (s: Session): Promise<PatrimonioData> => {
  const db = untyped(s.supabase);
  // La migración 043 (assets.belonging, networth_months) se aplica ANTES del deploy. Si aun así falta, Inicio no se cae:
  // se lee sin bienes y sin historial, y no se guarda el mes (42703 = columna no existe, 42P01 = tabla no existe).
  const missing = (e: { code?: string } | null) => !!e && (e.code === "42703" || e.code === "42P01" || e.code === "PGRST204" || e.code === "PGRST205");
  const [accounts, assetRes0, opRows, debtRes, histRes] = await Promise.all([
    loadAccounts(s),
    db.from("assets").select(`${ASSET_COLS}, belonging`).is("archived_at", null),
    fetchAll<OpRow>((a, b) => db.from("asset_operations").select(OP_COLS).is("deleted_at", null).order("date").order("created_at").order("id").range(a, b)),
    s.supabase.from("debts").select("id, name, kind, balance_cents").is("closed_at", null),
    s.supabase.from("networth_months").select("year, month, total_cents, have_cents, owe_cents").order("year").order("month"),
  ]);
  const ready = !missing(assetRes0.error) && !missing(histRes.error);
  const assetRes = missing(assetRes0.error) ? await db.from("assets").select(ASSET_COLS).is("archived_at", null) : assetRes0;
  const rows = must(assetRes) as (AssetRow & { belonging?: boolean })[];
  const assets: AssetValue[] = rows.map((a) => ({
    id: a.id, name: a.name, kind: a.kind, retirement: a.kind === "retirement", belonging: !!a.belonging,
    valueCents: computeHolding(toState(a, opRows.filter((o) => o.asset_id === a.id))).valueCents,
  }));
  const hasCardAccount = accounts.some((a) => a.kind === "card");
  const allDebts = must(debtRes);
  const debts: DebtValue[] = withoutDuplicateCards(allDebts, hasCardAccount).map((d) => ({ id: d.id, name: d.name, balanceCents: d.balance_cents }));
  const cardDebtsSkipped = allDebts.length - debts.length;

  const p = patrimonio({
    accounts,
    investments: assets.filter((a) => !a.belonging).map((a) => ({ valueCents: a.valueCents, retirement: a.retirement })),
    assets: assets.filter((a) => a.belonging).map((a) => ({ valueCents: a.valueCents })),
    debts,
  });
  const belongingsCents = p.assetsCents;
  const investedCents = p.investmentsCents - p.retirementCents;

  // El historial es un extra: si su lectura falla, Inicio y Patrimonio se muestran sin él (nunca se caen por esto).
  if (histRes.error && ready) console.error("[patrimonio] historial", histRes.error.code ?? "error");
  const histRows = ready && !histRes.error ? histRes.data ?? [] : [];
  const history = histRows
    .map((r) => ({ year: r.year, month: r.month, totalCents: r.total_cents }))
    .filter((r) => r.year < s.year || (r.year === s.year && r.month < s.month));
  const last = history.at(-1) ?? null;

  // Guarda el mes actual solo si cambió (no en cada visita).
  const now = histRows.find((r) => r.year === s.year && r.month === s.month);
  const changed = !now || now.total_cents !== p.totalCents || now.have_cents !== p.haveCents || now.owe_cents !== p.oweCents;
  if (s.canEdit && ready && !histRes.error && changed) {
    const up = await s.supabase.from("networth_months").upsert(
      { user_id: s.userId, year: s.year, month: s.month, total_cents: p.totalCents, have_cents: p.haveCents, owe_cents: p.oweCents, updated_at: new Date().toISOString() },
      { onConflict: "user_id,year,month" },
    );
    if (up.error) console.error("[patrimonio] guardar el mes", up.error.code ?? "error"); // sin montos
  }

  return {
    ...p, accounts, assets, debts, investedCents, belongingsCents, history, cardDebtsSkipped,
    changeCents: last ? p.totalCents - last.totalCents : null,
    changeFrom: last ? { year: last.year, month: last.month } : null,
  };
});
