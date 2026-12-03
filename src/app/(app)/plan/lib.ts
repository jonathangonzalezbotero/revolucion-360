// Cálculos propios del Plan anual y del Detalle del mes. Funciones puras (sirven en el servidor, en el cliente y en las pruebas).
import {
  cellMap, cellOf, iso, isoWeekday, markablePayments, monthShort, lineMonthStatus, monthAmounts, paidShareCents, payDatesInMonth, paymentShares,
  type Cents, type Frequency, type ISODate, type LineStatus, type PlanCell, type PlanLine,
} from "@/lib/engine";
import type { Category, CategoryKind } from "@/server/data";

export type LineLite = Pick<PlanLine, "id" | "name" | "kind" | "categoryId" | "year" | "frequency" | "amountCents" | "firstPayDate" | "debtId" | "goalId"> & {
  /** "Tipo de gasto" (`plan_lines.fixed`): null o sin dato = automático, true = fijo, false = del día a día. */
  fixed?: boolean | null;
  /** Ingreso pasivo (`plan_lines.passive`): arriendos, dividendos. Solo tiene sentido en ingresos. */
  passive?: boolean;
};
/** Los 12 meses de una línea: montos y cuáles se editaron a mano (índice 0 = enero). */
export type CellRow = { a: Cents[]; m: boolean[] };
export type CellState = Record<string, CellRow>;
export type SavedLine = { line: LineLite; row: CellRow };

// ───────── Año y meses ─────────
export type MonthState = "past" | "current" | "future";
/** Fondo de cada columna: meses pasados, mes actual y meses por venir, según el año que se mira. */
export function monthState(viewYear: number, month: number, curYear: number, curMonth: number): MonthState {
  if (viewYear !== curYear) return viewYear < curYear ? "past" : "future";
  return month < curMonth ? "past" : month === curMonth ? "current" : "future";
}

/** `?anio=`: solo el año en curso, el anterior y el siguiente. Cualquier otra cosa cae en el año en curso. */
export function clampYear(raw: string | string[] | undefined, curYear: number): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && Math.abs(n - curYear) <= 1 ? n : curYear;
}
export const planHref = (year: number, curYear: number) => (year === curYear ? "/plan" : `/plan?anio=${year}`);
/** Un mes del Plan anual (en el celular abre ese mes). Reemplaza al viejo "Plan vs. real" (/plan/mes/N), que se quitó el 3 dic 2026. */
export const monthHref = (year: number, month: number, curYear: number) => `/plan?mes=${month}${year === curYear ? "" : `&anio=${year}`}`;
/** `?mes=` del Plan anual: 1–12, o null. */
export function clampMonth(raw: string | string[] | undefined): number | null {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
}

/** Mes anterior (−1) o siguiente (+1), cruzando de año. null si se sale de los años que se pueden ver. */
export function adjacentMonth(year: number, month: number, delta: -1 | 1, curYear: number): { year: number; month: number } | null {
  const total = year * 12 + (month - 1) + delta;
  const y = Math.floor(total / 12), m = (total % 12) + 1;
  return Math.abs(y - curYear) <= 1 ? { year: y, month: m } : null;
}

// ───────── Celdas ─────────
export function toCellState(lines: Pick<PlanLine, "id">[], cells: PlanCell[]): CellState {
  const map = cellMap(cells);
  const manual = new Set(cells.filter((c) => c.manual).map((c) => `${c.lineId}:${c.month}`));
  const out: CellState = {};
  for (const l of lines) out[l.id] = {
    a: Array.from({ length: 12 }, (_, i) => cellOf(map, l.id, i + 1)),
    m: Array.from({ length: 12 }, (_, i) => manual.has(`${l.id}:${i + 1}`)),
  };
  return out;
}
export function toPlanCells(state: CellState): PlanCell[] {
  return Object.entries(state).flatMap(([lineId, r]) => r.a.map((amountCents, i) => ({ lineId, month: i + 1, amountCents, manual: r.m[i] })));
}
/** Cambia una celda sin tocar las demás filas (las filas que no cambian conservan su identidad). */
export function patchCell(state: CellState, lineId: string, month: number, amountCents: Cents, manual: boolean): CellState {
  const row = state[lineId];
  if (!row) return state;
  const a = row.a.slice(), m = row.m.slice();
  a[month - 1] = amountCents;
  m[month - 1] = manual;
  return { ...state, [lineId]: { a, m } };
}
/** Lo que se escribe en una celda: sin separador de miles y vacío si es 0. */
export const cellText = (cents: Cents): string => (cents === 0 ? "" : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2));
/** Texto de una celda → centavos. Vacío es 0; un negativo queda en 0 (igual que `setCell`); null si no es un monto. */
export function parseCell(text: string, parse: (t: string) => Cents | null): Cents | null {
  if (!text.trim()) return 0;
  const v = parse(text);
  return v === null ? null : Math.max(0, v);
}
/** Celdas editadas a mano de una línea desde un mes (las que se conservan al cambiar la línea). */
export const manualCount = (row: CellRow | undefined, fromMonth = 1): number => (row ? row.m.filter((x, i) => x && i + 1 >= fromMonth).length : 0);

