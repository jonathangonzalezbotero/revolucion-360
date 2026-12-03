"use client";
import { useState } from "react";
import { fill } from "@/i18n";
import { Icon } from "@/components/ui/Icon";
import { Modal, useToast } from "@/components/ui/client";
import { formatDate, formatMoney, markableDates, monthName, paidCountChange, parseMoney, paymentShares, type Cents, type ISODate, type LineStatus, type MoneyFormat } from "@/lib/engine";
import type { Category, Line } from "@/server/data";
import { addAbono, editLine, removeLine, saveCell, setPaidCount, toggleMark } from "./actions";
import { EditForm } from "./LineForms";
import { cellText, isPaid, type CellRow, type LinkOptions } from "./lib";
import { M } from "./messages";
import { SM, abonoDay, allSame, dayToDate, missingPayDate, monthLabel, monthTitle, payDayOf, payText, twelveMonths } from "./sheet-messages";
import css from "./sheet.module.css";

type Locale = "es" | "en";
/** `Line` de `@/server/data`; `sort` es opcional para aceptar también una `LineLite` de la rejilla. */
export type SheetLine = Omit<Line, "sort"> & { sort?: number };
const NO_LINKS: LinkOptions = { goals: [], debts: [], assets: [] };

/**
 * Hoja "Detalle del concepto" (móvil: sube desde abajo). Una línea × un mes: monto, marcar pagado/recibido, abono,
 * día de pago, los 12 meses, editar y quitar. Extras opcionales (`row`, `links`, `linkedCount`, `auto`): sin ellos todo
 * funciona, pero los 12 meses salen de la frecuencia y "Editar concepto" no toca el vínculo con metas/deudas/inversiones.
 */
export function ConceptSheet({ open, onClose, line, month, year, plannedCents, status, canEdit, categories, locale, fmt, row, links, linkedCount = 0, auto, today, progress, startPay }: {
  open: boolean; onClose: () => void; line: SheetLine; month: number; year: number; plannedCents: number; status: LineStatus; canEdit: boolean;
  categories: Category[]; locale: Locale; fmt: MoneyFormat;
  row?: CellRow; links?: LinkOptions; linkedCount?: number; auto?: Parameters<typeof EditForm>[0]["auto"];
  /** Hoy (ISO, zona del usuario). Sin él, el abono usa el reloj del dispositivo. */
  today?: ISODate;
  /** Pagos por fecha: cuántos pagos del mes van marcados (total 1 o sin dato = se marca el mes entero). */
  progress?: { done: number; total: number };
  /** Abrir directo con el día de pago a la vista ("Ponle fecha ›"). */
  startPay?: boolean;
}) {
  const s = SM[locale];
  const category = categories.find((c) => c.id === line.categoryId);
  const [view, setView] = useState<"detail" | "edit">("detail");
  const close = () => { setView("detail"); onClose(); };
  const title = view === "edit" ? s.editTitle : `${line.name}${category ? ` · ${category.name}` : ""}`;
  return (
    <Modal open={open} onClose={close} title={title} labelClose={s.close}>
      {open ? (view === "edit"
        ? <EditView line={line} row={row} categories={categories} links={links} linkedCount={linkedCount} auto={auto} month={month} locale={locale} onBack={() => setView("detail")} onClose={close} />
        : <Detail line={line} month={month} year={year} plannedCents={plannedCents} status={status} canEdit={canEdit} locale={locale} fmt={fmt} row={row} today={today} progress={progress} startPay={startPay} onEdit={() => setView("edit")} onClose={close} />) : null}
    </Modal>
  );
}

