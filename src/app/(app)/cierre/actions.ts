"use server";
import { z } from "zod";
import { fill } from "@/i18n";
import { cellMap, cellOf, parseMoney } from "@/lib/engine";
import { fail, ok, run, type Result } from "@/server/action";
import { loadMonthView, loadPlan, must } from "@/server/data";
import { changePaidCount, setCell, setMark } from "@/server/plan-write";
import { award, touchWeek, track, tryBadge } from "@/server/rewards";
import { crmEvent } from "@/server/crm";
import { isMonthClosed } from "@/server/closure";
import type { Session } from "@/server/session";
import type { Json } from "@/lib/supabase/database.types";
import { buildSnapshot, cardSigned, closureStreak, livePatrimonio, networthRow, nextPeriod, parsePeriod, pendingWrites, periodOfDate, reminderDate, ymRef, type Period } from "./lib";
import { assetName, assetValue, closeAssets, closeData, closeDebts } from "./server";
import { untyped } from "../inversiones/lib";
import { pricePatch, type AssetRow } from "../inversiones/lib";
import { leftoverFor } from "../metas/server";
import { countChallenge } from "../retos/server";
import { M } from "./messages";

const PATHS = ["/cierre", "/inicio", "/plan", "/movimientos", "/diagnostico", "/patrimonio", "/libertad"];
const Id = z.string().uuid();
const Year = z.number().int().min(2000).max(2100);
const Month = z.number().int().min(1).max(12);

/** El mes pedido debe existir y no estar en el futuro. */
const periodOf = (s: Session, year: number, month: number): Period | null => parsePeriod(year, month, { year: s.year, month: s.month }, periodOfDate(s.profile.createdAt));

/** La línea del mes siguiente: la misma si sigue en el año; en enero, la del año nuevo con el mismo nombre y categoría. */
async function nextLineOf(s: Session, p: Period, line: { id: string; name: string; categoryId: string }): Promise<{ id: string; cents: number; month: number; year: number } | null> {
  const n = nextPeriod(p);
  const plan = await loadPlan(s, n.year);
  const target = n.year === p.year ? plan.lines.find((l) => l.id === line.id) : plan.lines.find((l) => l.name === line.name && l.categoryId === line.categoryId);
  if (!target) return null;
  return { id: target.id, cents: cellOf(cellMap(plan.cells), target.id, n.month), month: n.month, year: n.year };
}

/** Celda tal como estaba antes de tocarla (para poder deshacer): monto y si estaba editada a mano. */
export type CellBefore = { lineId: string; month: number; cents: number; manual: boolean; existed: boolean };
async function cellBefore(s: Session, lineId: string, month: number): Promise<CellBefore> {
  const row = must(await s.supabase.from("plan_cells").select("amount_cents, manual").eq("line_id", lineId).eq("month", month).maybeSingle());
  return { lineId, month, cents: row?.amount_cents ?? 0, manual: row?.manual ?? false, existed: !!row };
}
/** `paid`: pagos por fecha que iban marcados a medias (1 de 3) antes de "Pasar" o "No aplica"; deshacer los deja igual. */
export type Undo = { kind: "mark"; lineId: string; month: number; paid?: number } | { kind: "cells"; cells: CellBefore[]; paid?: number };