// ───────── Rejilla agrupada por categoría ─────────
export type GridRow = { line: LineLite; amounts: Cents[]; manual: boolean[]; total: Cents };
export type GridGroup = { category: Category; rows: GridRow[]; totals: Cents[]; total: Cents };
const ZERO = (): Cents[] => Array<Cents>(12).fill(0);
const add = (xs: Cents[]): Cents => xs.reduce((a, b) => a + b, 0);

/** Suma solo los meses que cuentan (`counted[i]`); sin `counted`, los 12. */
const sumCounted = (xs: Cents[], counted?: boolean[]): Cents => (counted ? xs.reduce((a, v, i) => (counted[i] ? a + v : a), 0) : add(xs));

/** `counted`: qué meses suman al total de la fila y del grupo (los meses "Antes de empezar" no suman). Las celdas se muestran igual. */
export function buildGroups(categories: Category[], lines: LineLite[], state: CellState, counted?: boolean[]): GridGroup[] {
  return categories.map((category) => {
    const rows = lines.filter((l) => l.categoryId === category.id).map((line): GridRow => {
      const r = state[line.id] ?? { a: ZERO(), m: Array<boolean>(12).fill(false) };
      return { line, amounts: r.a, manual: r.m, total: sumCounted(r.a, counted) };
    });
    const totals = ZERO();
    for (const r of rows) r.amounts.forEach((v, i) => { totals[i] += v; });
    return { category, rows, totals, total: sumCounted(totals, counted) };
  });
}
export const negativeMonths = (months: { net: Cents; counted?: boolean }[]): number => months.filter((x) => x.counted !== false && x.net < 0).length;

// ───────── Meses antes de empezar ─────────
/**
 * Mes (1–12) en que la persona empezó su plan: el mes de `plan_years.created_at` en SU zona horaria, si el año del plan es ese año;
 * si no (otro año, sin dato o fecha rota), enero. Una zona horaria inválida cae en UTC.
 */
export function planStartMonth(createdAtIso: string | null | undefined, year: number, tz: string): number {
  if (!createdAtIso) return 1;
  const d = new Date(createdAtIso);
  if (Number.isNaN(d.getTime())) return 1;
  const parts = (zone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "numeric" }).formatToParts(d);
  let ps: Intl.DateTimeFormatPart[];
  try { ps = parts(tz || "UTC"); } catch { ps = parts("UTC"); }
  const num = (t: string) => Number(ps.find((p) => p.type === t)?.value);
  return num("year") === year ? Math.min(12, Math.max(1, num("month"))) : 1;
}

export type FlowTotals = { income: Cents; expense: Cents; net: Cents };
export type FlowMonth = FlowTotals & { counted: boolean };
/**
 * Flujo de caja del año desde el mes de inicio. Un mes cuenta si es el de inicio o posterior, o si tiene al menos una celda
 * escrita a mano (`manual`). Los demás se calculan igual (para mostrarlos en gris) pero NO suman a `total`.
 * `startMonth` = 1 → el año completo. /flujo usa esta misma función.
 */
