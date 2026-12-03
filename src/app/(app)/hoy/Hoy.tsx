"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Bar } from "@/components/ui/basics";
import { Icon } from "@/components/ui/Icon";
import { Modal, useToast } from "@/components/ui/client";
import { fill } from "@/i18n";
import { editLine, setPaidCount, toggleMark } from "../plan/actions";
import { dayToDate } from "../plan/sheet-messages";
import { HOY_TABS, hoyChecked, hoyDefaultTab, hoyProgress, hoyTabMove, hoyTarget, sequenceQueue, type HoyTab, type HoyTabCounts } from "./lib";
import css from "./hoy.module.css";
import type { M } from "./messages";

type T = (typeof M)["es"];
/** `index` de `total`: qué pago del mes es (pagos por fecha; 1 de 1 = el mes entero). `done` = pagos ya marcados al cargar. */
export type Row = { lineId: string; month: number; name: string; label: string; amount: string; sub: string; income: boolean; index: number; total: number; done: number };
export type GroupView = { key: string; title: string; tone: "bad" | "warn" | "plain"; rows: Row[] };
/** Gasto sin día de pago + lo que `editLine` necesita para guardarle uno (la línea tal cual está). */
export type NoDateRow = { lineId: string; name: string; sub: string; amount: string; frequency: "monthly" | "fortnightly" | "weekly" | "yearly" | "once" | "custom"; categoryId: string; year: number; amountText: string };

/** La marca vive por línea y mes; cada fila es un pago de ese mes. */
const keyOf = (r: Pick<Row, "lineId" | "month">) => `${r.lineId}:${r.month}`;
const rowKey = (r: Pick<Row, "lineId" | "month" | "index">) => `${r.lineId}:${r.month}:${r.index}`;
const TONE = { bad: "var(--rojo, #B4441C)", warn: "var(--rojo, #B4441C)", plain: "var(--tinta-suave, #5F6359)" } as const;

/**
 * Lista marcable de "Hoy": cada círculo marca su pago (`toggleMark` el mes entero; `setPaidCount` en semanales y quincenales,
 * donde marcar el pago k deja k marcados). El avance sale de lo marcado en esta visita.
 */
