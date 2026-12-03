"use client";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fill } from "@/i18n";
import { formatMoney, monthName, monthShort, parseMoney, type MoneyFormat } from "@/lib/engine";
import { PageHeader } from "@/components/ui/basics";
import { Icon } from "@/components/ui/Icon";
import { Modal, useToast } from "@/components/ui/client";
import type { Category } from "@/server/data";
import { saveCell, setPaidCount, toggleMark } from "./actions";
import {
  buildGroups, canMarkCell, cellProgress, cellStatus, cellText, isClosedCell, needsPayDate, patchPaid, paymentsLabel, type PaidState, type Abono, type AbonoState, compactNet, extraPays, isPaid, negativeMonths, NORMAL_PAYS, parseCell, patchCell, patchMark, planHref, toPlanCells,
  type CellState, type GridGroup, type LineLite, type LinkedState, type LinkOptions, type MarkState, type MonthState, type SavedLine,
  flowFrom, flowText, missingToMark, payDateLabel, projectionWarning, type FlowMonth,
} from "./lib";
import { AddForm, EditForm, type FormText } from "./LineForms";
import { AbonoPanel, type AbonoTarget } from "./Abonos";
import { ConceptSheet } from "./ConceptSheet";
import { cellPay, type CellPay } from "@/lib/engine/registro";
import type { FixedReason } from "@/lib/engine/habito";
import type { ISODate, LineStatus } from "@/lib/engine";
import type { PlanText } from "./messages";
import css from "./plan.module.css";

type Locale = "es" | "en";
type Props = {
  year: number; curYear: number; defaultMonth: number; states: MonthState[]; canEdit: boolean; nextExists: boolean;
  /** Mes (1–12) en que empezó el plan (`planStartMonth`): los anteriores sin celdas a mano salen "Antes de empezar" y no suman. */
  startMonth: number;
  categories: Category[]; lines: LineLite[]; cells: CellState;
  /** Cómo clasifica hoy la regla automática cada línea de gasto (null = del día a día). Viene fresca del servidor en cada refresco. */
  auto: Record<string, FixedReason | null>; fmt: MoneyFormat; locale: Locale; m: PlanText; t: FormText & { close: string };
  /** Suma de movimientos unidos por línea y mes (no cambia en esta pantalla). */
  linked: LinkedState;
  /** "Pagado · a mano" por línea y mes (el mes entero o todos sus pagos). */
  marks: MarkState;
  /** Pagos por fecha: cuántos pagos van marcados cuando van a medias (1 de 3). */
  paid: PaidState;
  /** ¿Existe `plan_marks.paid_count`? Sin la migración todo se marca por mes entero. */
  perPayment: boolean;
  /** Movimientos unidos a cada línea este año: con alguno, no cambia entre ingreso y gasto. */
  linkedCount: Record<string, number>;
  /** Metas, deudas y activos para "Unir a". Se leen de las props: se refrescan al guardar. */
  links: LinkOptions;
  /** "Dar por cerrado con $X" por línea y mes (tabla `plan_closes`). */
  closes: MarkState;
  /** Abonos (movimientos unidos) por línea y mes. Se leen de las props: se refrescan después de cada abono. */
  abonos: AbonoState;
  today: ISODate;
  accounts: { id: string; name: string }[];
  /** "Cómo va {mes}" del mes en curso (solo en el año en curso): lo que quedó de "Plan vs. real". */
  summary?: React.ReactNode;
  /** Mes que se abre en el celular (`?mes=`); sin él, `defaultMonth`. */
  openMonth?: number;
};
type Commit = (e: React.FocusEvent<HTMLInputElement>) => void;
/** Marca de un mes: de `from` a `to` pagos marcados, de `total` (1 = el mes entero). */
type Mark = (lineId: string, name: string, month: number, from: number, to: number, total: number) => void;
type OpenAbono = (lineId: string, month: number) => void;
type Adding = { where: "inline" | "sheet"; cat?: string } | null;
const NO_TX: (number | null)[] = Array<null>(12).fill(null);
const NO_MARKS: boolean[] = Array<boolean>(12).fill(false);
const NO_PAID: number[] = Array<number>(12).fill(0);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const selectAll = (e: React.FocusEvent<HTMLInputElement>) => e.currentTarget.select();

/**
 * La rejilla del año. Las celdas viven aquí (no se vuelven a leer de las props): cada celda se guarda sola al salir
 * del campo, los totales se recalculan al instante y, si el guardado falla, la celda vuelve a su valor anterior.
 */