function Detail({ line, month, year, plannedCents, status, canEdit, locale, fmt, row, today, progress, startPay: openPay, onEdit, onClose }: {
  line: SheetLine; month: number; year: number; plannedCents: number; status: LineStatus; canEdit: boolean; locale: Locale; fmt: MoneyFormat; row?: CellRow; today?: ISODate;
  progress?: { done: number; total: number }; startPay?: boolean; onEdit: () => void; onClose: () => void;
}) {
  const s = SM[locale], toast = useToast();
  const income = line.kind === "income";
  const fixed = (line as { fixed?: boolean | null }).fixed ?? null;
  const money = (c: Cents) => formatMoney(c, fmt);
  const mName = monthName(month, locale);
  const [busy, setBusy] = useState(false);
  const fail = (e: string) => { toast(e || s.errGeneric); };

  // Monto del mes
  const [editing, setEditing] = useState(false);
  const [amt, setAmt] = useState("");
  async function commitAmount() {
    const cents = parseMoney(amt);
    setEditing(false);
    if (cents === null || cents < 0) return fail(s.errAmount);
    if (cents === plannedCents) return;
    setBusy(true);
    const r = await saveCell({ lineId: line.id, month, amount: amt });
    setBusy(false);
    if (!r.ok) fail(r.error);
  }

  // Marcar pagado / recibido
  const done = isPaid(status);
  const undoable = status === "paid_manual";
  async function mark() {
    setBusy(true);
    const r = await toggleMark({ lineId: line.id, month, paid: !done });
    setBusy(false);
    if (!r.ok) fail(r.error);
  }

  // Pagos por fecha: un renglón por pago del mes. Marcar el pago k marca los k primeros; quitarlo deja k − 1.
  // `optim` muestra el cambio al instante hasta que llegan los datos nuevos del servidor (cambia `progress.done`).
  const prog = progress && progress.total > 1 ? progress : null;
  const payDates = prog ? markableDates(line, month) : [];
  const shares = prog ? paymentShares(planned0(plannedCents), prog.total) : [];
  const [optim, setOptim] = useState<{ base: number; v: number } | null>(null);
  const paidN = prog ? (optim && optim.base === prog.done ? optim.v : prog.done) : 0;
  async function step(k: number) {
    if (!prog) return;
    const next = paidCountChange(paidN, prog.total, { set: k <= paidN ? k - 1 : k }).done;
    setOptim({ base: prog.done, v: next });
    setBusy(true);
    const r = await setPaidCount({ lineId: line.id, month, n: next });
    setBusy(false);
    if (!r.ok) { setOptim(null); fail(r.error); }
  }

  // Abono (solo gastos)
  const abonoDate = abonoDay(year, month, today);
  const [abonoOpen, setAbonoOpen] = useState(false);
  const [abono, setAbonoVal] = useState("");
  async function saveAbono() {
    const cents = parseMoney(abono);
    if (cents === null || cents <= 0) return fail(s.errAmount);
    if (!abonoDate) return fail(s.abonoFuture);
    setBusy(true);
    const r = await addAbono({ lineId: line.id, month, amount: abono, date: abonoDate, accountId: null });
    setBusy(false);
    if (!r.ok) return fail(r.error);
    toast(fill(s.abonoAdded, { amount: money(cents), line: line.name }));
    setAbonoOpen(false);
    setAbono("");
  }
  const setAbono = setAbonoVal;

  // Fecha de pago
  const monthly = line.frequency === "monthly";
  // "Ponle fecha ›" abre la hoja con el día de pago ya en edición.
  const [payEdit, setPayEdit] = useState(!!openPay && line.frequency !== "custom");
  const [payVal, setPayVal] = useState(openPay && monthly ? String(payDayOf(line.firstPayDate) ?? "") : openPay ? line.firstPayDate ?? "" : "");
  const canPickDate = line.frequency !== "custom";
  const missing = missingPayDate({ kind: line.kind, fixed, frequency: line.frequency, firstPayDate: line.firstPayDate });
  function startPay() { setPayVal(monthly ? String(payDayOf(line.firstPayDate) ?? "") : line.firstPayDate ?? ""); setPayEdit(true); }
  async function savePay() {
    const date = monthly ? dayToDate(Number(payVal), line.year) : /^\d{4}-\d{2}-\d{2}$/.test(payVal) ? payVal : null;
    if (!date) return fail(monthly ? s.payDayInvalid : s.payDateInvalid);
    setBusy(true);
    const r = await editLine({
      lineId: line.id, name: line.name, categoryId: line.categoryId, frequency: line.frequency, amount: cellText(line.amountCents) || "0",
      firstPayDate: date, overwriteManual: false,
      // Una vez o anual se mueve entero (como EditForm); lo demás solo recalcula desde este mes, sin tocar los ya vividos.
      fromMonth: line.frequency === "once" || line.frequency === "yearly" ? 1 : month,
    });
    setBusy(false);
    if (!r.ok) return fail(r.error);
    toast(s.payDaySaved);
    setPayEdit(false);
  }

  // 12 meses
  const [open12, setOpen12] = useState(false);
  const base = twelveMonths(line, row);
  const [custom, setCustom] = useState(!monthly || !allSame(base));
  const [local, setLocal] = useState<Record<number, string>>({});
  async function commitMonth(i: number, raw: string) {
    const cents = parseMoney(raw);
    setLocal((l) => { const n = { ...l }; delete n[i]; return n; });
    if (cents === null || cents < 0) return fail(s.errAmount);
    if (cents === base[i]) return;
    setBusy(true);
    let r: { ok: true } | { ok: false; error: string } = { ok: true };
    if (custom) r = await saveCell({ lineId: line.id, month: i + 1, amount: raw });
    else if (cents === line.amountCents) {
      // Mismo monto que la línea: editLine no recalcula (nada cambió), así que se escriben los meses que difieren (a mano en la celda).
      for (let k = 0; k < 12 && r.ok; k++) if (base[k] !== cents) r = await saveCell({ lineId: line.id, month: k + 1, amount: raw });
    } else r = await editLine({ lineId: line.id, name: line.name, categoryId: line.categoryId, frequency: line.frequency, amount: raw, firstPayDate: line.firstPayDate, overwriteManual: true, fromMonth: 1 });
    setBusy(false);
    if (!r.ok) fail(r.error);
  }

  // Quitar
  const [ask, setAsk] = useState(false);
  async function remove() {
    setBusy(true);
    const r = await removeLine({ lineId: line.id });
    setBusy(false);
    if (!r.ok) return fail(r.error);
    toast(fill(s.removed, { line: line.name }));
    onClose();
  }

  const planned = plannedCents;
  const statusText = done ? fill(income ? s.receivedIn : s.paidIn, { month: mName.toLowerCase() })
    : prog && paidN > 0 ? fill(income ? s.paysIn : s.paysOut, { done: paidN, total: prog.total })
    : income ? s.pendingIncome : status === "partial" ? s.partialShort : s.pending;
  const tone = done ? css.statusDone : status === "partial" ? css.statusPartial : css.statusPending;
  const markDisabled = busy || !canEdit || planned <= 0 || (done && !undoable);

  return (
    <div className={css.stack}>
      <div className={css.stack} style={{ gap: 4 }}>
        <span className={css.when}>{monthTitle(month, year, locale)}</span>
        <div className={css.amountRow}>
          {editing ? (
            <input className={`input num ${css.amountInput}`} type="text" inputMode="decimal" autoComplete="off" autoFocus aria-label={fill(s.amountAria, { month: mName })} value={amt}
              onChange={(e) => setAmt(e.target.value)} onBlur={commitAmount} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setEditing(false); }} />
          ) : (
            <span role="status" aria-live="polite" className={`num ${css.amount}`}>{money(planned)}</span>
          )}
          {canEdit ? (
            <button type="button" className={`${css.pencil} ${editing ? css.pencilOn : ""}`} aria-label={editing ? s.saveAmount : fill(s.editAmount, { month: mName })} disabled={busy}
              onMouseDown={(e) => e.preventDefault()} onClick={() => { if (editing) void commitAmount(); else { setAmt(cellText(planned)); setEditing(true); } }}><Icon name={editing ? "tick" : "edit"} /></button>
          ) : null}
        </div>
        <span className={`${css.status} ${tone}`}>{statusText}</span>
      </div>

      {canEdit ? (
        <div className={css.actions}>
          <button type="button" className={`${css.main} ${done ? css.mainDone : ""}`} disabled={markDisabled} onClick={mark}>
            {done ? (income ? s.receivedDone : s.paidDone) : prog ? s.markAll : income ? s.markReceived : s.markPaid}
          </button>
          {prog && (!done || undoable) && payDates.length === prog.total ? (
            <ul className={css.pays} aria-label={fill(s.paysTitle, { month: mName })}>
              {payDates.map((d, i) => {
                const on = i < paidN, date = formatDate(d, locale, "day");
                return (
                  <li key={d}>
                    <button type="button" role="checkbox" aria-checked={on} className={css.payItem} disabled={busy}
                      aria-label={fill(on ? s.payItemOn : s.payItemOff, { date })} onClick={() => step(i + 1)}>
                      <span aria-hidden="true" className={`${css.payDot} ${on ? css.payDotOn : ""}`}><Icon name="tick" size={14} /></span>
                      <span className="num">{date} · {money(shares[i] ?? 0)}</span>
                      {on ? <span className="xs muted">{income ? s.received : s.paid} ✓</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {done && !undoable ? <span className="xs muted">{s.paidByTx}</span> : null}
          {!income ? <button type="button" className={css.second} aria-expanded={abonoOpen} disabled={busy || !abonoDate} title={abonoDate ? undefined : s.abonoFuture} onClick={() => { setAbonoOpen(!abonoOpen); setAbono(""); }}>{s.addAbono}</button> : null}
          {abonoOpen && !income && abonoDate ? (
            <div className={css.abono}>
              <label className="field"><span className="xs muted">{s.abonoAmount}</span>
                <input className="input num" type="text" inputMode="decimal" autoComplete="off" value={abono} onChange={(e) => setAbono(e.target.value)} /></label>
              <button type="button" className="btn btn-block" disabled={busy || !abono.trim()} onClick={saveAbono}>{busy ? s.saving : s.abonoSave}</button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className={css.payBox}>
        <div className={css.payRow}>
          <span>{payText(line, locale)}</span>
          {canEdit && canPickDate && !payEdit ? <button type="button" className={css.link} onClick={startPay}>{s.payDayEdit}</button> : null}
        </div>
        {payEdit ? (
          <div className={css.payEdit}>
            {monthly
              ? <input className="input num" type="number" min={1} max={31} inputMode="numeric" aria-label={s.payDay} value={payVal} onChange={(e) => setPayVal(e.target.value)} style={{ width: 96 }} />
              : <input className="input" type="date" aria-label={s.payDayDate} value={payVal} onChange={(e) => setPayVal(e.target.value)} />}
            <button type="button" className="btn btn-sm" disabled={busy} onClick={savePay}>{s.payDaySave}</button>
          </div>
        ) : null}
        {missing ? <p className={css.warn} role="status">{s.payDayHint}</p> : null}
      </div>

      <div className={css.divider} style={{ paddingTop: 0 }}>
        <button type="button" className={css.toggle} aria-expanded={open12} onClick={() => setOpen12(!open12)}>
          {open12 ? s.close12 : s.open12}<Icon name="chevron" style={{ transform: open12 ? "rotate(90deg)" : undefined }} />
        </button>
        {open12 ? (
          <div className={css.stack} style={{ gap: 10, paddingBottom: 4 }}>
            <p className={css.note}>{custom ? s.customNote : s.sameNote}</p>
            <div className={css.grid}>
              {base.map((v, i) => (
                <label key={i} className={`${css.cell} ${i + 1 === month ? css.cellNow : ""}`}>{monthLabel(i + 1, locale)}
                  <input className="input num" type="text" inputMode="decimal" autoComplete="off" aria-label={fill(s.monthAria, { month: monthName(i + 1, locale) })} disabled={!canEdit || busy}
                    value={local[i] ?? cellText(v)} onChange={(e) => setLocal((l) => ({ ...l, [i]: e.target.value }))} onBlur={(e) => { if (i in local) void commitMonth(i, e.target.value); }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
                </label>
              ))}
            </div>
            {monthly && canEdit ? <button type="button" className={css.second} onClick={() => setCustom(!custom)}>{custom ? s.sameBtn : s.customBtn}</button> : null}
          </div>
        ) : null}
      </div>

      {canEdit ? (
        <div className={css.divider}>
          <button type="button" className={css.row} onClick={onEdit}>{s.edit}</button>
          {ask ? (
            <div className={css.ask}>
              <span>{fill(s.removeAsk, { line: line.name })}</span>
              <div className={css.askBtns}>
                <button type="button" className={css.no} onClick={() => setAsk(false)}>{s.removeCancel}</button>
                <button type="button" className={css.yes} disabled={busy} onClick={remove}>{s.removeConfirm}</button>
              </div>
            </div>
          ) : <button type="button" className={`${css.row} ${css.danger}`} onClick={() => setAsk(true)}>{s.remove}</button>}
        </div>
      ) : null}
    </div>
  );
}

const planned0 = (c: Cents): Cents => Math.max(0, c);

function EditView({ line, row, categories, links, linkedCount, auto, month, locale, onBack, onClose }: {
  line: SheetLine; row?: CellRow; categories: Category[]; links?: LinkOptions; linkedCount: number; auto?: Parameters<typeof EditForm>[0]["auto"]; month: number; locale: Locale; onBack: () => void; onClose: () => void;
}) {
  const s = SM[locale], m = M[locale], toast = useToast();
  const [fixed, setFixed] = useState<boolean | null>((line as { fixed?: boolean | null }).fixed ?? null);
  const t = { cancel: s.cancel, saving: s.saving, errName: s.errName, errAmount: s.errAmount, errDate: s.errDate };
  return (
    <div className={css.stack}>
      <button type="button" className={css.link} onClick={onBack} style={{ alignSelf: "flex-start" }}>‹ {s.back}</button>
      <EditForm line={{ ...line, fixed }} row={row} auto={auto} categories={categories} links={links ?? NO_LINKS} hideLink={!links} linkedCount={linkedCount} defaultFrom={month} locale={locale} m={m} t={t}
        onType={(_, f) => setFixed(f)}
        onSaved={(saved) => { toast(fill(s.monthSaved, { month: saved.line.name })); onBack(); }}
        onRemoved={() => { toast(fill(s.removed, { line: line.name })); onClose(); }} />
    </div>
  );
}
