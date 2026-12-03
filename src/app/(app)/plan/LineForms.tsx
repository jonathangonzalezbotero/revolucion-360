"use client";
import { useId, useState } from "react";
import { fill } from "@/i18n";
import { formatDate, formatMoney, monthName, monthShort, parseMoney, parts, weekdayName, type Frequency, type MoneyFormat } from "@/lib/engine";
import { ConfirmButton, Segmented, useToast } from "@/components/ui/client";
import type { FixedReason } from "@/lib/engine/habito";
import type { Category, CategoryKind } from "@/server/data";
import { addCategory, addLine, editLine, removeLine, setLineType } from "./actions";
import {
  cellText, currentLink, firstWeekday, inRange, lineShape, linkTarget, manualCount, sideOf,
  type CellRow, type LineLite, type LinkOptions, type LinkTarget, type NewFrequency, type NewMode, type SavedLine,
} from "./lib";
import type { PlanText } from "./messages";
import { SM, dayToDate, payDateRequired } from "./sheet-messages";
import css from "./plan.module.css";

export type FormText = { cancel: string; saving: string; errName: string; errAmount: string; errDate: string };
type Locale = "es" | "en";
const MODES: NewMode[] = ["once", "range", "all"];
const FREQS: NewFrequency[] = ["monthly", "fortnightly", "weekly"];
const KINDS: CategoryKind[] = ["expense", "income", "debt", "saving", "goal"];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Línea nueva: en escritorio va abierta sobre la rejilla; en móvil, dentro de la hoja inferior (`sheet`). */
export function AddForm({ year, defaultMonth, selMonth, categories, links, initialCat, fmt, locale, m, t, sheet, onCancel, onAdded, onCategory }: {
  year: number; defaultMonth: number; selMonth: number; categories: Category[]; links: LinkOptions;
  /** "+ Agregar línea" al final de una categoría: el formulario abre con esa categoría ya elegida. */
  initialCat?: string;
  fmt: MoneyFormat; locale: Locale; m: PlanText; t: FormText; sheet?: boolean;
  onCancel: () => void; onAdded: (saved: SavedLine, points?: number) => void; onCategory: (c: Category) => void;
}) {
  const a = m.add, id = useId(), toast = useToast();
  const [name, setName] = useState("");
  const [catId, setCatIdRaw] = useState(categories.some((c) => c.id === initialCat) ? initialCat! : categories[0]?.id ?? "");
  const [link, setLink] = useState("");
  const [passive, setPassive] = useState(false);
  const setCatId = (v: string) => { setCatIdRaw(v); setLink(""); };
  const [mode, setMode] = useState<NewMode>("all");
  const [from, setFrom] = useState(defaultMonth);
  const [to, setTo] = useState(12);
  const [freq, setFreq] = useState<NewFrequency>("monthly");
  const [amount, setAmount] = useState("");
  const [date, setDateRaw] = useState(firstWeekday(year));
  const [dateTouched, setDateTouched] = useState(false);
  const setDate = (v: string) => { setDateRaw(v); setDateTouched(true); };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<CategoryKind>("expense");

  const amountCents = Math.max(0, parseMoney(amount) ?? 0);
  const form = { mode, from, to, frequency: freq, firstPayDate: date || null };
  const months = lineShape({ ...form, amountCents }, year).months;
  const pays = lineShape({ ...form, amountCents: 1 }, year).months;
  const total = months.reduce((x, y) => x + y, 0);
  const group = categories.find((c) => c.id === catId);
  const target = linkTarget(group?.kind);
  const incomeSide = group ? sideOf(group.kind) === "income" : false;
  const pick = (kind: (c: Category) => boolean) => categories.find(kind)?.id ?? catId;
  const presets = [
    { label: a.presets.extra, apply: () => { setName(a.presetNames.extra); setCatId(pick((c) => c.kind === "income")); setMode("once"); setFrom(12); setTo(12); setFreq("monthly"); } },
    { label: a.presets.debt, apply: () => { setName(a.presetNames.debt); setCatId(pick((c) => c.kind === "debt")); setMode("range"); setFrom(11); setTo(12); setFreq("monthly"); } },
    { label: a.presets.rent, apply: () => { setName(a.presetNames.rent); setCatId(categories.find((c) => c.isBasic)?.id ?? pick((c) => c.kind === "expense")); setMode("all"); setFrom(1); setTo(12); setFreq("weekly"); } },
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError(t.errName);
    if (amountCents <= 0) return setError(t.errAmount);
    if (freq !== "monthly" && !date) return setError(t.errDate);
    setBusy(true);
    const r = await addLine({ year, categoryId: catId, name, mode, from, to, frequency: freq, amount, firstPayDate: date || null, link: target ? link : undefined, passive: incomeSide ? passive : undefined });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    // Mensual: `lineShape` no guarda fecha, así que el día de pago que eligió se guarda en una segunda llamada.
    if (freq === "monthly" && mode === "all" && dateTouched && date) {
      // Mensual: la fecha se guarda en enero del año (payDatesInMonth no cuenta los meses anteriores a la fecha).
      const r2 = await editLine({ lineId: r.data.line.id, name: r.data.line.name, categoryId: r.data.line.categoryId, frequency: "monthly", amount: amount, firstPayDate: dayToDate(parts(date).d, year), overwriteManual: false, fromMonth: 1 });
      if (r2.ok) return onAdded({ line: r2.data.line, row: r2.data.row }, r.points);
      toast(r2.error || SM[locale].errGeneric);
    }
    onAdded(r.data, r.points);
  }
  async function createCategory() {
    setBusy(true);
    const r = await addCategory({ name: catName, kind: catKind });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onCategory(r.data);
    setCatId(r.data.id);
    setCatOpen(false);
    setCatName("");
    setError("");
  }

  const monthSelect = (label: string, value: number, set: (v: number) => void, key: string) => (
    <div className="field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <select id={`${id}-${key}`} className="select" value={value} onChange={(e) => set(Number(e.target.value))}>
        {MONTHS.map((x) => <option key={x} value={x}>{monthName(x, locale)}</option>)}
      </select>
    </div>
  );
  const qName = (
    <div className={css.q}>
      <label htmlFor={`${id}-name`}>{sheet ? a.nameShort : a.name}</label>
      <input id={`${id}-name`} className="input" type="text" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={sheet ? a.namePhShort : a.namePh} style={sheet ? undefined : { height: 48 }} />
    </div>
  );
  const qWhere = (
    <div className={css.q}>
      <span className={css.ql} id={`${id}-cat`}>{sheet ? a.whereShort : a.where}</span>
      <div role="radiogroup" aria-labelledby={`${id}-cat`} className={css.chips}>
        {categories.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === catId} className={css.chip} onClick={() => setCatId(c.id)}><i aria-hidden="true" style={{ background: c.color }} />{c.name}</button>
        ))}
        <button type="button" className={`${css.chip} ${css.chipNew}`} aria-expanded={catOpen} onClick={() => setCatOpen(!catOpen)}>{a.newCat}</button>
      </div>
      {catOpen ? (
        <div className={css.catForm}>
          <div className="field"><label htmlFor={`${id}-cn`}>{m.cat.name}</label><input id={`${id}-cn`} className="input" type="text" maxLength={40} value={catName} onChange={(e) => setCatName(e.target.value)}
            onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); if (catName.trim() && !busy) void createCategory(); }} /></div>
          <div className="field"><label htmlFor={`${id}-ck`}>{m.cat.kind}</label>
            <select id={`${id}-ck`} className="select" value={catKind} onChange={(e) => setCatKind(e.target.value as CategoryKind)}>{KINDS.map((k) => <option key={k} value={k}>{m.cat.kinds[k]}</option>)}</select>
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy || !catName.trim()} onClick={createCategory}>{m.cat.create}</button>
        </div>
      ) : null}
      {target ? <LinkField id={`${id}-link`} target={target} value={link} onChange={setLink} options={links} m={m} /> : null}
    </div>
  );
  const qWhen = (
    <div className={css.q}>
      <span className={css.ql} id={`${id}-when`}>{a.when}</span>
      <div role="radiogroup" aria-labelledby={`${id}-when`} className={css.seg3}>
        {MODES.map((x) => <button key={x} type="button" role="radio" aria-checked={x === mode} onClick={() => setMode(x)}>{(sheet ? a.modesShort : a.modes)[x]}</button>)}
      </div>
      {mode !== "all" ? (
        <div className={css.pair}>
          {monthSelect(mode === "once" ? a.month : a.from, from, setFrom, "from")}
          {mode === "range" ? monthSelect(a.to, to, setTo, "to") : null}
        </div>
      ) : null}
    </div>
  );
  const qFreq = (
    <div className={css.q}>
      <span className={css.ql} id={`${id}-freq`}>{sheet ? a.freqShort : a.freq}</span>
      <div role="radiogroup" aria-labelledby={`${id}-freq`} className={css.seg3}>
        {FREQS.map((x) => <button key={x} type="button" role="radio" aria-checked={x === freq} onClick={() => setFreq(x)}>{(sheet ? a.freqsShort : a.freqs)[x]}</button>)}
      </div>
    </div>
  );
  // Mensual en un rango o un solo mes queda como "custom": no tiene un día fijo que guardar.
  const noDay = freq === "monthly" && mode !== "all";
  const qDay = noDay ? null : (
    <div className={css.q}>
      <label htmlFor={`${id}-date`}>{SM[locale].payQuestion}</label>
      <input id={`${id}-date`} className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <span className="hint">{freq !== "monthly" ? (sheet || !date ? a.firstPayHintShort : fill(a.firstPayHint, { day: `${weekdayName(date, locale)} ${formatDate(date, locale, "day")}` })) : SM[locale].payOptionalHint}</span>
    </div>
  );
  const qAmount = (
    <div className={css.q}>
      <label htmlFor={`${id}-amt`}>{sheet ? a.amountShort[freq] : fill(a.amount, { per: a.per[freq] })}</label>
      <input id={`${id}-amt`} className={`input num ${css.amount}`} type="text" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={a.amountPh} />
      {incomeSide ? <PassiveField id={`${id}-pas`} checked={passive} onChange={setPassive} label={a.passive} /> : null}
    </div>
  );
  const preview = sheet ? (
    <div className={css.sum}>
      <span className="small">{amountCents ? fill(a.inMonth, { amount: formatMoney(months[selMonth - 1], fmt), month: monthName(selMonth, locale).toLowerCase() }) : a.typeAmount}</span>
      <strong className="num">{formatMoney(total, fmt)} <span className="xs">{a.inYear}</span></strong>
    </div>
  ) : (
    <div className={css.preview}>
      <div className={css.previewHead}>
        <strong>{a.preview}</strong>
        <span className="muted"><strong style={{ color: "var(--tinta)" }}>{name.trim() || a.newLine}</strong> {fill(a.previewIn, { group: group?.name ?? "" })} <strong className="num" style={{ color: "var(--tinta)" }}>{amountCents ? formatMoney(total, fmt) : "—"}</strong></span>
      </div>
      <div aria-hidden="true" className={css.previewCells}>
        {MONTHS.map((x) => {
          const on = inRange(form, x);
          const text = !on ? "—" : amountCents ? formatMoney(months[x - 1], fmt) : freq === "monthly" ? a.unknown : pays[x - 1] === 1 ? a.payOne : fill(a.pays, { n: pays[x - 1] });
          return <div key={x} className={on ? css.on : undefined}><span>{monthShort(x, locale)}</span><span className="num">{text}</span></div>;
        })}
      </div>
    </div>
  );
  const buttons = sheet
    ? <button type="submit" className="btn btn-block" disabled={busy} style={{ minHeight: 52, fontSize: 15 }}>{busy ? t.saving : a.submit}</button>
    : (
      <div className={css.actions}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>{t.cancel}</button>
        <button type="submit" className="btn" disabled={busy}>{busy ? t.saving : a.submit}</button>
      </div>
    );
  const presetRow = (
    <div className={css.presets}>
      {sheet ? null : <span className="xs muted" style={{ fontWeight: 500 }}>{a.examples}</span>}
      {presets.map((p) => <button key={p.label} type="button" className={css.preset} onClick={p.apply}>{p.label}</button>)}
    </div>
  );
  const alert = error ? <p className="error" role="alert">{error}</p> : null;

  if (sheet) return (
    <form onSubmit={submit} className={`stack ${css.sheet}`} style={{ gap: 16 }} noValidate>
      {presetRow}{qName}{qDay}{qWhere}{qWhen}{qFreq}{qAmount}{preview}{alert}{buttons}
    </form>
  );
  return (
    <form onSubmit={submit} className="stack" style={{ gap: 22 }} noValidate>
      <div className={css.addHead}>
        <div className="stack" style={{ gap: 4 }}><h2 style={{ fontSize: 20 }}>{a.title}</h2><span className="small muted">{a.sub}</span></div>
        {presetRow}
      </div>
      <div className={css.addCols}><div>{qName}{qDay}{qWhere}</div><div>{qWhen}{qFreq}{qAmount}</div></div>
      {preview}{alert}{buttons}
    </form>
  );
}