export function PlanGrid(props: Props) {
  const { year, curYear, defaultMonth, canEdit, nextExists, locale } = props;
  // Textos, formato y fondos de los meses no cambian durante la sesión: se fijan una vez para que las filas no se repinten con cada guardado.
  const [{ fmt, m, t, states }] = useState({ fmt: props.fmt, m: props.m, t: props.t, states: props.states });
  const toast = useToast();
  const [categories, setCategories] = useState(props.categories);
  const [lines, setLines] = useState(props.lines);
  const [cells, setCells] = useState(props.cells);
  const [fresh, setFresh] = useState<string[]>([]);
  const [marks, setMarks] = useState(props.marks);
  const [paid, setPaid] = useState(props.paid);
  const [closes, setCloses] = useState(props.closes);
  const [abonoAt, setAbonoAt] = useState<AbonoTarget | null>(null);
  const [adding, setAdding] = useState<Adding>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const inlineRef = useRef<HTMLElement>(null);
  const linked = props.linked;
  // La hoja del concepto guarda por su cuenta: cuando el servidor manda datos nuevos, las celdas, marcas y líneas locales se alinean con ellos.
  // Mientras haya una marca o un guardado en vuelo no se realinea (pisaría el cambio optimista); al asentarse, `pending` vuelve a 0 y se realinea.
  const [pending, setPending] = useState(0);
  const [seen, setSeen] = useState({ cells: props.cells, marks: props.marks, paid: props.paid, closes: props.closes, lines: props.lines });
  if (pending === 0 && (seen.cells !== props.cells || seen.marks !== props.marks || seen.paid !== props.paid || seen.closes !== props.closes || seen.lines !== props.lines)) {
    setSeen({ cells: props.cells, marks: props.marks, paid: props.paid, closes: props.closes, lines: props.lines });
    setCells(props.cells); setMarks(props.marks); setPaid(props.paid); setCloses(props.closes); setLines(props.lines);
  }
  const perPayment = props.perPayment;

  const startMonth = props.startMonth;
  const planCells = useMemo(() => toPlanCells(cells), [cells]);
  const flow = useMemo(() => flowFrom(lines, planCells, startMonth), [lines, planCells, startMonth]);
  const months = flow.months, annual = flow.total;
  const groups = useMemo(() => buildGroups(categories, lines, cells, flow.counted), [categories, lines, cells, flow.counted]);
  // Columnas "Antes de empezar": array estable (solo cambia cuando cambia cuáles son) para no repintar todas las filas.
  const beforeKey = months.map((x, i) => (!x.counted && i + 1 < startMonth ? "1" : "0")).join("");
  const before = useMemo(() => beforeKey.split("").map((x) => x === "1"), [beforeKey]);
  const countedN = months.filter((x) => x.counted).length;
  const fromName = startMonth > 1 ? (locale === "es" ? monthName(startMonth, locale).toLowerCase() : monthName(startMonth, locale)) : "";
  const rowIndex = useMemo(() => new Map(groups.flatMap((g) => g.rows).map((r, i) => [r.line.id, i])), [groups]);
  const neg = negativeMonths(months);

  const commit = useCallback<Commit>(async (e) => {
    const el = e.currentTarget;
    const lineId = el.dataset.line ?? "", month = Number(el.dataset.month), prev = Number(el.dataset.v), prevManual = el.dataset.m === "1";
    const raw = el.value, next = parseCell(raw, parseMoney);
    if (next === null) { el.value = cellText(prev); toast(m.grid.invalid); return; }
    if (next === prev) { el.value = cellText(prev); return; }
    setCells((c) => patchCell(c, lineId, month, next, true));
    setPending((n) => n + 1);
    const r = await saveCell({ lineId, month, amount: raw }).finally(() => setPending((n) => n - 1));
    if (r.ok) return;
    // Solo se devuelve si nadie la cambió otra vez mientras se guardaba
    setCells((c) => (c[lineId]?.a[month - 1] === next ? patchCell(c, lineId, month, prev, prevManual) : c));
    toast(r.error);
  }, [toast, m]);
  const openEdit = useCallback((id: string) => setEditing(id), []);

  /**
   * "Pendiente" ↔ "Pagado · a mano", desde la celda del mes. Mismo dato que el Detalle del mes.
   * Pagos por fecha: un semanal o quincenal pasa de `from` a `to` pagos marcados (todos = el mes entero).
   */
  const mark = useCallback<Mark>(async (lineId, name, month, from, to, total) => {
    const show = (done: number, t: number) => {
      setMarks((x) => patchMark(x, lineId, month, done > 0 && done >= t));
      setPaid((x) => patchPaid(x, lineId, month, done > 0 && done < t ? done : 0));
    };
    show(to, total);
    setPending((n) => n + 1);
    const r = await (total > 1 ? setPaidCount({ lineId, month, n: to, atLeast: to > from }) : toggleMark({ lineId, month, paid: to > 0 })).finally(() => setPending((n) => n - 1));
    if (!r.ok) { show(from, total); toast(r.error); return; }
    const res = r.data ?? { done: to, total };
    if (res.done !== to || res.total !== total) show(res.done, res.total);
    const line = lines.find((l) => l.id === lineId);
    const step = res.done > 0 && res.done < res.total;
    toast(step ? fill(line?.kind === "income" ? m.mobile.steppedIn : m.mobile.stepped, { name, done: res.done, total: res.total }) : fill(res.done > 0 ? m.mes.marked : m.mes.unmarked, { name }), r.points);
  }, [toast, m, lines]);
  /** Toda línea de gasto puede marcarse pagada desde su celda del mes (aprobado por Jonathan el 25 nov 2026). */
  const markable = useCallback((l: LineLite) => canEdit && l.kind === "expense", [canEdit]);
  const openAbono = useCallback<OpenAbono>((lineId, month) => setAbonoAt({ lineId, month }), []);
  // Un abono es un movimiento unido: quita la marca "Pagado · a mano" de ese mes (en el servidor y aquí).
  const onAbonoAdded = useCallback((lineId: string, month: number) => { setMarks((x) => patchMark(x, lineId, month, false)); setPaid((x) => patchPaid(x, lineId, month, 0)); }, []);
  const onClosed = useCallback((lineId: string, month: number, on: boolean) => setCloses((x) => patchMark(x, lineId, month, on)), []);

  function onKey(e: React.KeyboardEvent<HTMLTableElement>) {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || el.dataset.r === undefined) return;
    const len = el.value.length, start = el.selectionStart ?? 0, end = el.selectionEnd ?? 0, whole = start === 0 && end === len;
    let r = Number(el.dataset.r), c = Number(el.dataset.month);
    if (e.key === "Enter" || e.key === "ArrowDown") r++;
    else if (e.key === "ArrowUp") r--;
    else if (e.key === "ArrowRight" && (whole || start === len)) c++;
    else if (e.key === "ArrowLeft" && (whole || end === 0)) c--;
    else if (e.key === "Escape") { el.value = cellText(Number(el.dataset.v)); el.select(); return; }
    else return;
    const next = e.currentTarget.querySelector<HTMLInputElement>(`input[data-r="${r}"][data-month="${c}"]`);
    if (next) { e.preventDefault(); next.focus(); }
    else if (e.key === "Enter") el.blur();
  }

  function merge(saved: SavedLine) {
    setLines((ls) => (ls.some((l) => l.id === saved.line.id) ? ls.map((l) => (l.id === saved.line.id ? saved.line : l)) : [...ls, saved.line]));
    setCells((c) => ({ ...c, [saved.line.id]: saved.row }));
  }
  function onAdded(saved: SavedLine, points?: number) {
    merge(saved);
    setFresh((f) => [...f, saved.line.id]);
    setAdding(null);
    toast(fill(m.add.added, { name: saved.line.name, total: formatMoney(saved.row.a.reduce((a, b) => a + b, 0), fmt) }), points);
  }
  function onSaved(saved: SavedLine, kept: number) {
    merge(saved);
    setEditing(null);
    toast(kept === 0 ? m.edit.saved : kept === 1 ? m.edit.savedKeptOne : fill(m.edit.savedKept, { n: kept }));
  }
  function onType(lineId: string, fixed: boolean | null) {
    setLines((ls) => ls.map((l) => (l.id === lineId ? { ...l, fixed } : l)));
    toast(fill(m.type.saved, { type: fixed === null ? m.type.auto : fixed ? m.type.fixed : m.type.flex }));
  }
  function onRemoved(line: LineLite) {
    setLines((ls) => ls.filter((l) => l.id !== line.id));
    setCells((c) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== line.id)));
    setEditing(null);
    toast(fill(m.edit.removed, { name: line.name }));
  }
  const where = (): "inline" | "sheet" => (window.matchMedia("(max-width: 899px)").matches ? "sheet" : "inline");
  const openAdd = () => setAdding((a) => (a ? null : { where: where() }));
  const addIn = useCallback((cat: string) => setAdding({ where: where(), cat }), []);
  // En escritorio el formulario se abre arriba de la rejilla: se lleva la vista hasta él para que el clic no parezca muerto.
  useEffect(() => {
    if (adding?.where !== "inline" || !inlineRef.current) return;
    inlineRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    inlineRef.current.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
  }, [adding]);
  const onCategory = (c: Category) => setCategories((cs) => [...cs, c]);
  const editLine = editing ? lines.find((l) => l.id === editing) : undefined;
  const addProps = { year, defaultMonth, categories, links: props.links, fmt, locale, m, t, onCancel: () => setAdding(null), onAdded, onCategory, initialCat: adding?.cat };
  const showPast = canEdit && (year < curYear || (year === curYear && defaultMonth > 1));
  const rowProps = { states, before, fresh, canEdit, fmt, locale, m, onCommit: commit, onEdit: openEdit, onMark: mark, markable, linked, marks, paid, perPayment, closes, abonos: props.abonos, onAbono: openAbono, onAddIn: addIn, toast };
  const abonoLine = abonoAt ? lines.find((l) => l.id === abonoAt.lineId) : undefined;
  const money = (v: number) => formatMoney(v, fmt);

  return (
    <>
      <PageHeader title={fill(m.title, { year })} eyebrow={<>
        <span className={`${css.yearNav} only-desktop`}>
          {year > curYear - 1 ? <Link href={planHref(year - 1, curYear)}>{fill(m.prevYear, { year: year - 1 })}</Link> : null}
          {year < curYear + 1 ? <Link href={planHref(year + 1, curYear)}>{fill(m.nextYear, { year: year + 1 })}</Link> : null}
        </span>
      </>}>
        {canEdit ? <Link href="/asistente" className="btn btn-secondary only-desktop">{m.assistant}</Link> : null}
        {canEdit && year === curYear && !nextExists ? <Link href={planHref(year + 1, curYear)} className="btn btn-secondary only-desktop">{fill(m.duplicate, { year: year + 1 })}</Link> : null}
        {canEdit ? (
          <button type="button" className="btn only-desktop" aria-expanded={adding?.where === "inline"} onClick={openAdd}>{m.addLine}</button>
        ) : null}
      </PageHeader>

      {props.summary}

      {adding?.where === "inline" ? (
        <section ref={inlineRef} className="form-open only-desktop" aria-label={m.add.title} style={{ padding: "26px 28px", scrollMarginTop: 16 }}>
          <AddForm key={adding.cat ?? ""} {...addProps} selMonth={defaultMonth} />
        </section>
      ) : null}
      <Modal open={adding?.where === "sheet"} onClose={() => setAdding(null)} title={m.add.titleShort} labelClose={t.close}>
        {adding?.where === "sheet" ? <AddForm key={adding.cat ?? ""} {...addProps} selMonth={defaultMonth} sheet /> : null}
      </Modal>

      <section aria-label={m.totals.aria} className={`${css.totals} only-desktop`}>
        <div className={`${css.total} ${css.totalLead}`}><span>{fromName ? fill(m.totals.incomeFrom, { month: fromName }) : m.totals.income}</span><span className="num big">{money(annual.income)}</span></div>
        <div className={css.total}><span>{fromName ? fill(m.totals.expenseFrom, { month: fromName }) : m.totals.expense}</span><span className="num big">{money(annual.expense)}</span></div>
        <div className={css.total}><span>{fromName ? fill(m.totals.netFrom, { month: fromName }) : annual.net < 0 ? m.totals.netNeg : m.totals.net}</span><span className={`num big ${annual.net < 0 ? css.warn : ""}`}>{flowText(annual.net, money)}</span></div>
        <div className={css.total}><span>{m.totals.negMonths}</span><span className={`num big ${neg > 0 ? css.warn : ""}`}>{fill(m.totals.ofMonths, { n: neg, total: countedN })}</span></div>
      </section>

      <div className={`${css.legend} only-desktop`}>
        <span><i aria-hidden="true" className={css.past} />{m.legend.past}</span>
        <span><i aria-hidden="true" className={css.current} style={{ outline: "1.5px solid var(--tinta)" }} />{m.legend.current}</span>
        <span><i aria-hidden="true" className={css.future} />{m.legend.planned}</span>
        {startMonth > 1 ? <span><i aria-hidden="true" className={css.before} />{m.grid.before}</span> : null}
        <span className={css.hint}>{canEdit ? m.legend.hint : m.legend.readOnly}</span>
      </div>
      {startMonth > 1 ? <p className={`small muted only-desktop ${css.pastNote}`}>{fill(m.grid.beforeInfo, { month: fromName })}</p> : null}
      {showPast ? <p className={`small muted only-desktop ${css.pastNote}`}>{m.pastOptional}</p> : null}

      <section className={`${css.gridCard} only-desktop`}>
        <div className="table-scroll">
          <table className={css.table} aria-label={fill(m.grid.aria, { year })} onKeyDown={onKey}>
            <thead>
              <tr>
                <th scope="col">{m.grid.concept}</th>
                {MONTHS.map((x) => (
                  <th key={x} scope="col" className={`${css[states[x - 1]]} ${before[x - 1] ? css.before : ""}`} aria-current={states[x - 1] === "current" ? "date" : undefined}>
                    {monthShort(x, locale)}{states[x - 1] === "current" ? " •" : ""}
                    {before[x - 1] ? <span className={css.beforeTag}>{m.grid.before}</span> : null}
                  </th>
                ))}
                <th scope="col">{m.grid.total}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <GroupRows key={g.category.id} g={g} rowIndex={rowIndex} {...rowProps} />
              ))}
            </tbody>
            <tfoot>
              <tr className={css.in}><th scope="row">{m.grid.in}</th>{months.map((x, i) => <td key={i} className={`num ${before[i] ? css.before : ""}`}>{before[i] ? "—" : money(x.income)}</td>)}<td className="num">{money(annual.income)}</td></tr>
              <tr className={css.out}><th scope="row">{m.grid.out}</th>{months.map((x, i) => <td key={i} className={`num ${before[i] ? css.before : ""}`}>{before[i] ? "—" : money(x.expense)}</td>)}<td className="num">{money(annual.expense)}</td></tr>
              <tr className={css.net}>
                <th scope="row">{m.grid.net}</th>
                {months.map((x, i) => <td key={i} className={before[i] ? css.before : undefined}>{before[i] ? <span className="num">—</span> : <span className={`num ${css.netPill} ${x.net < 0 ? css.short : ""}`}>{flowText(x.net, money)}</span>}</td>)}
                <td className={`num ${annual.net < 0 ? css.warn : ""}`}>{flowText(annual.net, money)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <div className="only-mobile">
        <MobileViews groups={groups} months={months} yearNet={annual.net} before={before} fromName={fromName} startMonth={startMonth} showPast={showPast} year={year} curYear={curYear} defaultMonth={defaultMonth} openMonth={props.openMonth ?? defaultMonth} canEdit={canEdit} fmt={fmt} locale={locale} m={m}
          fresh={fresh} categories={categories} linked={linked} marks={marks} paid={paid} perPayment={perPayment} closes={closes} abonos={props.abonos} onMark={mark} onAddIn={addIn} links={props.links} linkedCount={props.linkedCount} auto={props.auto} today={props.today} />
      </div>

      <Modal open={!!abonoLine} onClose={() => setAbonoAt(null)} title={abonoLine && abonoAt ? fill(m.abono.title, { line: abonoLine.name, month: monthName(abonoAt.month, locale) }) : ""} labelClose={t.close}>
        {abonoLine && abonoAt ? (
          <AbonoPanel key={`${abonoAt.lineId}:${abonoAt.month}`} line={abonoLine} month={abonoAt.month} year={year}
            plannedCents={cells[abonoLine.id]?.a[abonoAt.month - 1] ?? 0} linkedCents={linked[abonoLine.id]?.[abonoAt.month - 1] ?? null}
            abonos={props.abonos[abonoLine.id]?.[abonoAt.month - 1] ?? []} closed={closes[abonoLine.id]?.[abonoAt.month - 1] ?? false}
            canEdit={canEdit && abonoLine.kind === "expense"} accounts={props.accounts} today={props.today} fmt={fmt} locale={locale} m={m} saving={t.saving}
            onAdded={onAbonoAdded} onClosed={onClosed} />
        ) : null}
      </Modal>

      <Modal open={!!editLine} onClose={() => setEditing(null)} title={m.edit.title} labelClose={t.close}>
        {editLine ? (
          <EditForm key={editLine.id} line={editLine} row={cells[editLine.id]} auto={props.auto[editLine.id]} onType={onType} categories={categories} defaultFrom={defaultMonth} locale={locale} m={m} t={t}
            links={props.links} linkedCount={props.linkedCount[editLine.id] ?? 0}
            onSaved={onSaved} onRemoved={() => onRemoved(editLine)} />
        ) : null}
      </Modal>
    </>
  );
}