export function flowFrom(lines: Pick<PlanLine, "id" | "kind">[], cells: PlanCell[], startMonth: number): { months: FlowMonth[]; total: FlowTotals; counted: boolean[]; startMonth: number } {
  const ids = new Set(lines.map((l) => l.id));
  const manualMonths = new Set(cells.filter((c) => c.manual && ids.has(c.lineId)).map((c) => c.month));
  const map = cellMap(cells);
  const months: FlowMonth[] = Array.from({ length: 12 }, (_, i) => {
    let income = 0, expense = 0;
    for (const l of lines) {
      const v = cellOf(map, l.id, i + 1);
      if (l.kind === "income") income += v; else expense += v;
    }
    return { income, expense, net: income - expense, counted: i + 1 >= startMonth || manualMonths.has(i + 1) };
  });
  const total = months.reduce<FlowTotals>((a, x) => (x.counted ? { income: a.income + x.income, expense: a.expense + x.expense, net: a.net + x.net } : a), { income: 0, expense: 0, net: 0 });
  return { months, total, counted: months.map((x) => x.counted), startMonth };
}
/** ¿El mes se muestra "Antes de empezar"? Es anterior al inicio y no tiene nada escrito a mano. */
export const isBeforeStart = (month: number, startMonth: number, counted: boolean[]): boolean => month < startMonth && !counted[month - 1];

/**
 * ¿Se puede marcar a mano una celda? Gastos ("Pagado") e ingresos ("Recibido") por igual: hay algo planeado, nadie lo cubrió con un
 * movimiento y la persona puede editar. Es el mismo mecanismo (`plan_marks`) para los dos lados.
 */
export const canMarkCell = (_kind: "income" | "expense", canEdit: boolean, plannedCents: Cents, status: LineStatus): boolean => canEdit && canToggle(plannedCents, status);

/** `passive` solo se guarda en líneas de ingreso: en un gasto siempre es false, pidan lo que pidan. */
export const passiveFor = (side: "income" | "expense", wanted: boolean | undefined): boolean => side === "income" && wanted === true;

/** Flujo de caja con signo: "+$9,709", "−$86" (cero sin signo). `fmt` da el monto sin signo. */
export function flowText(cents: Cents, fmt: (abs: Cents) => string): string {
  return `${cents > 0 ? "+" : cents < 0 ? "−" : ""}${fmt(Math.abs(cents))}`;
}

/** +1.2k, −86: lo que sobra o falta de un mes en un botón pequeño. */
export function compactNet(cents: Cents): string {
  const v = Math.abs(cents) / 100;
  return (cents < 0 ? "−" : "+") + (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)));
}
/** "20.7%" del ingreso; null si no hay ingreso contra qué comparar. */
export const sharePct = (part: Cents, whole: Cents): string | null => (whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : null);

// ───────── Línea nueva ─────────
export type NewMode = "once" | "range" | "all";
export type NewFrequency = "monthly" | "fortnightly" | "weekly";
export type NewLineForm = { mode: NewMode; from: number; to: number; frequency: NewFrequency; amountCents: Cents; firstPayDate: ISODate | null };

/** ¿El mes (1–12) entra en lo que eligió el usuario? */
export function inRange(f: Pick<NewLineForm, "mode" | "from" | "to">, month: number): boolean {
  if (f.mode === "all") return true;
  if (f.mode === "once") return month === f.from;
  return month >= Math.min(f.from, f.to) && month <= Math.max(f.from, f.to);
}

/** Primer día de la semana pedido (1 = lunes … 7 = domingo) del año. Por defecto, el primer viernes. */
export function firstWeekday(year: number, weekday = 5): ISODate {
  for (let d = 1; d <= 7; d++) if (isoWeekday(iso(year, 1, d)) === weekday) return iso(year, 1, d);
  return iso(year, 1, 1);
}

/**
 * Cómo se guarda una línea nueva y cuánto queda en cada mes. La vista previa y el servidor usan ESTA función.
 * - Todo el año → la frecuencia real (semanal y quincenal cuentan los días de pago de cada mes).
 * - Un mes, mensual → pago único ("once") en ese mes.
 * - Varios meses, o un mes con pagos semanales → montos mes a mes ("custom"), para que el rango no se pierda si luego se edita la línea.
 */
export function lineShape(f: NewLineForm, year: number): { frequency: Frequency; firstPayDate: ISODate | null; months: Cents[]; custom: boolean } {
  const date = f.frequency === "monthly" ? null : f.firstPayDate;
  if (f.mode === "all") return { frequency: f.frequency, firstPayDate: date, months: monthAmounts({ frequency: f.frequency, amountCents: f.amountCents, firstPayDate: date, year }), custom: false };
  if (f.mode === "once" && f.frequency === "monthly") {
    const d = iso(year, f.from, 1);
    return { frequency: "once", firstPayDate: d, months: monthAmounts({ frequency: "once", amountCents: f.amountCents, firstPayDate: d, year }), custom: false };
  }
  const base = monthAmounts({ frequency: f.frequency, amountCents: f.amountCents, firstPayDate: date, year });
  return { frequency: "custom", firstPayDate: date, months: base.map((v, i) => (inRange(f, i + 1) ? v : 0)), custom: true };
}