export function Hoy({ t, groups, noDate, next, canEdit, month }: { t: T; groups: GroupView[]; noDate: NoDateRow[]; next: string; canEdit: boolean; month: number }) {
  const toast = useToast();
  // Pagos marcados por línea y mes en esta visita (sin dato = los que traía la página).
  const [count, setCount] = useState<Map<string, number>>(new Map());
  const [busy, setBusy] = useState<string | null>(null);
  const current = (r: Row) => count.get(keyOf(r)) ?? r.done;
  const payGroups = groups.filter((g) => g.key !== "income");
  const incomeRows = groups.find((g) => g.key === "income")?.rows ?? [];
  const all = payGroups.flatMap((g) => g.rows);
  const [tab, setTab] = useState<HoyTab>(() => hoyDefaultTab({ pay: all.length, income: incomeRows.length, nodate: noDate.length }));
  const [seq, setSeq] = useState<NoDateRow[] | null>(null);
  const tabRefs = useRef<Partial<Record<HoyTab, HTMLButtonElement | null>>>({});
  const counts: HoyTabCounts = { pay: all.filter((r) => !hoyChecked(r, current(r))).length, income: incomeRows.filter((r) => !hoyChecked(r, current(r))).length, nodate: noDate.length };
  const tabText = { pay: t.tabPay, income: t.tabIncome, nodate: t.tabNoDate } as const;
  const onTabKey = (e: React.KeyboardEvent, cur: HoyTab) => {
    const to = hoyTabMove(cur, e.key);
    if (!to) return;
    e.preventDefault();
    setTab(to);
    tabRefs.current[to]?.focus();
  };
  const p = hoyProgress(all.length, all.filter((r) => hoyChecked(r, current(r))).length);
  const finished = p.done === p.total;

  const toggle = async (r: Row) => {
    const k = keyOf(r), to = hoyTarget(r, current(r)), marking = to >= r.index;
    setBusy(rowKey(r));
    const res = r.total > 1 ? await setPaidCount({ lineId: r.lineId, month: r.month, n: to, atLeast: marking }) : await toggleMark({ lineId: r.lineId, month: r.month, paid: marking });
    setBusy(null);
    if (!res.ok) { toast(res.error); return; }
    const done = res.data ? res.data.done : to;
    setCount((x) => new Map(x).set(k, done));
    const step = r.total > 1 && done > 0 && done < r.total;
    toast(step ? fill(r.income ? t.steppedIncome : t.stepped, { name: r.name, done, total: r.total }) : fill(marking ? (r.income ? t.markedIncome : t.marked) : t.unmarked, { name: r.name }), marking ? res.points : undefined);
  };

  const renderGroups = (gs: GroupView[]) => gs.map((g) => (
        <section key={g.key} style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
      <h3 style={{ margin: "0 0 0 2px", fontSize: 13, fontWeight: 600, letterSpacing: ".02em", textTransform: "uppercase", color: TONE[g.tone] }}>{g.title}</h3>
      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        {g.rows.map((r, i) => {
          const k = rowKey(r), checked = hoyChecked(r, current(r)), col = r.income ? "var(--verde, #2F6B4F)" : "var(--tinta, #141612)";
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", borderTop: i ? "1px solid var(--borde, #EFEDE6)" : 0, background: checked ? "var(--fondo-suave, #FBFAF6)" : undefined }}>
              <button
                type="button" role="checkbox" aria-checked={checked} aria-label={fill(checked ? t.unmarkAria : t.markAria, { name: r.label })}
                disabled={!canEdit || busy === k} onClick={() => toggle(r)}
                style={{ font: "inherit", flex: 1, minWidth: 0, minHeight: 68, border: 0, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 14, padding: "8px 8px 8px 14px", textAlign: "left", color: "inherit" }}
              >
                <span aria-hidden style={{ flex: "none", width: 32, height: 32, borderRadius: "50%", boxSizing: "border-box", border: `2px solid ${checked ? col : "#BDB9AD"}`, background: checked ? col : "#fff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {checked && <Icon name="check" size={18} stroke={3} />}
                </span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ fontSize: 17, fontWeight: 500, opacity: checked ? 0.6 : 1 }}>{r.label}</span>
                  <span className="xs muted">{checked ? (r.income ? t.receivedSub : t.paidSub) : r.sub}</span>
                </span>
                <span className="num" style={{ flex: "none", fontSize: 18, fontWeight: 600, color: checked ? undefined : col }}>{r.income ? "+" : ""}{r.amount}</span>
              </button>
              {r.income && !checked && <Link href={`/dia-de-pago?linea=${r.lineId}`} className="xs" style={{ flex: "none", minHeight: 44, display: "inline-flex", alignItems: "center", padding: "0 14px 0 4px" }}>{t.split}</Link>}
            </div>
          );
        })}
      </div>
    </section>
  ));

  return (
    <>
      <p style={{ margin: "0 0 12px", fontSize: 15, lineHeight: 1.5 }}>{t.guide}</p>
      <div role="tablist" aria-label={t.tabsAria} className={css.tabs}>
        {HOY_TABS.map((k) => (
          <button key={k} ref={(el) => { tabRefs.current[k] = el; }} type="button" role="tab" id={`hoy-tab-${k}`} aria-selected={tab === k} aria-controls={`hoy-panel-${k}`} tabIndex={tab === k ? 0 : -1}
            className={css.tab} onClick={() => setTab(k)} onKeyDown={(e) => onTabKey(e, k)}>
            {tabText[k]} <span className="num">({counts[k]})</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id="hoy-panel-pay" aria-labelledby="hoy-tab-pay" hidden={tab !== "pay"} tabIndex={0}>
      {all.length > 0 && (
        <div role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          <span className="num" style={{ fontSize: 14, fontWeight: 600 }}>{fill(t.progress, { n: p.done, m: p.total })}</span>
          <Bar value={p.ratio} label={t.progressLabel} />
        </div>
      )}
      {(all.length === 0 || finished) && (
        <div role="status" className="card" style={{ background: "var(--tinta)", color: "#fff", display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
          <span aria-hidden style={{ flex: "none", width: 44, height: 44, borderRadius: "50%", background: "var(--amarillo)", color: "var(--tinta)", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="check" size={24} stroke={3} /></span>
          <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <strong style={{ fontSize: 20 }}>{t.allDone} ✓</strong>
            <span style={{ fontSize: 14 }}>{next}</span>
          </span>
        </div>
      )}
        {(all.length === 0 || finished) && (
          <div role="status" className="card" style={{ background: "var(--tinta)", color: "#fff", display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <span aria-hidden style={{ flex: "none", width: 44, height: 44, borderRadius: "50%", background: "var(--amarillo)", color: "var(--tinta)", display: "flex", alignItems: "center", justifyContent: "center" }}><Icon name="check" size={24} stroke={3} /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <strong style={{ fontSize: 20 }}>{t.allDone} ✓</strong>
              <span style={{ fontSize: 14 }}>{next}</span>
            </span>
          </div>
        )}
        {renderGroups(payGroups)}
      </div>

      <div role="tabpanel" id="hoy-panel-income" aria-labelledby="hoy-tab-income" hidden={tab !== "income"} tabIndex={0}>
        {incomeRows.length === 0 ? <Soft title={t.emptyIncome} text={t.emptyIncomeText} /> : renderGroups(groups.filter((g) => g.key === "income"))}
      </div>

      <div role="tabpanel" id="hoy-panel-nodate" aria-labelledby="hoy-tab-nodate" hidden={tab !== "nodate"} tabIndex={0}>
        {noDate.length === 0 ? <Soft title={t.emptyNoDate} text={t.emptyNoDateText} /> : (
          <section style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
            {canEdit && sequenceQueue(noDate).length > 0 && (
              <button type="button" className="btn btn-block" onClick={() => setSeq(sequenceQueue(noDate))}>{t.setAll}</button>
            )}
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              {noDate.map((n, i) => (
                <div key={n.lineId} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, padding: "8px 14px", borderTop: i ? "1px solid var(--borde, #EFEDE6)" : 0 }}>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ fontSize: 16, fontWeight: 500 }}>{n.name}</span>
                    <span className="xs muted">{n.sub}</span>
                  </span>
                  {canEdit && sequenceQueue([n]).length > 0
                    ? <button type="button" className="xs" onClick={() => setSeq([n])} style={{ font: "inherit", flex: "none", minHeight: 44, display: "inline-flex", alignItems: "center", border: 0, background: "transparent", cursor: "pointer", color: "inherit", textDecoration: "underline" }}>{t.setDay}</button>
                    : <Link href="/plan" className="xs" style={{ flex: "none", minHeight: 44, display: "inline-flex", alignItems: "center" }}>{t.setDay}</Link>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      <Sequence t={t} queue={seq} month={month} onClose={() => setSeq(null)} />
    </>
  );
}

function Soft({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="card" style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 16 }}>
      <strong style={{ fontSize: 17 }}>{title}</strong>
      <span className="muted" style={{ fontSize: 14 }}>{text}</span>
    </div>
  );
}

/**
 * Secuencia "Ponles fecha": un paso por concepto, en el orden de la lista. Guarda igual que el día de pago de la hoja del Plan
 * (`editLine`; mensual = ese día en enero vía `dayToDate`, y recalcula desde el mes actual; una vez o anual se mueve entero).
 */
function Sequence({ t, queue, month, onClose }: { t: T; queue: NoDateRow[] | null; month: number; onClose: () => void }) {
  const toast = useToast();
  const [idx, setIdx] = useState(0);
  const [saved, setSaved] = useState(0);
  const [over, setOver] = useState(false);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [prev, setPrev] = useState<NoDateRow[] | null>(null);
  // Cada vez que se abre una secuencia nueva, se parte de cero (ajuste durante el render, sin efecto).
  if (queue !== prev) { setPrev(queue); setIdx(0); setSaved(0); setOver(false); setVal(""); setErr(""); }
  const close = () => { onClose(); };
  const n = queue?.length ?? 0, row = queue ? queue[idx] : undefined;
  const advance = (didSave: boolean) => {
    const count = saved + (didSave ? 1 : 0);
    setSaved(count); setVal(""); setErr("");
    if (idx + 1 >= n) {
      if (n === 1 && didSave) { toast(t.seqSavedOne); close(); } else setOver(true);
    } else setIdx(idx + 1);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!row || busy) return;
    const monthly = row.frequency === "monthly";
    const date = monthly ? dayToDate(Number(val), row.year) : /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : null;
    if (!date) { setErr(monthly ? t.seqDayInvalid : t.seqDateInvalid); return; }
    setBusy(true);
    const r = await editLine({
      lineId: row.lineId, name: row.name, categoryId: row.categoryId, frequency: row.frequency, amount: row.amountText,
      firstPayDate: date, overwriteManual: false, fromMonth: row.frequency === "once" || row.frequency === "yearly" ? 1 : month,
    });
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    advance(true);
  };
  return (
    <Modal open={!!queue} onClose={close} title={over ? t.seqDone : t.seqTitle} labelClose={t.seqClose}>
      {over ? (
        <div className="stack" style={{ gap: 16 }} role="status">
          <p style={{ margin: 0, fontSize: 17 }}>{saved === 0 ? t.seqDoneNone : saved === 1 ? t.seqDoneOne : fill(t.seqDoneMany, { n: saved })}</p>
          <button type="button" className="btn btn-block" onClick={close}>{t.seqFinish}</button>
        </div>
      ) : row ? (
        <form key={row.lineId} className="stack" style={{ gap: 14 }} onSubmit={save} noValidate>
          {n > 1 && <span className="xs muted num" aria-live="polite">{fill(t.seqStep, { n: idx + 1, m: n })}</span>}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
            <strong style={{ fontSize: 18 }}>{row.name}</strong>
            <span className="num" style={{ fontSize: 18, fontWeight: 600 }}>{row.amount}</span>
          </div>
          <label className="field">
            <span>{t.seqAsk}</span>
            {row.frequency === "monthly"
              ? <input className="input num" type="number" min={1} max={31} inputMode="numeric" autoFocus aria-label={t.seqDay} placeholder={t.seqDay} value={val} onChange={(e) => setVal(e.target.value)} />
              : <input className="input" type="date" autoFocus aria-label={t.seqDate} value={val} onChange={(e) => setVal(e.target.value)} />}
          </label>
          {err && <p role="alert" className="xs" style={{ margin: 0, color: "var(--rojo, #B4441C)" }}>{err}</p>}
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? t.seqSaving : idx + 1 >= n ? t.seqSaveLast : t.seqSave}</button>
          {n > 1 && <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => advance(false)}>{t.seqSkip}</button>}
        </form>
      ) : null}
    </Modal>
  );
}