type RowsProps = {
  states: MonthState[]; before: boolean[]; fresh: string[]; canEdit: boolean; fmt: MoneyFormat; locale: Locale; m: PlanText; onCommit: Commit; onEdit: (id: string) => void;
  onMark: Mark; markable: (l: LineLite) => boolean; linked: LinkedState; marks: MarkState; onAddIn: (cat: string) => void; toast: (text: string) => void;
  closes: MarkState; abonos: AbonoState; onAbono: OpenAbono; paid: PaidState; perPayment: boolean;
};

function GroupRows({ g, rowIndex, ...p }: RowsProps & { g: GridGroup; rowIndex: Map<string, number> }) {
  return (
    <>
      <tr className={css.group}>
        <th scope="rowgroup">
          <span className={css.groupName}>
            <span aria-hidden="true" className={css.dot} style={{ background: g.category.color }} />{g.category.name}
            {p.canEdit ? <AddInButton name={g.category.name} m={p.m} onClick={() => p.onAddIn(g.category.id)} /> : null}
          </span>
        </th>
        {g.totals.map((v, i) => <td key={i} className="num">{v === 0 ? "—" : formatMoney(v, p.fmt)}</td>)}
        <td className="num">{formatMoney(g.total, p.fmt)}</td>
      </tr>
      {g.rows.map((r) => (
        <LineRow key={r.line.id} line={r.line} amounts={r.amounts} manual={r.manual} total={r.total} r={rowIndex.get(r.line.id) ?? 0} isNew={p.fresh.includes(r.line.id)}
          states={p.states} before={p.before} canEdit={p.canEdit} fmt={p.fmt} locale={p.locale} m={p.m} onCommit={p.onCommit} onEdit={p.onEdit}
          tx={p.linked[r.line.id] ?? NO_TX} marked={p.marks[r.line.id] ?? NO_MARKS} paid={p.paid[r.line.id] ?? NO_PAID} perPayment={p.perPayment} closed={p.closes[r.line.id] ?? NO_MARKS} counts={countsOf(p.abonos[r.line.id])} onAbono={p.onAbono}
          markable={p.markable(r.line)} onMark={p.onMark} toast={p.toast} />
      ))}
    </>
  );
}