// ───────── Pagado en la rejilla del año ─────────
/** Por línea: suma de los movimientos unidos en cada mes (null = ningún movimiento ese mes). */
export type LinkedState = Record<string, (Cents | null)[]>;
/** Por línea: meses marcados "Pagado · a mano". */
export type MarkState = Record<string, boolean[]>;

/** Movimientos unidos del año → suma por línea y mes. Solo los que cuentan (sin transferencias ni padres divididos). */
export function linkedByMonth(linked: { lineId: string; date: ISODate; amountCents: Cents }[], year: number): LinkedState {
  const out: LinkedState = {};
  for (const t of linked) {
    if (!t.date.startsWith(`${year}-`)) continue;
    const i = Number(t.date.slice(5, 7)) - 1;
    const row = (out[t.lineId] ??= Array<Cents | null>(12).fill(null));
    row[i] = (row[i] ?? 0) + t.amountCents;
  }
  return out;
}
/** Marcas "lineId:mes" → por línea, los 12 meses. */
export function marksByLine(lineIds: string[], marks: Iterable<string>): MarkState {
  const set = new Set(marks);
  return Object.fromEntries(lineIds.map((id) => [id, Array.from({ length: 12 }, (_, i) => set.has(`${id}:${i + 1}`))]));
}
/** Pagos por fecha: por línea, cuántos pagos van marcados en cada mes cuando van a medias (0 = ninguno o el mes entero). */
export type PaidState = Record<string, number[]>;
/** Pagos a medias "lineId:mes" → cuántos → por línea, los 12 meses. */
export function paidByLine(lineIds: string[], partial: ReadonlyMap<string, number>): PaidState {
  return Object.fromEntries(lineIds.map((id) => [id, Array.from({ length: 12 }, (_, i) => partial.get(`${id}:${i + 1}`) ?? 0)]));
}
/** Cambia los pagos a medias de un mes sin tocar las demás filas. */
export function patchPaid(state: PaidState, lineId: string, month: number, done: number): PaidState {
  const row = (state[lineId] ?? Array<number>(12).fill(0)).slice();
  row[month - 1] = done;
  return { ...state, [lineId]: row };
}
/**
 * Avance de la marca de una celda: `marked` = mes entero, `paid` = pagos a medias. `perPayment` = false (sin la migración)
 * deja todo como un solo pago.
 */
export function cellProgress(line: Pick<LineLite, "frequency" | "firstPayDate" | "year">, month: number, marked: boolean, paid: number, perPayment: boolean): { done: number; total: number } {
  const total = perPayment ? markablePayments(line, month) : 1;
  return { done: marked ? total : perPayment ? Math.min(total, Math.max(0, paid)) : 0, total };
}

/** Marca o desmarca un mes sin tocar las demás filas (las que no cambian conservan su identidad). */
export function patchMark(state: MarkState, lineId: string, month: number, on: boolean): MarkState {
  const row = (state[lineId] ?? Array<boolean>(12).fill(false)).slice();
  row[month - 1] = on;
  return { ...state, [lineId]: row };
}
/**
 * Estado de una celda del año: la misma regla del Detalle del mes (un movimiento unido reemplaza la marca a mano).
 * `closed` = "Dar por cerrado con $X": un parcial cuenta como pagado.
 */
export const cellStatus = (plannedCents: Cents, linkedCents: Cents | null, marked: boolean, closed = false, progress?: { done: number; total: number }): LineStatus =>
  lineMonthStatus(plannedCents, linkedCents === null ? [] : [linkedCents], marked, closed, progress).status;
/** ¿La celda está "dada por cerrada"? Solo cuenta si hay abonos y no cubren lo planeado (la misma regla de `lineMonthStatus`). */
export const isClosedCell = (plannedCents: Cents, linkedCents: Cents | null, closed: boolean): boolean =>
  !!lineMonthStatus(plannedCents, linkedCents === null ? [] : [linkedCents], false, closed).closed;