const EDIT_FREQS: Frequency[] = ["monthly", "fortnightly", "weekly", "yearly", "once"];

/** Editar una línea: los meses editados a mano se conservan, salvo que se pida "aplicar a todos los meses". */
export function EditForm({ line, row, auto, categories, links, hideLink, linkedCount, defaultFrom, locale, m, t, onSaved, onRemoved, onType }: {
  line: LineLite; row: CellRow | undefined; auto: FixedReason | null | undefined; categories: Category[]; links: LinkOptions;
  /** Sin opciones de "Unir a" (la hoja del concepto no las recibe): no se muestra el campo ni se envía, así el vínculo actual no se toca. */
  hideLink?: boolean;
  /** Movimientos unidos a la línea este año: con alguno no pasa de gasto a ingreso ni al revés (el servidor lo vuelve a revisar). */
  linkedCount: number;
  defaultFrom: number; locale: Locale; m: PlanText; t: FormText;
  onSaved: (saved: SavedLine, kept: number) => void; onRemoved: () => void; onType: (lineId: string, fixed: boolean | null) => void;
}) {
  const e = m.edit, id = useId();
  const [name, setName] = useState(line.name);
  const [catId, setCatIdRaw] = useState(line.categoryId);
  const [link, setLink] = useState(() => currentLink(line, linkTarget(categories.find((c) => c.id === line.categoryId)?.kind), links));
  const setCatId = (v: string) => { setCatIdRaw(v); setLink(currentLink(line, linkTarget(categories.find((c) => c.id === v)?.kind), links)); };
  const [freq, setFreq] = useState<Frequency>(line.frequency);
  const [amount, setAmount] = useState(cellText(line.amountCents));
  const [date, setDate] = useState(line.firstPayDate ?? "");
  // Un pago único o anual se mueve entero: si solo se recalculara desde hoy, cambiarle la fecha dejaría el monto viejo en su mes anterior.
  const [from, setFrom] = useState(line.frequency === "once" || line.frequency === "yearly" ? 1 : defaultFrom);
  const [applyAll, setApplyAll] = useState(false);
  const [passive, setPassive] = useState(line.passive === true);
  const [fixedNow, setFixedNow] = useState<boolean | null>(line.fixed ?? null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const category = categories.find((c) => c.id === catId);
  const target = hideLink ? null : linkTarget(category?.kind);
  const side = category ? sideOf(category.kind) : line.kind;
  const locked = linkedCount > 0;
  // Gasto fijo: el día de pago es obligatorio (si no, no aparece en Hoy). Variable o ingreso: opcional.
  const dayRequired = freq !== "custom" && payDateRequired(side, fixedNow);
  const bySide = (k: "income" | "expense") => categories.filter((c) => sideOf(c.kind) === k);
  const freqs = line.frequency === "custom" ? [...EDIT_FREQS, "custom" as const] : EDIT_FREQS;
  const amountCents = parseMoney(amount);
  // La fecha solo se exige al cambiar de frecuencia: una línea semanal sin fecha se puede renombrar tal cual.
  const needsDate = freq !== line.frequency && (freq === "once" || freq === "weekly" || freq === "fortnightly");
  // Mensual: el día se guarda en enero del año de la línea (si no, los meses anteriores a la fecha quedarían en cero).
  const saveDate = freq === "monthly" && date ? dayToDate(parts(date).d, line.year) ?? date : date || null;
  const recalc = freq !== "custom" && (freq !== line.frequency || amountCents !== line.amountCents || saveDate !== line.firstPayDate);
  const kept = recalc ? manualCount(row, from) : 0;

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!name.trim()) return setError(t.errName);
    if (freq !== "custom" && (amountCents === null || amountCents < 0)) return setError(t.errAmount);
    if (freq !== "custom" && needsDate && !date) return setError(t.errDate);
    if (dayRequired && !date) return setError(SM[locale].payRequired);
    setBusy(true);
    const r = await editLine({ lineId: line.id, name, categoryId: catId, frequency: freq, amount, firstPayDate: saveDate, overwriteManual: applyAll && kept > 0, fromMonth: from, link: target ? link : undefined, passive: side === "income" ? passive : undefined });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSaved({ line: r.data.line, row: r.data.row }, r.data.keptManual);
  }
  async function remove() {
    const r = await removeLine({ lineId: line.id });
    if (!r.ok) return setError(r.error);
    onRemoved();
  }

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 14 }} noValidate>
      <div className="field"><label htmlFor={`${id}-n`}>{e.name}</label><input id={`${id}-n`} className="input" type="text" maxLength={80} value={name} onChange={(x) => setName(x.target.value)} /></div>
      {freq === "custom" ? null : (
        <div className="field"><label htmlFor={`${id}-d`}>{SM[locale].payQuestion}{dayRequired ? " *" : ""}</label>
          <input id={`${id}-d`} className="input" type="date" value={date} onChange={(x) => setDate(x.target.value)} aria-required={dayRequired} aria-describedby={`${id}-dh`} />
          <span id={`${id}-dh`} className="hint">{dayRequired ? SM[locale].payFixedHint : SM[locale].payOptionalHint}</span>
        </div>
      )}
      <div className="field"><label htmlFor={`${id}-c`}>{e.category}</label>
        <select id={`${id}-c`} className="select" value={catId} onChange={(x) => setCatId(x.target.value)} aria-describedby={locked || side !== line.kind ? `${id}-side` : undefined}>
          {(["expense", "income"] as const).map((k) => (
            <optgroup key={k} label={e.sides[k]}>
              {bySide(k).map((c) => <option key={c.id} value={c.id} disabled={locked && k !== line.kind}>{c.name}</option>)}
            </optgroup>
          ))}
        </select>
        {locked ? <span id={`${id}-side`} className="hint">{linkedCount === 1 ? e.sideLockedOne : fill(e.sideLocked, { n: linkedCount })}</span>
          : side !== line.kind ? <span id={`${id}-side`} className="hint" role="status">{side === "income" ? e.sideToIncome : e.sideToExpense}</span> : null}
      </div>
      {target ? <LinkField id={`${id}-link`} target={target} value={link} onChange={setLink} options={links} m={m} /> : null}
      <div className="field"><label htmlFor={`${id}-f`}>{e.frequency}</label>
        <select id={`${id}-f`} className="select" value={freq} onChange={(x) => setFreq(x.target.value as Frequency)}>{freqs.map((f) => <option key={f} value={f}>{e.freqs[f]}</option>)}</select>
      </div>
      {freq === "custom" ? <p className="small muted">{e.customHint}</p> : (
        <div className={css.pair}>
          <div className="field"><label htmlFor={`${id}-a`}>{e.amount}</label><input id={`${id}-a`} className="input input-money" type="text" inputMode="decimal" autoComplete="off" value={amount} onChange={(x) => setAmount(x.target.value)} placeholder={m.add.amountPh} /></div>
        </div>
      )}
      {recalc ? (
        <div className="field"><label htmlFor={`${id}-from`}>{e.from}</label>
          <select id={`${id}-from`} className="select" value={from} onChange={(x) => setFrom(Number(x.target.value))}>{MONTHS.map((x) => <option key={x} value={x}>{monthName(x, locale)}</option>)}</select>
        </div>
      ) : null}
      {side === "income" ? <PassiveField id={`${id}-p`} checked={passive} onChange={setPassive} label={m.add.passive} /> : null}
      {line.kind === "expense" && side === "expense" ? <TypeField line={line} auto={auto} m={m} onType={(i, f) => { setFixedNow(f); onType(i, f); }} onError={setError} /> : null}
      {kept > 0 ? (
        <div className={css.notice} role="status">
          <span>{kept === 1 ? e.manualOne : fill(e.manual, { n: kept })}</span>
          <label className={css.check}><input type="checkbox" checked={applyAll} onChange={(x) => setApplyAll(x.target.checked)} /><span>{e.applyAll}<small>{e.applyAllHint}</small></span></label>
        </div>
      ) : null}
      {error ? <p className="error" role="alert">{error}</p> : null}
      <button type="submit" className="btn btn-block" disabled={busy}>{busy ? t.saving : e.save}</button>
      <div className="row-between wrap" style={{ borderTop: "1px solid var(--linea-2)", paddingTop: 12 }}>
        <span className="xs muted" style={{ flex: "1 1 180px" }}>{e.removeHint}</span>
        <ConfirmButton onConfirm={remove} label={e.remove} confirmLabel={e.removeConfirm} />
      </div>
    </form>
  );
}