/** "+" en el título de cada categoría: abre el formulario de nueva línea con esa categoría elegida. */
function AddInButton({ name, m, onClick }: { name: string; m: PlanText; onClick: () => void }) {
  return (
    <button type="button" className={css.addIn} aria-label={fill(m.grid.addInAria, { group: name })} title={fill(m.grid.addInTitle, { group: name })} onClick={onClick}>
      <Icon name="plus" size={14} />
    </button>
  );
}

/** `prog`: pagos marcados a mano del mes (total 1 = se marca el mes entero). */
type CellInfo = { status: LineStatus; toggle: boolean; extra: number | null; pay: CellPay; closed: boolean; count: number; prog: { done: number; total: number } };
const NO_COUNTS: number[] = Array<number>(12).fill(0);
const countsOf = (rows: Abono[][] | undefined): number[] => (rows ? rows.map((r) => r.length) : NO_COUNTS);
/** Estado de cada mes de una línea: pagado, parcial (cuánto lleva), cerrado, si se puede marcar a mano y si cae un pago de más. */
function cellInfo(line: LineLite, amounts: number[], manual: boolean[], tx: (number | null)[], marked: boolean[], canEdit: boolean, closed: boolean[] = NO_MARKS, counts: number[] = NO_COUNTS, paid: number[] = NO_PAID, perPayment = false): CellInfo[] {
  const extra = extraPays(line, { a: amounts, m: manual });
  return amounts.map((v, i) => {
    const prog = cellProgress(line, i + 1, marked[i], paid[i] ?? 0, perPayment);
    const status = cellStatus(v, tx[i], marked[i], closed[i], prog);
    return { status, toggle: canMarkCell(line.kind, canEdit, v, status), extra: extra[i], pay: cellPay(v, tx[i]), closed: isClosedCell(v, tx[i], closed[i]), count: counts[i] ?? 0, prog };
  });
}
/** ¿Lleva algunos pagos marcados, no todos? (Solo semanal/quincenal con la migración de pagos por fecha.) */
const stepping = (c: CellInfo) => c.status === "pending" && c.prog.total > 1 && c.prog.done > 0;
/** Lo que hace un toque en la marca: con varios pagos marca el siguiente; completo (o un solo pago) alterna el mes entero. */
const nextMark = (c: CellInfo): number => (c.status === "paid_manual" ? 0 : c.prog.total > 1 ? Math.min(c.prog.total, c.prog.done + 1) : 1);
const fromMark = (c: CellInfo): number => (c.status === "paid_manual" ? c.prog.total : c.prog.done);