// ───────── Abonos ─────────
/** Un movimiento unido a una línea en un mes. `removable`: las partes de un dividido se quitan desde Movimientos. */
export type Abono = { id: string; date: ISODate; amountCents: Cents; description: string; removable: boolean };
/** Por línea: los abonos de cada mes (índice 0 = enero), del más viejo al más nuevo. */
export type AbonoState = Record<string, Abono[][]>;
export function abonosByLine(rows: { id: string; lineId: string; date: ISODate; amountCents: Cents; description: string; parentId: string | null }[], year: number): AbonoState {
  const out: AbonoState = {};
  const sorted = [...rows].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1));
  for (const t of sorted) {
    if (!t.date.startsWith(`${year}-`)) continue;
    const row = (out[t.lineId] ??= Array.from({ length: 12 }, () => [] as Abono[]));
    row[Number(t.date.slice(5, 7)) - 1].push({ id: t.id, date: t.date, amountCents: t.amountCents, description: t.description, removable: !t.parentId });
  }
  return out;
}
/** Se puede marcar o desmarcar a mano: hay algo planeado y no lo pagó un movimiento. */
export const canToggle = (plannedCents: Cents, status: LineStatus): boolean => plannedCents > 0 && (status === "pending" || status === "paid_manual");
export const isPaid = (status: LineStatus): boolean => status === "paid" || status === "paid_manual" || status === "over";

// ───────── Meses con un pago de más ─────────
/** Pagos de un mes "normal": 4 semanales o 2 cada dos semanas. */
export const NORMAL_PAYS = { weekly: 4, fortnightly: 2 } as const;

/**
 * Meses en que una línea semanal o quincenal tiene un pago más que lo normal (5 semanales, 3 quincenales).
 * Devuelve, por mes, cuántos pagos caen (o null si es un mes normal). Si la celda se editó a mano y ya no es
 * pagos × monto, no se marca: ese mes ya no sale de contar pagos.
 */
export function extraPays(line: Pick<LineLite, "frequency" | "firstPayDate" | "year" | "amountCents">, row?: CellRow): (number | null)[] {
  if ((line.frequency !== "weekly" && line.frequency !== "fortnightly") || line.amountCents <= 0) return Array<null>(12).fill(null);
  const normal = NORMAL_PAYS[line.frequency];
  return Array.from({ length: 12 }, (_, i) => {
    const n = payDatesInMonth(line.frequency, line.firstPayDate, line.year, i + 1).length;
    if (n <= normal) return null;
    if (row && (row.a[i] ?? 0) !== n * line.amountCents) return null;
    return n;
  });
}

// ───────── "Unir a": metas, deudas e inversiones ─────────
export type LinkTarget = "goal" | "debt" | "asset";
/** `off`: cumplida, saldada o de jubilación: no se ofrece para unir de nuevo, solo se muestra si la línea ya está unida. */
export type LinkOption = { id: string; name: string; off?: boolean };
export type LinkOptions = { goals: LinkOption[]; debts: LinkOption[]; assets: (LinkOption & { lineId: string | null })[] };
/** A qué se une una línea según el tipo de su categoría: Metas → meta, Deudas → deuda, Ahorro e inversión → activo. */
export const linkTarget = (kind: CategoryKind | undefined): LinkTarget | null => (kind === "goal" ? "goal" : kind === "debt" ? "debt" : kind === "saving" ? "asset" : null);
/** A qué está unida hoy una línea (id o ""), para el tipo de su categoría. */
export function currentLink(line: Pick<LineLite, "id" | "debtId" | "goalId">, target: LinkTarget | null, options: LinkOptions): string {
  if (target === "goal") return line.goalId ?? "";
  if (target === "debt") return line.debtId ?? "";
  if (target === "asset") return options.assets.find((a) => a.lineId === line.id)?.id ?? "";
  return "";
}
/** Ingreso o gasto según la categoría: solo las categorías de ingreso son ingreso. */
export const sideOf = (kind: CategoryKind): "income" | "expense" => (kind === "income" ? "income" : "expense");

/** ¿Un toque en `hitZone` (data-azone del elemento tocado, o null si cayó fuera de toda fila) debe cerrar la fila activa `active`? */
export function shouldCloseActive(active: string | null, hitZone: string | null): boolean {
  return active !== null && hitZone !== active;
}