/** Paso 1: "Ya la pagué" · "Pasar al mes siguiente" · "No aplica". Devuelve cómo deshacerlo. */
export async function resolvePending(input: unknown): Promise<Result<Undo>> {
  return run<Undo>({ feature: "cierre", revalidate: PATHS }, async (s) => {
    const p = z.object({ year: Year, month: Month, lineId: Id, opt: z.enum(["paid", "move", "skip"]) }).safeParse(input);
    if (!p.success) return fail(s.t.errors.generic);
    const period = periodOf(s, p.data.year, p.data.month);
    if (!period || (await isMonthClosed(s, period.year, period.month))) return fail(s.t.errors.generic);
    const view = await loadMonthView(s, period.year, period.month);
    const ml = view.groups.flatMap((g) => g.lines).find((l) => l.line.id === p.data.lineId);
    if (!ml) return fail(s.t.errors.notFound);
    if (p.data.opt === "paid") {
      if (ml.txIds.length > 0) return fail(s.t.errors.generic); // con movimientos unidos la marca a mano no cuenta
      await setMark(s, ml.line.id, period.month, true);
      await touchWeek(s); // como en el Detalle del mes: marcar un pago cuenta para la semana
      // `paid`: pagos por fecha que iban marcados a medias; deshacer los restaura en vez de borrar todo.
      return ok({ kind: "mark", lineId: ml.line.id, month: period.month, paid: ml.progress?.done || undefined });
    }
    const next = p.data.opt === "move" ? await nextLineOf(s, period, { id: ml.line.id, name: ml.line.name, categoryId: ml.line.categoryId }) : null;
    if (p.data.opt === "move" && !next) return fail(s.t.errors.notFound);
    const before = [await cellBefore(s, ml.line.id, period.month), ...(next ? [await cellBefore(s, next.id, next.month)] : [])];
    const w = pendingWrites(p.data.opt, ml.realCents, ml.missingCents, next?.cents ?? 0);
    await setCell(s, ml.line.id, period.month, w.thisMonth);
    if (next && w.nextMonth !== null) await setCell(s, next.id, next.month, w.nextMonth);
    // Pagos por fecha: con algunos pagos marcados, la celda queda en lo ya pagado → ese mes queda completo (el mes entero).
    if (ml.progress && ml.progress.done > 0 && w.thisMonth > 0) {
      await setMark(s, ml.line.id, period.month, true);
      return ok({ kind: "cells", cells: before, paid: ml.progress.done });
    }
    return ok({ kind: "cells", cells: before });
  });
}

/** Deshacer una decisión del paso 1 mientras el mes no se cierre: deja las celdas (o la marca) exactamente como estaban. */
export async function undoPending(input: unknown): Promise<Result> {
  return run({ feature: "cierre", revalidate: PATHS }, async (s) => {
    const Cell = z.object({ lineId: Id, month: Month, cents: z.number().int().min(0), manual: z.boolean(), existed: z.boolean() });
    const p = z.object({
      year: Year, month: Month,
      undo: z.discriminatedUnion("kind", [z.object({ kind: z.literal("mark"), lineId: Id, month: Month, paid: z.number().int().min(1).max(6).optional() }), z.object({ kind: z.literal("cells"), cells: z.array(Cell).min(1).max(2), paid: z.number().int().min(1).max(6).optional() })]),
    }).safeParse(input);
    if (!p.success) return fail(s.t.errors.generic);
    const period = periodOf(s, p.data.year, p.data.month);
    if (!period || (await isMonthClosed(s, period.year, period.month))) return fail(s.t.errors.generic);
    const u = p.data.undo;
    const ids = u.kind === "mark" ? [u.lineId] : [...new Set(u.cells.map((c) => c.lineId))];
    const owned = must(await s.supabase.from("plan_lines").select("id").in("id", ids).is("archived_at", null));
    if (owned.length !== ids.length) return fail(s.t.errors.notFound);
    if (u.kind === "mark") {
      if (u.paid) await changePaidCount(s, u.lineId, u.month, { set: u.paid });
      else await setMark(s, u.lineId, u.month, false);
      return ok(undefined);
    }
    for (const c of u.cells) {
      if (c.existed) must(await s.supabase.from("plan_cells").upsert({ line_id: c.lineId, user_id: s.userId, month: c.month, amount_cents: c.cents, manual: c.manual }, { onConflict: "line_id,month" }).select("month"));
      else must(await s.supabase.from("plan_cells").delete().eq("line_id", c.lineId).eq("month", c.month).select("month"));
    }
    if (u.paid) await changePaidCount(s, u.cells[0].lineId, u.cells[0].month, { set: u.paid });
    return ok(undefined);
  });
}

/** Paso 3: guarda solo las líneas del mes siguiente que cambiaron (quedan editadas a mano). */
export async function saveNext(input: unknown): Promise<Result> {
  return run({ feature: "cierre", revalidate: PATHS }, async (s) => {
    const m = M[s.locale];
    const p = z.object({ year: Year, month: Month, cells: z.array(z.object({ lineId: Id, amount: z.string().max(40) })).max(300) }).safeParse(input);
    if (!p.success) return fail(s.t.errors.generic);
    // el mes siguiente puede ser el mes que viene (un mes después del actual como máximo)
    const closing = parsePeriod(p.data.month === 1 ? p.data.year - 1 : p.data.year, p.data.month === 1 ? 12 : p.data.month - 1, { year: s.year, month: s.month });
    if (!closing) return fail(s.t.errors.generic);
    const plan = await loadPlan(s, p.data.year);
    const lines = new Map(plan.lines.map((l) => [l.id, l]));
    const writes: { lineId: string; cents: number }[] = [];
    for (const c of p.data.cells) {
      const line = lines.get(c.lineId);
      if (!line) return fail(s.t.errors.notFound);
      const cents = parseMoney(c.amount);
      if (cents === null || cents < 0) return fail(fill(m.badAmount, { name: line.name }));
      writes.push({ lineId: c.lineId, cents });
    }
    for (const w of writes) await setCell(s, w.lineId, p.data.month, w.cents);
    return ok(undefined);
  });
}