/**
 * Cuánto va pagado una celda de gasto con abonos: "faltan $600" con una barra (parcial), "Cerrado", "Pagado" o "+$300".
 * El texto completo ("$1,400 de $2,000 · faltan $600") va en el título y en el lector de pantalla; en el teléfono se ve entero.
 * Al tocarlo se abren los abonos (lista, quitar, registrar, dar por cerrado).
 */
function PayStatus({ line, month, info, m, fmt, locale, onAbono, big }: { line: LineLite; month: number; info: CellInfo; m: PlanText; fmt: MoneyFormat; locale: Locale; onAbono: OpenAbono; big?: boolean }) {
  const a = m.abono, money = (c: number) => formatMoney(c, fmt), p = info.pay;
  const full = info.closed ? fill(a.closedWith, { amount: money(p.paidCents) })
    : info.status === "over" ? fill(a.overBy, { amount: money(p.overCents) })
    : info.status === "partial" ? `${fill(a.of, { paid: money(p.paidCents), planned: money(p.plannedCents) })} · ${fill(a.missing, { amount: money(p.missingCents) })}`
    : m.grid.paid;
  const short = info.closed ? a.closedShort : info.status === "over" ? `+${money(p.overCents)}` : info.status === "partial" ? fill(a.short, { amount: money(p.missingCents) }) : m.grid.paid;
  const done = info.status !== "partial";
  return (
    <button type="button" className={`${css.payBtn} ${big ? css.payBig : ""} ${done ? css.payDone : ""}`} title={full}
      aria-label={`${full}. ${fill(a.open, { line: line.name, month: monthName(month, locale) })}`} onClick={() => onAbono(line.id, month)}>
      <span className={css.payTxt}>{done ? <Icon name="tick" size={big ? 13 : 10} /> : null}{big ? full : short}</span>
      {info.status === "partial" ? <span aria-hidden="true" className={css.payBar}><span style={{ width: `${Math.round(p.pct * 100)}%` }} /></span> : null}
    </button>
  );
}
/** "+ Abono": registrar un pago parcial (o el pago completo) de una línea de gasto ese mes. */
function AbonoBtn({ line, month, m, locale, onAbono, big, className = "" }: { line: LineLite; month: number; m: PlanText; locale: Locale; onAbono: OpenAbono; big?: boolean; className?: string }) {
  return (
    <button type="button" className={big ? `${css.tap} ${css.tapAct} ${className}` : `${css.markBtn} ${className}`} aria-label={fill(m.abono.addAria, { line: line.name, month: monthName(month, locale) })} title={m.abono.form}
      onClick={() => onAbono(line.id, month)}>
      <Icon name="plus" size={big ? 13 : 10} />{big ? m.abono.add : null}
    </button>
  );
}
/** ¿La celda muestra su avance de abonos? Solo gastos con movimientos unidos ese mes. */
const showsPay = (line: LineLite, c: CellInfo) => line.kind === "expense" && c.count > 0 && c.status !== "none";
const cellTone = (st: LineStatus) => (isPaid(st) ? css.paidCell : st === "partial" ? css.partialCell : "");