// ───────── Móvil: el mes en una sola pantalla ─────────
export type ProjectionWarning = { month: number; missingCents: Cents };
/**
 * Aviso de proyección: el primer mes FUTURO del año (después del mes en curso) cuyo flujo planeado (entra − sale) es negativo.
 * Solo mira el flujo de ese mes, no el saldo de las cuentas. Los meses "Antes de empezar" (`counted: false`) no cuentan.
 * Un año pasado nunca avisa; un año por venir los mira todos.
 */
export function projectionWarning(months: { net: Cents; counted?: boolean }[], year: number, curYear: number, curMonth: number): ProjectionWarning | null {
  const first = year < curYear ? 13 : year === curYear ? curMonth + 1 : 1;
  for (let m = first; m <= 12; m++) {
    const x = months[m - 1];
    if (x && x.counted !== false && x.net < 0) return { month: m, missingCents: -x.net };
  }
  return null;
}

/**
 * Lo que falta marcar de un gasto del mes: todo si está pendiente, lo que falta si va con abonos, 0 si ya está pagado.
 * Pagos por fecha: con `progress` (2 de 4 pagos marcados) solo falta lo de los pagos sin marcar.
 */
export function missingToMark(plannedCents: Cents, status: LineStatus, missingCents: Cents, progress?: { done: number; total: number }): Cents {
  if (status === "partial") return missingCents;
  if (status !== "pending") return 0;
  const planned = Math.max(0, plannedCents);
  if (!progress || progress.done <= 0 || progress.total <= 1) return planned;
  if (progress.done >= progress.total) return 0;
  return planned - paidShareCents(planned, progress);
}

/**
 * Subtítulo de un concepto con varios pagos marcados a medias: "1 de 3 recibidos · $2,719 cada uno" (gasto: "pagados").
 * `tpl` trae `{done}`, `{total}` y `{each}`; `each` = lo que vale un pago (el primero; el último se lleva el resto de centavos).
 */
export function paymentsLabel(kind: "income" | "expense", p: { done: number; total: number }, monthCents: Cents, fmt: (c: Cents) => string, tpl: { income: string; expense: string }): string {
  const each = paymentShares(Math.max(0, monthCents), Math.max(1, p.total))[0];
  return (kind === "income" ? tpl.income : tpl.expense).replace("{done}", String(p.done)).replace("{total}", String(p.total)).replace("{each}", fmt(each));
}
/** "Ponle fecha ›": gasto FIJO con monto este mes, sin fecha de pago en el mes y sin pagar (montos "custom" no tienen un día fijo). */
export const needsPayDate = (line: Pick<LineLite, "kind" | "fixed" | "frequency">, amountCents: Cents, hasDate: boolean, paidOrPartial: boolean): boolean =>
  line.kind === "expense" && line.fixed === true && line.frequency !== "custom" && amountCents > 0 && !hasDate && !paidOrPartial;

/**
 * Fechas de pago de una línea dentro del mes, en texto corto ("3 dic", "3, 17 y 31 dic"; en: "Dec 3", "Dec 3, 17 and 31").
 * null si el mes no tiene fecha de pago (sin fecha, pago único en otro mes, etc.).
 */
export function payDatesText(line: Pick<LineLite, "frequency" | "firstPayDate">, year: number, month: number, locale: string): string | null {
  if (!line.firstPayDate) return null;
  const days = payDatesInMonth(line.frequency, line.firstPayDate, year, month).map((d) => Number(d.slice(8, 10)));
  if (days.length === 0) return null;
  const en = locale === "en", mon = monthShort(month, locale);
  const list = days.length === 1 ? String(days[0]) : `${days.slice(0, -1).join(", ")} ${en ? "and" : "y"} ${days[days.length - 1]}`;
  return en ? `${mon} ${list}` : `${list} ${mon.toLowerCase()}`;
}
/** Subtítulo de un concepto: "Llega el 3 dic" (ingreso) o "Vence el 5 dic" (gasto). `tpl` trae `{dates}`. null si no hay fecha. */
export function payDateLabel(line: Pick<LineLite, "kind" | "frequency" | "firstPayDate">, year: number, month: number, locale: string, tpl: { arrives: string; due: string }): string | null {
  const dates = payDatesText(line, year, month, locale);
  return dates === null ? null : (line.kind === "income" ? tpl.arrives : tpl.due).replace("{dates}", dates);
}