/** Interruptor "Ingreso pasivo": solo se muestra en líneas de ingreso. */
function PassiveField({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label htmlFor={id} className={css.check}><input id={id} type="checkbox" role="switch" checked={checked} onChange={(x) => onChange(x.target.checked)} /><span>{label}</span></label>
  );
}

type LineType = "auto" | "fixed" | "flex";
const toType = (fixed: boolean | null | undefined): LineType => (fixed === true ? "fixed" : fixed === false ? "flex" : "auto");
const fromType = (v: LineType): boolean | null => (v === "auto" ? null : v === "fixed");

/**
 * "Tipo de gasto" de una línea de gasto. Se guarda al tocarlo (no espera "Guardar cambios"): solo decide si la línea
 * cuenta en "Disponible del mes". En Automático explica cómo la clasifica hoy la regla (`auto`, calculado en el servidor);
 * si aún no hay dato (línea recién creada), solo dice que lo decidimos por ti.
 */
function TypeField({ line, auto, m, onType, onError }: {
  line: LineLite; auto: FixedReason | null | undefined; m: PlanText; onType: (lineId: string, fixed: boolean | null) => void; onError: (e: string) => void;
}) {
  const ty = m.type;
  const [value, setValue] = useState<LineType>(toType(line.fixed));
  const [busy, setBusy] = useState(false);
  async function change(v: LineType) {
    if (busy || v === value) return;
    const prev = value;
    setValue(v);
    setBusy(true);
    const r = await setLineType({ lineId: line.id, fixed: fromType(v) });
    setBusy(false);
    if (!r.ok) { setValue(prev); return onError(r.error); }
    onError("");
    onType(line.id, fromType(v));
  }
  const hint = value === "fixed" ? ty.fixedHint : value === "flex" ? ty.flexHint
    : auto === undefined ? ty.autoHint : auto === null ? ty.autoFlex : fill(ty.autoFixed, { reason: ty.reasons[auto] });
  return (
    <div className="field" aria-busy={busy}>
      <span className="label">{ty.label}</span>
      <Segmented label={ty.label} value={value} onChange={change}
        options={[{ value: "auto", label: ty.auto }, { value: "fixed", label: ty.fixed }, { value: "flex", label: ty.flex }]} />
      <span className="hint" aria-live="polite">{hint}</span>
    </div>
  );
}

/**
 * "Unir a": la meta, la deuda o el activo de Inversiones al que va esta línea, o crear uno nuevo con su nombre.
 * Las cumplidas, saldadas o de jubilación (el super vive solo en Inversiones) solo aparecen si ya es la elegida.
 */
function LinkField({ id, target, value, onChange, options, m }: { id: string; target: LinkTarget; value: string; onChange: (v: string) => void; options: LinkOptions; m: PlanText }) {
  const l = m.link;
  const list = target === "goal" ? options.goals : target === "debt" ? options.debts : options.assets;
  const shown = list.filter((o) => !o.off || o.id === value);
  return (
    <div className="field">
      <label htmlFor={id}>{l.label}</label>
      <select id={id} className="select" value={value} onChange={(x) => onChange(x.target.value)} aria-describedby={`${id}-h`}>
        <option value="">{l.none}</option>
        {shown.length ? <optgroup label={l.groups[target]}>{shown.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</optgroup> : null}
        <option value="new">{l.create}</option>
      </select>
      <span id={`${id}-h`} className="hint">{shown.length === 0 && value === "" ? l.empty[target] : l.hints[target]}</span>
    </div>
  );
}