/** "5 pagos": se explica al pasar el mouse (title) y al tocarlo (aviso), y el lector de pantalla lo lee completo. */
function ExtraTag({ line, n, month, m, locale, toast, big }: { line: LineLite; n: number; month: number; m: PlanText; locale: Locale; toast: (t: string) => void; big?: boolean }) {
  const f = line.frequency === "fortnightly" ? "fortnightly" : "weekly";
  const why = fill(m.grid.extraWhy[line.kind][f], { n, normal: NORMAL_PAYS[f] });
  return (
    <button type="button" className={`${css.extraTag} ${big ? css.extraBig : ""}`} title={why} aria-label={fill(m.grid.extraAria, { n, month: monthName(month, locale), why })} onClick={() => toast(why)}>
      {fill(m.grid.extra, { n })}
    </button>
  );
}

/** Marcar o deshacer "Pagado · a mano"; si lo pagó un movimiento, solo dice "Pagado". */
function PaidControl({ line, month, info, m, locale, onMark, big, className = "" }: { line: LineLite; month: number; info: CellInfo; m: PlanText; locale: Locale; onMark: Mark; big?: boolean; className?: string }) {
  const { status } = info, monthLabel = monthName(month, locale), inc = line.kind === "income";
  if (info.toggle) {
    const on = status === "paid_manual", step = stepping(info), p = info.prog;
    const label = step || (!on && p.total > 1)
      ? fill(inc ? m.mobile.markNextIn : m.mobile.markNext, { name: `${line.name}, ${monthLabel}`, done: p.done, total: p.total })
      : fill(on ? (inc ? m.grid.undoIn : m.grid.undo) : inc ? m.grid.markIn : m.grid.mark, { line: line.name, month: monthLabel });
    return (
      <button type="button" className={`${css.markBtn} ${big ? css.markBig : ""} ${className}`} aria-pressed={on ? true : step ? "mixed" : false} aria-label={label} title={on ? m.mes.hintUndo : inc ? m.mes.hintMarkIn : m.mes.hintMark}
        onClick={() => onMark(line.id, line.name, month, fromMark(info), nextMark(info), p.total)}>
        <Icon name="tick" size={big ? 14 : 11} />{on ? (inc ? m.grid.received : m.grid.paid) : step ? <span className={css.stepTag}>{fill(m.mobile.gridStep, { done: p.done, total: p.total })}</span> : big ? (inc ? m.grid.markShortIn : m.grid.markShort) : null}
      </button>
    );
  }
  if (isPaid(status)) return <span className={css.paidTag} title={inc ? m.grid.receivedTx : m.grid.paidTx}><Icon name="tick" size={big ? 14 : 11} />{inc ? m.grid.received : status === "over" ? m.grid.over : m.grid.paid}</span>;
  if (status === "partial") return <span className={css.partialTag}>{m.grid.partial}</span>;
  return null;
}

/** Una fila de 12 celdas. Solo se repinta la fila que cambió (las demás conservan sus arreglos). */
const LineRow = memo(function LineRow({ line, amounts, manual, total, r, isNew, states, before, canEdit, fmt, locale, m, onCommit, onEdit, tx, marked, paid, perPayment, closed, counts, onAbono, markable, onMark, toast }: Omit<RowsProps, "fresh" | "linked" | "marks" | "markable" | "onAddIn" | "closes" | "abonos" | "paid"> & {
  line: LineLite; amounts: number[]; manual: boolean[]; total: number; r: number; isNew: boolean; tx: (number | null)[]; marked: boolean[]; paid: number[]; markable: boolean; closed: boolean[]; counts: number[];
}) {
  const tag = <>{isNew ? <span className={css.newTag}>{m.grid.newTag}</span> : null}{line.passive ? <span className={css.passiveTag}>{m.grid.passiveTag}</span> : null}</>;
  const info = cellInfo(line, amounts, manual, tx, marked, canEdit, closed, counts, paid, perPayment);
  return (
    <tr className={`${css.line} ${isNew ? css.fresh : ""}`}>
      <th scope="row">
        {canEdit
          ? <button type="button" className={css.lineBtn} title={fill(m.grid.editLine, { name: line.name })} onClick={() => onEdit(line.id)}><span>{line.name}</span>{tag}<Icon name="edit" size={13} /></button>
          : <>{line.name}{tag}</>}
      </th>
      {amounts.map((v, i) => {
        const c = info[i], paidish = isPaid(c.status) || c.status === "partial", pay = showsPay(line, c);
        // Pendiente y marcable: el ✓ y "+ Abono" aparecen al pasar el mouse o al enfocar la celda (no llenan la tabla de botones).
        // Con pagos marcados a medias ("2/3") la marca queda siempre a la vista.
        const reveal = c.toggle && c.status !== "paid_manual" && !stepping(c);
        return (
          <td key={i} className={`${css[states[i]]} ${before[i] ? css.before : ""} ${cellTone(c.status)} ${reveal ? css.markable : ""}`} title={before[i] ? m.grid.before : undefined}>
            {canEdit ? (
              <input key={v} className={`${css.cell} num`} type="text" inputMode="decimal" autoComplete="off" aria-label={fill(m.grid.cellAria, { line: line.name, month: monthName(i + 1, locale) })}
                defaultValue={cellText(v)} data-line={line.id} data-month={i + 1} data-r={r} data-v={v} data-m={manual[i] ? 1 : 0} onBlur={onCommit} onFocus={selectAll} />
            ) : <span className={`${css.cell} num`}>{cellText(v) || "—"}</span>}
            {reveal ? (
              <span className={css.reveal}>
                <PaidControl line={line} month={i + 1} info={c} m={m} locale={locale} onMark={onMark} />
                {markable ? <AbonoBtn line={line} month={i + 1} m={m} locale={locale} onAbono={onAbono} /> : null}
              </span>
            ) : null}
            {(c.toggle && !reveal) || paidish || c.extra ? (
              <div className={css.foot}>
                {reveal ? null : pay ? <PayStatus line={line} month={i + 1} info={c} m={m} fmt={fmt} locale={locale} onAbono={onAbono} /> : <PaidControl line={line} month={i + 1} info={c} m={m} locale={locale} onMark={onMark} />}
                {markable && c.toggle && !reveal ? <AbonoBtn line={line} month={i + 1} m={m} locale={locale} onAbono={onAbono} /> : null}
                {c.extra ? <ExtraTag line={line} n={c.extra} month={i + 1} m={m} locale={locale} toast={toast} /> : null}
              </div>
            ) : null}
          </td>
        );
      })}
      <td className="num">{formatMoney(total, fmt)}</td>
    </tr>
  );
});

