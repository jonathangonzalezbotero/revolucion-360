import { fill } from "@/i18n";
import { cellMap, cellOf, expectedBalance, formatDate, formatMoney, monthName } from "@/lib/engine";
import { loadAccounts, loadPlan, loadTx, must } from "@/server/data";
import type { Session } from "@/server/session";
import { Cierre, type CierreProps } from "./Cierre";
import { cardShown, deviations, nextPeriod, pendingOptions, readSnapshot, realTotals, topSpending, type Period } from "./lib";
import { M } from "./messages";
import { assetName, assetValue, closeAssets, closeData, closeDebts } from "./server";
import { formatUnitPrice, toState } from "../inversiones/lib";
import { computeHolding, decFromDb, decToDb } from "@/lib/engine/inversiones";
import { leftoverFor, raw } from "../metas/server";
import { movMode } from "@/lib/engine/registro";
import { loadRetoSignal, loadRetos } from "../retos/server";
import { pickReto } from "../retos/lib";
import { monthHref } from "../plan/lib";

type CierreMessages = (typeof M)[keyof typeof M];

// Un mes en el Plan anual ("Plan vs. real" se quitó el 3 dic 2026).
const planMonthHref = (p: Period, curYear: number) => monthHref(p.year, p.month, curYear);
// Movimientos del mes que no están unidos al plan, en Control de gastos.
const unplannedHref = (p: Period, curYear: number) => `/movimientos?mes=${p.month}${p.year === curYear ? "" : `&anio=${p.year}`}&estado=sinplan`;

/**
 * Contenido principal del cierre. Todo lo que necesita se pide en un solo `Promise.all`; lo que depende de otra consulta
 * (movimientos tras las cuentas, retos tras su señal, sobrante tras el cierre guardado) va encadenado con `.then` dentro del mismo.
 */