/** leftoverCents: lo que sobró de verdad en el mes (para "¿a qué meta va?"); 0 si faltó o si el mes ya estaba cerrado. */
export type CloseResult = { year: number; month: number; points: number; streak: number; reminder: string | null; already: boolean; leftoverCents: number;
  /** Patrimonio guardado del mes cerrado y su cambio frente al mes anterior guardado (null = primer cierre). */
  networthCents: number | null; networthDeltaCents: number | null;
  /** Cuántas personas cerraron este mes; null si no se pudo saber. */
  community: number | null };

/** Paso 4 y cierre: escribe los saldos de hoy, guarda el resumen del mes y suma los puntos (una sola vez por mes). */
export async function closeMonth(input: unknown): Promise<Result<CloseResult>> {
  return run<CloseResult>({ feature: "cierre", revalidate: [...PATHS, "/cuentas", "/proyeccion", "/inversiones", "/patrimonio", "/libertad"] }, async (s) => {
    const m = M[s.locale];
    const p = z.object({ year: Year, month: Month, balances: z.array(z.object({ id: Id, amount: z.string().max(40) })).max(100), investments: z.array(z.object({ id: Id, amount: z.string().max(40) })).max(100).default([]) }).safeParse(input);
    if (!p.success) return fail(s.t.errors.generic);
    const period = periodOf(s, p.data.year, p.data.month);
    if (!period) return fail(s.t.errors.generic);

    const existing = must(await s.supabase.from("month_closures").select("year, month, reopened_at"));
    const row = existing.find((r) => r.year === period.year && r.month === period.month);
    const streakOf = (rows: typeof existing) => closureStreak(rows.map((r) => ({ year: r.year, month: r.month, reopened: !!r.reopened_at })), period);
    if (row && !row.reopened_at) return ok({ ...period, points: 0, streak: streakOf(existing), reminder: reminderDate(period, s.today), already: true, leftoverCents: 0, networthCents: null, networthDeltaCents: null, community: null });

    // 1. Saldos de hoy (un campo vacío deja la cuenta como está)
    const accounts = must(await s.supabase.from("accounts").select("id, name, kind, balance_cents, in_networth").is("archived_at", null).order("sort").order("created_at"));
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const updates: { id: string; cents: number }[] = [];
    for (const b of p.data.balances) {
      if (!b.amount.trim()) continue;
      const acc = byId.get(b.id);
      if (!acc) return fail(s.t.errors.notFound);
      const cents = parseMoney(b.amount);
      if (cents === null) return fail(fill(m.badBalance, { name: acc.name }));
      updates.push({ id: b.id, cents: cardSigned(acc.kind, cents) });
    }
    for (const u of updates) {
      must(await s.supabase.from("accounts").update({ balance_cents: u.cents, balance_date: s.today }).eq("id", u.id).select("id"));
      const acc = byId.get(u.id);
      if (acc) acc.balance_cents = u.cents;
    }

    // 1b. Precio o saldo de hoy de cada activo de Inversiones (vacío = sin cambio). Mismo dato que "Actualizar" en Inversiones.
    const { assets, ops } = await closeAssets(s);
    const assetById = new Map(assets.map((a) => [a.id, a]));
    const assetUpdates: { asset: AssetRow; patch: NonNullable<ReturnType<typeof pricePatch>> }[] = [];
    for (const v of assets.length ? p.data.investments : []) {
      if (!v.amount.trim()) continue;
      const asset = assetById.get(v.id);
      if (!asset) return fail(s.t.errors.notFound);
      const patch = pricePatch(asset.by_units, v.amount, s.fmt.numberLocale);
      if (!patch) return fail(fill(m.badBalance, { name: assetName(asset) }));
      assetUpdates.push({ asset, patch });
    }
    for (const u of assetUpdates) {
      const at = new Date().toISOString();
      must(await untyped(s.supabase).from("assets").update({ ...u.patch, price_date: s.today, price_at: at }).eq("id", u.asset.id).select("id"));
      Object.assign(u.asset, u.patch, { price_date: s.today, price_at: at });
    }

    // 2. Resumen del mes
    const data = await closeData(s, period);
    const snapshot = buildSnapshot({ today: s.today, plan: data.plan, cats: data.cats, unplanned: data.unplanned, accounts: accounts.map((a) => ({ id: a.id, name: a.name, kind: a.kind, balanceCents: a.balance_cents })),
      investments: assets.map((a) => ({ id: a.id, name: assetName(a), valueCents: assetValue(a, ops) })) });
    must(await s.supabase.from("month_closures").upsert(
      { user_id: s.userId, year: period.year, month: period.month, closed_at: new Date().toISOString(), reopened_at: null, snapshot: snapshot as unknown as NonNullable<Json> },
      { onConflict: "user_id,year,month" },
    ).select("year"));

    // 2b. Patrimonio final del mes que se cierra (aunque el mes calendario ya sea otro). Si falla, el cierre sigue.
    let networthCents: number | null = null, networthDeltaCents: number | null = null;
    try {
      const nw = livePatrimonio({
        accounts: accounts.map((a) => ({ kind: a.kind, balanceCents: a.balance_cents, inNetworth: a.in_networth, typedCents: null })),
        investmentsCents: assets.map((a) => assetValue(a, ops)), debtsCents: await closeDebts(s, true),
      });
      const hist = must(await s.supabase.from("networth_months").select("year, month, total_cents").order("year", { ascending: false }).order("month", { ascending: false }));
      const prev = hist.find((r) => r.year < period.year || (r.year === period.year && r.month < period.month));
      // Solo el mes pasado y el actual toman los saldos de hoy; un mes más viejo que ya tiene fila conserva la suya.
      const prevYm = s.month === 1 ? (s.year - 1) * 12 + 12 : s.year * 12 + s.month - 1;
      const stored = hist.find((r) => r.year === period.year && r.month === period.month);
      const keepStored = !!stored && period.year * 12 + period.month < prevYm;
      must(await s.supabase.from("networth_months").upsert({ ...networthRow(s.userId, period, nw), updated_at: new Date().toISOString() }, keepStored ? { onConflict: "user_id,year,month", ignoreDuplicates: true } : { onConflict: "user_id,year,month" }).select("year"));
      const saved = keepStored && stored ? stored.total_cents : nw.totalCents;
      networthCents = saved;
      networthDeltaCents = prev ? saved - prev.total_cents : null;
    } catch (e) { console.error("[cierre] patrimonio del mes", e instanceof Error ? e.message : "error"); }

    // 3. Logros (la base nunca da los puntos del mismo mes dos veces)
    const points = await award(s, "closure", ymRef(period));
    await touchWeek(s);
    await countChallenge(s, "closure", ymRef(period)); // Retos: "hacer el cierre de mes" (nunca lanza)
    await tryBadge(s, "check");
    await tryBadge(s, "flame");
    await tryBadge(s, "star");
    if (existing.length === 0) await track(s, "first_closure");
    if (existing.length === 0) await crmEvent({ userId: s.userId }, "first_closure", ""); // CRM: nunca lanza

    // Comunidad: solo un conteo. Si la función no existe o falla, no se muestra nada.
    let community: number | null = null;
    try {
      const r = await untyped(s.supabase).rpc("community_closed_count", { p_year: period.year, p_month: period.month });
      if (!r.error && typeof r.data === "number") community = r.data;
    } catch { community = null; }

    const after = [...existing.filter((r) => !(r.year === period.year && r.month === period.month)), { year: period.year, month: period.month, reopened_at: null }];
    return ok({ ...period, points, streak: streakOf(after), reminder: reminderDate(period, s.today), already: false, leftoverCents: await leftoverFor(s, period, snapshot), networthCents, networthDeltaCents, community }, { points });
  });
}

/** Reabrir: queda abierto para corregirlo. Los puntos no se devuelven ni se vuelven a dar. */
export async function reopenMonth(input: unknown): Promise<Result> {
  return run({ feature: "cierre", revalidate: PATHS }, async (s) => {
    const p = z.object({ year: Year, month: Month }).safeParse(input);
    if (!p.success) return fail(s.t.errors.generic);
    const rows = must(await s.supabase.from("month_closures").update({ reopened_at: new Date().toISOString() }).eq("year", p.data.year).eq("month", p.data.month).is("reopened_at", null).select("year"));
    if (rows.length === 0) return fail(s.t.errors.notFound);
    return ok(undefined);
  });
}