type MobileProps = {
  groups: GridGroup[]; months: FlowMonth[]; yearNet: number; before: boolean[]; fromName: string; startMonth: number; showPast: boolean; year: number; curYear: number; defaultMonth: number; openMonth: number;
  canEdit: boolean; fmt: MoneyFormat; locale: Locale; m: PlanText; fresh: string[]; categories: Category[];
  linked: LinkedState; marks: MarkState; paid: PaidState; perPayment: boolean; closes: MarkState; abonos: AbonoState; onMark: Mark; onAddIn: (cat: string) => void;
  links: LinkOptions; linkedCount: Record<string, number>; auto: Record<string, FixedReason | null>; today: ISODate;
};
type MRow = { line: LineLite; amounts: number[]; manual: boolean[]; total: number };

/** Móvil: una sola pantalla, el mes. Resumen arriba, aviso de proyección y los conceptos con un círculo para marcar. */
function MobileViews({ groups, months, yearNet, before, fromName, startMonth, showPast, year, curYear, defaultMonth, openMonth, canEdit, fmt, locale, m, fresh, categories, linked, marks, paid, perPayment, closes, abonos, onMark, onAddIn, links, linkedCount, auto, today }: MobileProps) {
  const [sel, setSel] = useState(openMonth);
  const [openId, setOpenId] = useState<string | null>(null);
  // "Ponle fecha ›" abre la hoja directo en el día de pago.
  const [payFocus, setPayFocus] = useState(false);
  const [info, setInfo] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!info) return;
    const away = (e: Event) => { if (!infoRef.current?.contains(e.target as Node)) setInfo(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setInfo(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [info]);
  const infoParts = [startMonth > 1 ? fill(m.grid.beforeInfo, { month: fromName }) : null, showPast ? m.pastOptional : null].filter((x): x is string => !!x);
  const t = m.mobile, money = (v: number) => formatMoney(v, fmt);
  const filled = groups.filter((g) => g.rows.length > 0);
  const infoOf = (r: MRow) => cellInfo(r.line, r.amounts, r.manual, linked[r.line.id] ?? NO_TX, marks[r.line.id] ?? NO_MARKS, canEdit, closes[r.line.id] ?? NO_MARKS, countsOf(abonos[r.line.id]), paid[r.line.id] ?? NO_PAID, perPayment)[sel - 1];
  const x = months[sel - 1];
  const isBefore = before[sel - 1];

  // Lo que falta marcar: pagos del mes que siguen pendientes (o con abono a medias).
  let missing = 0, due = 0, done = 0;
  for (const g of filled) for (const r of g.rows) {
    if (r.line.kind !== "expense" || r.amounts[sel - 1] <= 0) continue;
    const c = infoOf(r);
    due++;
    if (c.status === "pending" || c.status === "partial") missing += missingToMark(r.amounts[sel - 1], c.status, c.pay.missingCents, c.prog); else done++;
  }
  const warn = useMemo(() => projectionWarning(months, year, curYear, defaultMonth), [months, year, curYear, defaultMonth]);
  const monthLow = (n: number) => (locale === "es" ? monthName(n, locale).toLowerCase() : monthName(n, locale));

  const open = openId ? filled.flatMap((g) => g.rows).find((r) => r.line.id === openId) : undefined;

  const row = (r: MRow) => {
    const c = infoOf(r), line = r.line, inc = line.kind === "income", amount = r.amounts[sel - 1];
    const done = isPaid(c.status), part = c.status === "partial", step = stepping(c), multi = c.prog.total > 1 && !done && !part;
    const label = multi
      ? fill(inc ? t.markNextIn : t.markNext, { name: line.name, done: c.prog.done, total: c.prog.total })
      : fill(c.toggle && c.status === "paid_manual" ? (inc ? t.unmarkIn : t.unmark) : inc ? t.markIn : t.mark, { name: line.name });
    const sub = done ? (inc ? t.received : t.paid) : part ? fill(t.partialSub, { paid: money(c.pay.paidCents), missing: money(c.pay.missingCents) })
      : step ? paymentsLabel(line.kind, c.prog, amount, money, { income: t.paysIn, expense: t.paysOut }) : null;
    const dateSub = payDateLabel(line, year, sel, locale, t);
    const setDate = canEdit && needsPayDate(line, amount, dateSub !== null, done || part || step);
    const tap = () => { if (c.toggle) onMark(line.id, line.name, sel, fromMark(c), nextMark(c), c.prog.total); else setOpenId(line.id); };
    return (
      <div key={line.id} className={`${css.mRow} ${cellTone(c.status)}`}>
        <button type="button" role="checkbox" aria-checked={part || step ? "mixed" : done} aria-label={done && !c.toggle ? fill(t.paidBy, { name: line.name }) : label}
          disabled={!canEdit || (done && !c.toggle) || (!c.toggle && !part)} className={css.mCheck} onClick={tap}>
          {multi ? <span className={css.cRing}><Ring done={c.prog.done} total={c.prog.total} /></span>
            : <span className={done ? css.cDone : part ? css.cPart : ""}><Icon name="tick" size={16} /></span>}
        </button>
        <button type="button" className={css.mMain} aria-label={fill(t.open, { name: line.name })} onClick={() => { setPayFocus(setDate); setOpenId(line.id); }}>
          <span className={css.mName}>
            <span>{line.name}{fresh.includes(line.id) ? <> <span className={css.mTag}>{t.newTag}</span></> : null}{line.passive ? <> <span className={css.mTag}>{m.grid.passiveTag}</span></> : null}</span>
            {sub ? <span className={`num ${css.mSub} ${part ? css.subPart : step ? "" : css.subDone}`}>{sub}</span>
              : dateSub ? <span className={`num ${css.mSub}`}>{dateSub}</span>
              : setDate ? <span className={`${css.mSub} ${css.subSet}`}>{t.setDate}</span> : null}
          </span>
          <span className={`num ${css.mAmt} ${inc ? css.inc : ""}`}>{inc ? "+" : ""}{money(amount)}<span aria-hidden="true">›</span></span>
        </button>
      </div>
    );
  };

  return (
    <div className={css.mobile}>
      <section aria-label={t.months} className={`dark-block ${css.yearBlock}`}>
        <div className={css.cardYear}>
          {year > curYear - 1 ? <Link href={planHref(year - 1, curYear)} aria-label={fill(t.yearGo, { year: year - 1 })}>‹</Link> : <span aria-hidden="true" />}
          <strong className="num">{year}</strong>
          {year < curYear + 1 ? <Link href={planHref(year + 1, curYear)} aria-label={fill(t.yearGo, { year: year + 1 })}>›</Link> : <span aria-hidden="true" />}
        </div>
        <div className={css.cardFlow}>
          <span ref={infoRef} className={css.cardLabel}>
            {fromName ? fill(t.yearNetFrom, { month: fromName }) : t.yearNet}
            {infoParts.length > 0 ? (
              <>
                <button type="button" className={css.infoBtn} aria-label={t.info} aria-expanded={info} aria-controls="plan-info" onClick={() => setInfo((v) => !v)}>i</button>
                {info ? <span id="plan-info" role="note" className={css.infoPop}>{infoParts.map((x) => <span key={x}>{x}</span>)}</span> : null}
              </>
            ) : null}
          </span>
          <span className="num" style={{ fontSize: 22, fontWeight: 600 }}>{flowText(yearNet, money)}</span>
        </div>
        <div className={css.monthsGrid}>
          {months.map((mo, i) => (
            <button key={i} type="button" className={`${css.monthBtn} ${before[i] ? css.beforeMonth : ""}`} aria-pressed={sel === i + 1} aria-label={`${monthName(i + 1, locale)} ${year}${year === curYear && i + 1 === defaultMonth ? `, ${t.currentMonth}` : ""}`} aria-current={year === curYear && i + 1 === defaultMonth ? "date" : undefined} onClick={() => setSel(i + 1)}>
              {year === curYear && i + 1 === defaultMonth ? <i aria-hidden="true" className={css.todayDot} /> : null}
              <span>{monthShort(i + 1, locale)}</span><span className={`num ${mo.counted && mo.net < 0 ? css.shortMonth : ""}`}>{mo.counted ? compactNet(mo.net) : "—"}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-label={t.summary} className={css.summary}>
        <h2 className={css.sumTitle} role="status" aria-live="polite">{fill(t.monthIs, { month: monthName(sel, locale), year })}</h2>
        <div className={css.sumNums}>
          <div><span>{t.in}</span><span className={`num big ${css.pos}`}>{isBefore ? "—" : money(x.income)}</span></div>
          <div><span>{t.out}</span><span className="num big">{isBefore ? "—" : money(x.expense)}</span></div>
          <div><span>{t.flow}</span><span className="num big">{isBefore ? "—" : flowText(x.net, money)}</span></div>
        </div>
        <div role="status" aria-live="polite" className={`${css.sumMissing} ${missing > 0 ? "" : css.sumDone}`}>
          <span>{missing > 0 ? fill(t.missing, { amount: money(missing) }) : t.allMarked}</span>
          {due > 0 ? <span className={`num small`}>{fill(t.progress, { done, total: due })}</span> : null}
        </div>
      </section>

      {warn ? (
        <button type="button" className={css.warnBox} aria-label={`${fill(t.warn, { month: monthLow(warn.month), amount: money(warn.missingCents) })} ${t.warnTail}. ${fill(t.warnGo, { month: monthLow(warn.month) })}`} onClick={() => setSel(warn.month)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17.5v.01" /></svg>
          <span><strong>{fill(t.warn, { month: monthLow(warn.month), amount: money(warn.missingCents) })}</strong> {t.warnTail}</span>
        </button>
      ) : null}

      {isBefore ? <p className={`small muted ${css.beforeNote}`}><strong>{m.grid.before}.</strong> {fill(m.grid.beforeHint, { month: fromName })}</p> : null}

      {filled.map((g) => (
        <section key={g.category.id} className={css.mGroup}>
          <h3>
            <span><span aria-hidden="true" className={css.dot} style={{ background: g.category.color }} />{g.category.name}</span>
            <span className={css.mGroupEnd}>
              <span className="num">{money(g.totals[sel - 1])}</span>
              {canEdit ? <AddInButton name={g.category.name} m={m} onClick={() => onAddIn(g.category.id)} /> : null}
            </span>
          </h3>
          {g.rows.map(row)}
        </section>
      ))}

      <p className={css.mHint}>{t.hint}</p>

      {open ? (
        <ConceptSheet open onClose={() => { setOpenId(null); setPayFocus(false); }} line={open.line} month={sel} year={year} today={today} plannedCents={open.amounts[sel - 1]} status={infoOf(open).status}
          progress={infoOf(open).prog} startPay={payFocus}
          canEdit={canEdit} categories={categories} locale={locale} fmt={fmt}
          row={{ a: open.amounts, m: open.manual }} links={links} linkedCount={linkedCount[open.line.id] ?? 0} auto={auto[open.line.id]} />
      ) : null}
    </div>
  );
}

/** Círculo de un concepto con varios pagos en el mes: N arcos, verdes los pagos ya marcados (pagos por fecha). */
function Ring({ done, total }: { done: number; total: number }) {
  const r = 12, c = 2 * Math.PI * r, gap = total > 1 ? 3 : 0, seg = c / total - gap;
  return (
    <svg className={css.ring} width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <circle key={i} cx="14" cy="14" r={r} className={i < done ? css.arcOn : css.arcOff} strokeDasharray={`${seg} ${c - seg}`}
          strokeDashoffset={-(i * (c / total) + gap / 2)} transform="rotate(-90 14 14)" />
      ))}
    </svg>
  );
}