export async function CierreBody({ s, m, period }: { s: Session; m: CierreMessages; period: Period }) {
  const next = nextPeriod(period);
  const name = monthName(period.month, s.locale), nextName = monthName(next.month, s.locale);
  const lower = name.toLowerCase(), nextLower = nextName.toLowerCase();

  // Invitación a un reto: solo con Metas/Retos prendido, si puede escribir, sin reto activo y para el mes recién cerrado
  // (no al mirar un cierre viejo). Retos es un extra: si falla, el Cierre se muestra sin la invitación.
  const fresh = next.year * 12 + next.month >= s.year * 12 + s.month;
  const wantsReto = fresh && s.canEdit && s.config.menu.metas === "on";
  const logRetoError = (e: unknown) => console.error("[cierre] reto", e instanceof Error ? e.message.slice(0, 80) : "error");

  const closuresP = Promise.resolve(s.supabase.from("month_closures").select("year, month, closed_at, reopened_at, snapshot").order("year", { ascending: false }).order("month", { ascending: false }));
  // Lo que sobró: ¿a qué meta va? Una sola decisión por mes (aunque se reabra y se cierre de nuevo).
  const decidedP = Promise.resolve(raw(s).from("goal_leftovers").select("year").eq("year", period.year).eq("month", period.month));

  const [data, closuresRes, reviewRes, nextPlan, thisPlan, accounts, inv, debtsCents, nwRes, goalsRes, decidedRes, leftoverClosed, txsAll, retoData] = await Promise.all([
    closeData(s, period),
    closuresP,
    s.supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "review").is("deleted_at", null),
    loadPlan(s, next.year), loadPlan(s, period.year), loadAccounts(s),
    closeAssets(s), closeDebts(s),
    s.supabase.from("networth_months").select("year, month, total_cents").order("year", { ascending: false }).order("month", { ascending: false }),
    s.config.menu.metas === "on" ? s.supabase.from("goals").select("id, name").is("archived_at", null).is("completed_at", null).order("created_at") : Promise.resolve({ data: [], error: null }),
    decidedP,
    Promise.all([closuresP, decidedP]).then(([cr, dr]) => {
      const row = must(cr).find((r) => r.year === period.year && r.month === period.month);
      const decided = (must(dr) as unknown[]).length > 0;
      return row && !row.reopened_at && !decided && s.canEdit ? leftoverFor(s, period, row.snapshot) : 0;
    }),
    // 4. Saldos: esperado = último saldo + movimientos posteriores (transferencias incluidas; el padre dividido no)
    loadAccounts(s).then((accs) => {
      const since = accs.reduce((min, a) => (a.balanceDate < min ? a.balanceDate : min), s.today);
      return accs.length ? loadTx(s, since, s.today) : [];
    }),
    wantsReto
      ? loadRetoSignal(s).then((sig) => (sig.active === 0 ? loadRetos(s, { board: false }) : null)).catch((e) => { logRetoError(e); return null; })
      : Promise.resolve(null),
  ]);
  // Patrimonio guardado del mes anterior al que se cierra (si la tabla no responde, se trata como primer cierre).
  const prevNw = (nwRes.data ?? []).find((r) => r.year < period.year || (r.year === period.year && r.month < period.month));
  const decided = (must(decidedRes) as unknown[]).length > 0;
  // Activos de Inversiones: por unidades se escribe el precio por unidad de hoy; por saldo, el saldo de hoy.
  const investments: CierreProps["investments"] = inv.assets.map((a) => {
    const price = decFromDb(a.unit_price_cents);
    const date = a.price_date ? formatDate(a.price_date, s.locale, "short") : null;
    const note = !date ? m.noValue
      : a.by_units ? (price !== null ? fill(m.lastPrice, { amount: formatUnitPrice(price, s.fmt), date }) : m.noValue)
      : fill(m.lastValue, { amount: formatMoney(a.balance_cents ?? 0, s.fmt), date });
    const holding = computeHolding(toState(a, inv.ops.filter((o) => o.asset_id === a.id)));
    return { id: a.id, name: assetName(a), byUnits: a.by_units, note, baseCents: assetValue(a, inv.ops), qty: a.by_units ? decToDb(holding.qty) : null };
  });
  const closures = must(closuresRes);
  if (reviewRes.error) throw new Error(`db: ${reviewRes.error.message}`);
  const view = data.view;
  const row = closures.find((r) => r.year === period.year && r.month === period.month);
  const closedSnap = row && !row.reopened_at ? readSnapshot(row.snapshot) : null; // puede faltar (snapshot vacío): el mes sigue cerrado
  const leftover: CierreProps["leftover"] = {
    goals: must(goalsRes).map((g) => ({ id: g.id, name: g.name })), decided,
    closedCents: leftoverClosed,
  };

  // 1. Revisa
  const nextIds = new Set(nextPlan.lines.map((l) => l.id));
  const canMove = (l: { id: string; name: string; categoryId: string }) =>
    next.year === period.year ? nextIds.has(l.id) : nextPlan.lines.some((x) => x.name === l.name && x.categoryId === l.categoryId);
  // En modo Mensual, lo del día a día sin movimientos ya cuenta como gastado según el plan: no queda pendiente.
  const pending: CierreProps["pending"] = data.pending.map((l) => ({
    lineId: l.line.id, name: l.line.name, status: l.status, plannedCents: l.plannedCents, realCents: l.realCents, missingCents: l.missingCents,
    opts: pendingOptions(l.status, canMove(l.line)),
  }));
  const over = view.groups.flatMap((g) => g.lines).filter((l) => l.status === "over" && l.line.kind === "expense").map((l) => ({ lineId: l.line.id, name: l.line.name, overCents: l.realCents - l.plannedCents }));

  // 2. Compara
  const known = new Set(data.cats.map((c) => c.id));
  const real = realTotals(data.cats, data.unplanned, known);

  // 3. Ajusta el mes siguiente
  const nmap = cellMap(nextPlan.cells);
  const nextIncome = nextPlan.lines.filter((l) => l.kind === "income").reduce((a, l) => a + cellOf(nmap, l.id, next.month), 0);
  const nextLines = nextPlan.lines.filter((l) => l.kind === "expense" && cellOf(nmap, l.id, next.month) > 0).map((l) => ({ lineId: l.id, name: l.name, cents: cellOf(nmap, l.id, next.month) }));

  // 4. Saldos (movimientos ya pedidos arriba)
  const txs = txsAll.filter((t) => !t.isSplit);
  const balances: CierreProps["balances"] = accounts.map((a) => {
    const moved = movMode(s.profile.movLevel) === "diario" || txs.some((t) => t.accountId === a.id && t.date > a.balanceDate);
    return {
      id: a.id, name: a.name, kind: a.kind, inNetworth: a.inNetworth, card: a.kind === "card", balanceCents: a.balanceCents, shownCents: cardShown(a.kind, a.balanceCents),
      expectedCents: expectedBalance(a, txs), reconcile: moved, dateLabel: formatDate(a.balanceDate, s.locale, "short"),
    };
  });

  // Lista de meses cerrados del año que se cierra
  const list: CierreProps["list"] = closures.filter((r) => r.year === period.year).map((r) => ({
    month: r.month, label: monthName(r.month, s.locale), reopened: !!r.reopened_at, href: `/cierre?anio=${r.year}&mes=${r.month}`, current: r.month === period.month,
  }));

  // Se pasó en una categoría → un reto de esa categoría (y se nombra); si no hay, uno general sin nombrar la categoría.
  const spend = topSpending(data.cats);
  let reto: CierreProps["reto"] = null;
  if (retoData) {
    try {
      const pick = pickReto(retoData.available, spend.topOver?.name ?? null);
      if (pick) {
        const a = pick.reto;
        reto = { challengeId: a.challengeId, title: a.title, how: a.how, img: a.img, prize: a.prize, matched: pick.matched };
      }
    } catch (e) {
      logRetoError(e);
    }
  }

  const props: CierreProps = {
    period, name, nextName, lower, nextLower, canEdit: s.canEdit, fmt: s.fmt, locale: s.locale, m, actions: s.t.actions,
    closed: row && !row.reopened_at ? { closedOn: closedSnap?.closedOn ? formatDate(closedSnap.closedOn, s.locale) : null, snapshot: closedSnap } : null,
    reopened: !!row?.reopened_at,
    hasPlan: thisPlan.lines.length > 0,
    pending, over, review: reviewRes.count ?? 0, unplanned: view.unplanned.length, unplannedOutCents: view.unplanned.reduce((a, t) => a + (t.amountCents < 0 ? -t.amountCents : 0), 0), assumed: data.assumed, saved: data.saved,
    compare: { plan: data.plan, real, devs: deviations(data.cats) },
    spend,
    adjust: { year: next.year, month: next.month, income: nextIncome, lines: nextLines },
    balances, investments, list, leftover, debtsCents, reto,
    prevNetworth: prevNw ? { month: prevNw.month, totalCents: prevNw.total_cents, label: monthName(prevNw.month, s.locale) } : null,
    links: { review: s.config.menu.movimientos === "on" ? "/movimientos?ver=revisar" : null, monthPlan: planMonthHref(period, s.year), unplanned: s.config.menu.movimientos === "on" ? unplannedHref(period, s.year) : planMonthHref(period, s.year), nextPlan: planMonthHref(next, s.year), cuentas: "/cuentas" },
  };
  return <Cierre {...props} />;
}
