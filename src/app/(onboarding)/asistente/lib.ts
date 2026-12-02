// "Arma tu plan": de las respuestas del asistente a líneas del plan. Funciones puras (sin base de datos).
// La pantalla y la acción del servidor usan EL MISMO resultado de `buildDrafts`, así el resumen del último
// paso es, por construcción, lo que después muestra Inicio.
import { z } from "zod";
import { accountConflict } from "@/app/(app)/metas/lib";
import { addDays, daysInMonth, diffDays, goalPlan, iso, monthAmounts, parseMoney, parts, patrimonio, type AccountKind, type Cents, type ISODate, type Patrimonio } from "@/lib/engine";

export type Freq = "weekly" | "fortnightly" | "monthly";
// Parte 1 · Tu patrimonio (lo que tienes y lo que debes) y Parte 2 · Tu flujo de caja (lo que entra y sale cada mes).
export const PART1_STEPS = ["accounts", "debts", "investments", "goals"] as const;
export const PART2_STEPS = ["income", "home", "basics", "family", "plan"] as const;
export const STEP_KEYS = [...PART1_STEPS, ...PART2_STEPS] as const;
export type StepKey = (typeof STEP_KEYS)[number];
/** Cada paso de la parte 1 se puede saltar. */
export const canSkip = (k: StepKey): boolean => (PART1_STEPS as readonly string[]).includes(k);
export const partOf = (k: StepKey): 1 | 2 => (canSkip(k) ? 1 : 2);
export const ACCOUNT_KINDS = ["bank", "savings", "card", "cash", "business"] as const;
export type AccountKindKey = (typeof ACCOUNT_KINDS)[number];
export const ASSET_KINDS = ["etf", "stocks", "crypto", "fund", "retirement", "property", "other"] as const;
export type AssetKindKey = (typeof ASSET_KINDS)[number];
export const GOAL_PLACES = ["none", "own", "shared"] as const;
export type GoalPlace = (typeof GOAL_PLACES)[number];
export const HOME_TYPES = ["rent", "mortgage", "family"] as const;
export type HomeType = (typeof HOME_TYPES)[number];
export const BASIC_KEYS = ["groceries", "utilities", "phone", "transport"] as const;
export type BasicKey = (typeof BASIC_KEYS)[number];
export const DEBT_KEYS = ["card", "bnpl", "car", "personal"] as const;
export type DebtKey = (typeof DEBT_KEYS)[number];
export const DEBT_TYPES = ["mortgage", "student", "family", "tax", "other"] as const;
export type DebtType = (typeof DEBT_TYPES)[number];
export const MAX_ROWS = 12;

// ───────── Respuestas (lo que se guarda en profiles.wizard) ─────────
const freq = z.enum(["weekly", "fortnightly", "monthly"]);
const money = z.string().max(24);
const name = z.string().max(80);
/**
 * La línea del plan de la que salió esta respuesta (cuando el asistente arrancó con el plan que ya tenías).
 * Al guardar, esa línea se ACTUALIZA en vez de crear otra: así nunca se duplica. Viaja dentro de cada fila,
 * así que quitar o reordenar filas no la confunde. El servidor vuelve a comprobar que sea tuya, del año y no quitada.
 */
const lineId = z.string().uuid().optional();
const amountFreq = z.object({ amount: money, freq, lineId });
// `balance` y `rate` (tasa anual en %) son opcionales: un borrador viejo no los trae.
const preset = z.object({ on: z.boolean(), amount: money, balance: money.optional(), rate: money.optional(), lineId });
export const AnswersSchema = z.object({
  // un paso que ya no existe en un borrador viejo: se empieza en Cuentas
  step: z.enum(STEP_KEYS).catch("accounts"),
  incomes: z.array(z.object({ name, amount: money, freq, payDate: z.string().max(10), freelance: z.boolean(), lineId })).min(1).max(MAX_ROWS),
  home: z.object({ type: z.enum(HOME_TYPES), amount: money, freq, lineId }),
  basics: z.object({ groceries: amountFreq, utilities: amountFreq, phone: amountFreq, transport: amountFreq }),
  debts: z.object({ card: preset, bnpl: preset, car: preset, personal: preset }),
  extraDebts: z.array(z.object({ name, type: z.enum(DEBT_TYPES), amount: money, balance: money.optional(), rate: money.optional(), lineId })).max(MAX_ROWS),
  family: z.object({ on: z.boolean().nullable(), amount: money, freq, lineId }),
  goals: z.array(z.object({
    name, amount: money, date: z.string().max(7), lineId,
    /** ¿Dónde guardas esta plata? Sin elegir = ninguna cuenta. */
    place: z.enum(GOAL_PLACES).optional(),
    /** La cuenta elegida: la `key` de una cuenta nueva de este asistente o el id de una que ya tenías. */
    account: z.string().max(60).optional(),
  })).max(MAX_ROWS),
  /** Cuentas NUEVAS (las que ya existen se muestran aparte y no se tocan). Un borrador viejo no las trae. */
  accounts: z.array(z.object({ key: z.string().min(1).max(60), name, kind: z.enum(ACCOUNT_KINDS), amount: money })).max(MAX_ROWS).default([]),
  /** Inversiones y bienes NUEVOS. `put` = lo que has puesto; `amount` = vale hoy (opcional: vacío = lo puesto). `belonging` = bien (casa, carro). */
  investments: z.array(z.object({ name, kind: z.enum(ASSET_KINDS), amount: money, put: money.default(""), platform: z.string().max(40).default(""), belonging: z.boolean() })).max(MAX_ROWS).default([]),
});
export type Answers = z.infer<typeof AnswersSchema>;

/** Punto de partida del asistente. Lo semanal arranca con la frecuencia de pago del país del usuario. */
export function defaultAnswers(o: { payFrequency: Freq; incomeName: string; goalNames: string[] }): Answers {
  const f = o.payFrequency;
  return {
    step: "accounts",
    accounts: [],
    investments: [],
    incomes: [{ name: o.incomeName, amount: "", freq: f, payDate: "", freelance: false }],
    home: { type: "rent", amount: "", freq: f },
    basics: { groceries: { amount: "", freq: f }, utilities: { amount: "", freq: "monthly" }, phone: { amount: "", freq: "monthly" }, transport: { amount: "", freq: f } },
    debts: { card: { on: false, amount: "" }, bnpl: { on: false, amount: "" }, car: { on: false, amount: "" }, personal: { on: false, amount: "" } },
    extraDebts: [],
    family: { on: null, amount: "", freq: "monthly" },
    goals: o.goalNames.slice(0, MAX_ROWS).map((n) => ({ name: n, amount: "", date: "" })),
  };
}

/** Lo guardado en el perfil, si sigue siendo válido; si no, el punto de partida. */
export function readAnswers(raw: unknown, fallback: Answers): Answers {
  const p = AnswersSchema.safeParse(raw);
  return p.success ? p.data : fallback;
}

/** Pasos visibles: "Tu familia" solo existe si las remesas están activas. */
export const visibleSteps = (remesas: boolean): StepKey[] => STEP_KEYS.filter((k) => remesas || k !== "family");

/** Una cuenta nueva de la tarjeta: en negativo (lo que debes). */
export const signedBalance = (kind: AccountKindKey, amountText: string): Cents => (kind === "card" ? -cents(amountText) : cents(amountText));
/** Tasa anual escrita en % ("18.5") → puntos básicos (1850). */
export const rateBps = (text: string | undefined): number => Math.min(100_000, cents(text ?? ""));

// ───────── Montos y fechas ─────────
const MAX_CENTS = 99_999_999_999;
/** Texto de un campo → centavos (nunca negativo; vacío o inválido = 0). */
export const cents = (text: string): Cents => Math.min(MAX_CENTS, Math.max(0, parseMoney(text) ?? 0));

export function validDate(d: string): ISODate | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const p = parts(d);
  return p.y >= 2000 && p.y <= 2100 && p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= daysInMonth(p.y, p.m) ? d : null;
}

/**
 * Un día de pago cualquiera → el primer pago del año del plan con esa misma cadencia.
 * Sin esto, los meses anteriores a la fecha quedarían en $0 (el motor no paga antes del primer pago)
 * y lo semanal sin fecha contaría 5 pagos en casi todos los meses (el motor arranca cada mes en el día 1).
 */
export function anchorPayDate(date: ISODate | null, f: Freq, year: number): ISODate {
  const jan1 = iso(year, 1, 1);
  if (!date) return jan1;
  if (f === "monthly") return iso(year, 1, parts(date).d);
  const step = f === "weekly" ? 7 : 14;
  return addDays(date, Math.ceil(diffDays(jan1, date) / step) * step);
}

/** Promedio al mes que muestra el asistente mientras preguntas: semanal × 52 ÷ 12. */
export function monthlyAverage(amountCents: Cents, f: Freq): Cents {
  return f === "weekly" ? Math.round((amountCents * 52) / 12) : f === "fortnightly" ? Math.round((amountCents * 26) / 12) : amountCents;
}

// ───────── Borradores: lo que se va a crear ─────────
export type Group = "income" | "home" | "basics" | "debts" | "family" | "goals";
export type DebtKind = "loan" | "card" | "bnpl" | "personal" | "other";
export type LineDraft = {
  group: Group; name: string; kind: "income" | "expense"; frequency: Freq; amountCents: Cents; firstPayDate: ISODate | null;
  /** Solo aplica entre estos meses (aportes a una meta con fecha) */
  fromMonth?: number; toMonth?: number;
  /** Posición en `debts` / `goals` de la deuda o meta a la que se une */
  debtRef?: number; goalRef?: number;
  /** Línea existente que esta respuesta actualiza (en vez de crear una nueva) */
  lineId?: string;
};
/** `lineId`: la línea existente que ya apunta a esta deuda o meta (se reutiliza, no se crea otra). */
export type DebtDraft = { name: string; kind: DebtKind; paymentCents: Cents; paymentFrequency: Freq; balanceCents?: Cents; rateBps?: number; lineId?: string };
/** La cuenta de empresa nace fuera del patrimonio y del pronóstico (esa plata no es tuya). Tarjeta en negativo. */
export type AccountDraft = { key: string; name: string; kind: AccountKindKey; balanceCents: Cents; inNetworth: boolean; inForecast: boolean };
export type AssetDraft = { name: string; kind: AssetKindKey; valueCents: Cents; putCents: Cents; platform: string | null; belonging: boolean };
export const PLATFORMS = ["Stake", "CommSec", "Binance", "Raiz", "Spaceship"] as const;

/** Fila de `asset_operations` con la que arranca un activo nuevo: lo que pusiste, por saldo (sin cantidad ni precio por unidad). Sin nada puesto, no hay fila. */
export function initialOperation(x: Pick<AssetDraft, "putCents">, userId: string, assetId: string, today: ISODate) {
  if (x.putCents <= 0) return null;
  return { user_id: userId, asset_id: assetId, date: today, kind: "buy" as const, amount_cents: x.putCents, source: "manual" as const, quantity: null, unit_price_cents: null };
}
/** `month`: el mes que escribió ("2027-06" o vacío), para saber si la cambió aunque la fecha ya haya pasado. */
export type GoalDraft = {
  name: string; targetCents: Cents; targetDate: ISODate | null; month: string; lineId?: string;
  /** Cuenta donde vive la plata de la meta (`key` de una cuenta nueva o id de una existente) y su modo; null = ninguna */
  accountKey?: string; accountMode?: "own" | "shared";
};
export type Drafts = { accounts: AccountDraft[]; assets: AssetDraft[]; lines: LineDraft[]; debts: DebtDraft[]; goals: GoalDraft[]; freelance: boolean; mainFrequency: Freq | null };

export type Labels = {
  income: string;
  home: Record<HomeType, string>;
  basics: Record<BasicKey, string>;
  debts: Record<DebtKey, string>;
  debtTypes: Record<DebtType, string>;
  family: string;
  goal: string;
  accountKinds?: Record<AccountKindKey, string>;
  assetKinds?: Record<AssetKindKey, string>;
};
export type Ctx = { year: number; month: number; today: ISODate; remesas: boolean; labels: Labels };

/** Saldo y tasa de una deuda nueva: solo van si la persona los escribió. */
const money2 = (balance: string | undefined, rate: string | undefined): { balanceCents?: Cents; rateBps?: number } => ({
  ...(cents(balance ?? "") > 0 ? { balanceCents: cents(balance ?? "") } : {}), ...(rateBps(rate) > 0 ? { rateBps: rateBps(rate) } : {}),
});
const ref = (lineId: string | undefined): { lineId?: string } => (lineId ? { lineId } : {});
const PRESET_KIND: Record<DebtKey, DebtKind> = { card: "card", bnpl: "bnpl", car: "loan", personal: "personal" };
const TYPE_KIND: Record<DebtType, DebtKind> = { mortgage: "loan", student: "loan", family: "personal", tax: "other", other: "other" };

/** "2027-06" → último día de ese mes, si no quedó en el pasado. */
export function goalDate(month: string, today: ISODate): ISODate | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const y = +month.slice(0, 4), m = +month.slice(5, 7);
  if (m < 1 || m > 12 || y > 2100) return null;
  const d = iso(y, m, daysInMonth(y, m));
  return d >= today ? d : null;
}

/**
 * Respuestas → líneas del plan, deudas y metas.
 * - Sin monto no hay línea (una deuda marcada o una meta con nombre sí se crean, para completarlas después).
 * - Ingresos: su frecuencia y su día de pago, llevado al primer pago del año.
 * - Gastos semanales o quincenales: siguen el día de pago del ingreso principal.
 * - Hipoteca: UNA línea de vivienda unida a su deuda (nunca dos).
 * - Meta con monto y fecha: aporte mensual desde este mes hasta el mes de la meta.
 */
export function buildDrafts(a: Answers, ctx: Ctx): Drafts {
  const { year, labels } = ctx;
  const lines: LineDraft[] = [], debts: DebtDraft[] = [], goals: GoalDraft[] = [], accounts: AccountDraft[] = [], assets: AssetDraft[] = [];
  const payDay = a.incomes.map((r) => (cents(r.amount) > 0 ? validDate(r.payDate) : null)).find(Boolean) ?? null;
  const expense = (group: Group, lineName: string, amountCents: Cents, f: Freq, extra: Partial<LineDraft> = {}) => {
    if (amountCents <= 0) return;
    lines.push({ group, name: lineName, kind: "expense", frequency: f, amountCents, firstPayDate: f === "monthly" ? null : anchorPayDate(payDay, f, year), ...extra });
  };

  for (const r of a.accounts ?? []) {
    const name = r.name.trim();
    const balanceCents = signedBalance(r.kind, r.amount);
    if (!name && balanceCents === 0) continue;
    const business = r.kind === "business";
    accounts.push({ key: r.key, name: name || labels.accountKinds?.[r.kind] || r.kind, kind: r.kind, balanceCents, inNetworth: !business, inForecast: !business });
  }
  for (const r of a.investments ?? []) {
    const name = r.name.trim(), vale = cents(r.amount);
    // Un borrador viejo solo tenía "vale hoy": sin "puesto", se toma ese valor como lo puesto.
    const putCents = cents(r.put ?? "") || vale;
    const valueCents = vale || putCents; // vale hoy vacío = lo que pusiste
    if (!name && valueCents <= 0) continue;
    const platform = r.belonging ? "" : (r.platform ?? "").trim().slice(0, 40);
    assets.push({ name: name || labels.assetKinds?.[r.kind] || r.kind, kind: r.kind, valueCents, putCents, platform: platform || null, belonging: r.belonging });
  }

  let mainFrequency: Freq | null = null, freelance = false;
  for (const r of a.incomes) {
    const amountCents = cents(r.amount);
    if (amountCents <= 0) continue;
    const date = validDate(r.payDate);
    mainFrequency ??= r.freq;
    freelance ||= r.freelance;
    lines.push({
      group: "income", name: r.name.trim() || labels.income, kind: "income", frequency: r.freq, amountCents,
      firstPayDate: r.freq === "monthly" && !date ? null : anchorPayDate(date, r.freq, year), ...ref(r.lineId),
    });
  }

  const homeCents = cents(a.home.amount);
  if (a.home.type === "mortgage") {
    debts.push({ name: labels.home.mortgage, kind: "loan", paymentCents: homeCents, paymentFrequency: a.home.freq, ...ref(a.home.lineId) });
    expense("home", labels.home.mortgage, homeCents, a.home.freq, { debtRef: debts.length - 1, ...ref(a.home.lineId) });
  } else expense("home", labels.home[a.home.type], homeCents, a.home.freq, ref(a.home.lineId));

  for (const k of BASIC_KEYS) expense("basics", labels.basics[k], cents(a.basics[k].amount), a.basics[k].freq, ref(a.basics[k].lineId));

  for (const k of DEBT_KEYS) {
    if (!a.debts[k].on) continue;
    const paymentCents = cents(a.debts[k].amount);
    debts.push({ name: labels.debts[k], kind: PRESET_KIND[k], paymentCents, paymentFrequency: "monthly", ...money2(a.debts[k].balance, a.debts[k].rate), ...ref(a.debts[k].lineId) });
    expense("debts", labels.debts[k], paymentCents, "monthly", { debtRef: debts.length - 1, ...ref(a.debts[k].lineId) });
  }
  for (const x of a.extraDebts) {
    const paymentCents = cents(x.amount), debtName = x.name.trim();
    if (!debtName && paymentCents <= 0 && cents(x.balance ?? "") <= 0) continue;
    debts.push({ name: debtName || labels.debtTypes[x.type], kind: TYPE_KIND[x.type], paymentCents, paymentFrequency: "monthly", ...money2(x.balance, x.rate), ...ref(x.lineId) });
    expense("debts", debtName || labels.debtTypes[x.type], paymentCents, "monthly", { debtRef: debts.length - 1, ...ref(x.lineId) });
  }

  if (ctx.remesas && a.family.on) expense("family", labels.family, cents(a.family.amount), a.family.freq, ref(a.family.lineId));

  for (const g of a.goals) {
    const targetCents = cents(g.amount), goalName = g.name.trim();
    if (!goalName && targetCents <= 0) continue;
    const targetDate = goalDate(g.date, ctx.today);
    const placed = g.place === "own" || g.place === "shared" ? g.place : null;
    goals.push({ name: goalName || labels.goal, targetCents, targetDate, month: g.date, ...(placed && g.account ? { accountKey: g.account, accountMode: placed } : {}), ...ref(g.lineId) });
    const gp = goalPlan(targetCents, [], targetDate, ctx.today);
    if (gp.monthlyCents && gp.monthsLeft) {
      expense("goals", goalName || labels.goal, gp.monthlyCents, "monthly", { goalRef: goals.length - 1, fromMonth: ctx.month, toMonth: Math.min(12, ctx.month + gp.monthsLeft - 1), ...ref(g.lineId) });
    }
  }
  return { accounts, assets, lines, debts, goals, freelance, mainFrequency };
}

/** Los 12 montos de una línea, tal como los guardará `createLine` (motor + rango de meses). */
export function draftMonths(l: LineDraft, year: number): Cents[] {
  return monthAmounts({ frequency: l.frequency, amountCents: l.amountCents, firstPayDate: l.firstPayDate, year })
    .map((v, i) => (i + 1 < (l.fromMonth ?? 1) || i + 1 > (l.toMonth ?? 12) ? 0 : v));
}

export type Summary = { income: Cents; expense: Cents; net: Cents; lines: number } & Record<Exclude<Group, "income">, Cents>;
const emptySummary = (): Summary => ({ income: 0, expense: 0, net: 0, lines: 0, home: 0, basics: 0, debts: 0, family: 0, goals: 0 });

/** Entra, sale y sobra de UN mes según el motor: los mismos números que mostrará Inicio para ese mes. */
export function summarize(d: Drafts, year: number, month: number): Summary {
  const s = emptySummary();
  for (const l of d.lines) {
    const v = draftMonths(l, year)[month - 1];
    if (l.group === "income") s.income += v; else { s[l.group] += v; s.expense += v; }
  }
  s.net = s.income - s.expense;
  s.lines = d.lines.length;
  return s;
}

/** Vista previa mientras el usuario responde: promedio mensual (semanal × 52 ÷ 12). */
export function averageSummary(d: Drafts): Summary {
  const s = emptySummary();
  for (const l of d.lines) {
    const v = monthlyAverage(l.amountCents, l.frequency);
    if (l.group === "income") s.income += v; else { s[l.group] += v; s.expense += v; }
  }
  s.net = s.income - s.expense;
  s.lines = d.lines.length;
  return s;
}

// ───────── Categoría de cada línea ─────────
export type CatLite = { id: string; name: string; kind: "income" | "expense" | "debt" | "saving" | "goal"; isBasic: boolean };
export type Role = "income" | "basic" | "debt" | "family" | "goal";
export const roleOf = (g: Group): Role => (g === "income" ? "income" : g === "debts" ? "debt" : g === "goals" ? "goal" : g === "family" ? "family" : "basic");

/** Elige la categoría por su tipo (el usuario pudo cambiarle el nombre). null = hay que crearla. */
export function pickCategory(cats: CatLite[], role: Role): string | null {
  const first = (ok: (c: CatLite) => boolean) => cats.find(ok)?.id ?? null;
  if (role === "income") return first((c) => c.kind === "income");
  if (role === "debt") return first((c) => c.kind === "debt");
  if (role === "goal") return first((c) => c.kind === "goal") ?? first((c) => c.kind === "saving");
  if (role === "family") return first((c) => c.kind === "expense" && /famil|remes|remit/i.test(c.name));
  return first((c) => c.kind === "expense" && c.isBasic) ?? first((c) => c.kind === "expense");
}

// ───────── Arrancar con el plan que ya tienes ─────────
// Método "leer el plan → respuestas": cada respuesta que el asistente sabe representar EXACTAMENTE se llena con una línea
// del plan del año y guarda su `lineId`. Lo que no sabe representar (pagos anuales, únicos, mes a mes, deudas que no son
// mensuales, gastos con otro nombre) no se lee y nunca se toca: queda en "el resto de tu plan".
// - Ingresos: toda línea de ingreso semanal, quincenal o mensual, con su nombre, monto, frecuencia y día de pago.
// - Vivienda, lo básico, las deudas de la lista y el envío a la familia: por su nombre (el mismo que usa el asistente).
// - Otras deudas: líneas mensuales unidas a una deuda. Metas: líneas mensuales unidas a una meta (monto y fecha de la meta).

export type PlanLineLite = {
  id: string; name: string; kind: "income" | "expense"; frequency: string; amountCents: Cents; firstPayDate: ISODate | null;
  debtId?: string | null; goalId?: string | null;
};
export type GoalLite = { id: string; name: string; targetCents: Cents; targetDate: ISODate | null };

const FREQS: readonly string[] = ["weekly", "fortnightly", "monthly"];
/** Nombres anteriores de lo básico: el asistente los sigue reconociendo ("Súper" pasó a "Comida (supermercado)" el 25 nov 2026). */
export const LEGACY_BASIC_NAMES: Partial<Record<BasicKey, readonly string[]>> = { groceries: ["Súper"] };
/** Sin tildes ni mayúsculas: "Súper" = "super". */
export const normName = (t: string): string => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Centavos → lo que se escribe en el campo ("1330", "12.50"; vacío si es 0). `cents()` lo vuelve a leer igual. */
export const amountText = (c: Cents): string => (c <= 0 ? "" : c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2));

export function answersFromPlan(lines: PlanLineLite[], goals: GoalLite[], base: Answers, labels: Labels, remesas: boolean): Answers {
  const a: Answers = structuredClone(base);
  const used = new Set<string>();
  const ok = (l: PlanLineLite) => !used.has(l.id) && FREQS.includes(l.frequency) && l.amountCents > 0;
  const byName = (label: string, more: (l: PlanLineLite) => boolean = () => true) =>
    lines.find((l) => ok(l) && l.kind === "expense" && normName(l.name) === normName(label) && more(l));
  const take = (l: PlanLineLite) => { used.add(l.id); return l; };

  const incomes = lines.filter((l) => ok(l) && l.kind === "income").slice(0, MAX_ROWS).map((l) => take(l)).map((l) => ({
    name: l.name, amount: amountText(l.amountCents), freq: l.frequency as Freq, payDate: l.firstPayDate ?? "", freelance: false, lineId: l.id,
  }));
  if (incomes.length) a.incomes = incomes;

  for (const t of HOME_TYPES) {
    const l = byName(labels.home[t]);
    if (!l) continue;
    take(l);
    a.home = { type: t, amount: amountText(l.amountCents), freq: l.frequency as Freq, lineId: l.id };
    break;
  }
  for (const k of BASIC_KEYS) {
    const free = (x: PlanLineLite) => !x.debtId && !x.goalId;
    const l = [labels.basics[k], ...(LEGACY_BASIC_NAMES[k] ?? [])].reduce<PlanLineLite | undefined>((hit, name) => hit ?? byName(name, free), undefined);
    if (l) a.basics[k] = { amount: amountText(take(l).amountCents), freq: l.frequency as Freq, lineId: l.id };
  }
  for (const k of DEBT_KEYS) {
    const l = byName(labels.debts[k], (x) => x.frequency === "monthly");
    if (l) a.debts[k] = { on: true, amount: amountText(take(l).amountCents), lineId: l.id };
  }
  const extra = lines.filter((l) => ok(l) && l.kind === "expense" && l.debtId && l.frequency === "monthly").slice(0, MAX_ROWS);
  if (extra.length) a.extraDebts = extra.map((l) => take(l)).map((l) => ({ name: l.name, type: "other" as const, amount: amountText(l.amountCents), lineId: l.id }));
  if (remesas) {
    const l = byName(labels.family);
    if (l) a.family = { on: true, amount: amountText(take(l).amountCents), freq: l.frequency as Freq, lineId: l.id };
  }
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const seen = new Set<string>();
  const goalRows = lines.filter((l) => ok(l) && l.kind === "expense" && l.goalId && l.frequency === "monthly" && goalById.has(l.goalId)).filter((l) => {
    if (seen.has(l.goalId!)) return false;
    seen.add(l.goalId!);
    return true;
  }).slice(0, MAX_ROWS);
  if (goalRows.length) a.goals = goalRows.map((l) => take(l)).map((l) => {
    const g = goalById.get(l.goalId!)!;
    return { name: g.name, amount: amountText(g.targetCents), date: g.targetDate ? g.targetDate.slice(0, 7) : "", lineId: l.id };
  });
  return a;
}

/** ¿Las respuestas vienen del plan? (alguna fila apunta a una línea existente) */
export function hasLinks(a: Answers): boolean {
  return a.incomes.some((r) => r.lineId) || !!a.home.lineId || BASIC_KEYS.some((k) => a.basics[k].lineId) || DEBT_KEYS.some((k) => a.debts[k].lineId)
    || a.extraDebts.some((r) => r.lineId) || !!a.family.lineId || a.goals.some((r) => r.lineId);
}

/** Lo que el asistente no cubre, en el mes que muestra: las líneas del plan que ninguna respuesta va a cambiar. */
export function restOfPlan(existing: { id: string; kind: "income" | "expense"; monthCents: Cents }[], d: Drafts): { income: Cents; expense: Cents } {
  const covered = new Set(d.lines.map((l) => l.lineId).filter(Boolean));
  const out = { income: 0, expense: 0 };
  for (const l of existing) if (!covered.has(l.id)) out[l.kind] += l.monthCents;
  return out;
}
/** El resumen del mes con el resto del plan sumado: lo mismo que verá en Inicio. */
export const withRest = (s: Summary, rest: { income: Cents; expense: Cents }): Summary =>
  ({ ...s, income: s.income + rest.income, expense: s.expense + rest.expense, net: s.net + rest.income - rest.expense });

// ───────── Método "actualizar sin duplicar" ─────────
export type ExistingLine = Pick<PlanLineLite, "id" | "name" | "kind" | "frequency" | "amountCents" | "firstPayDate"> & { debtId: string | null; goalId: string | null };
export type LinePatchDraft = { name?: string; frequency?: Freq; amountCents?: Cents; firstPayDate?: ISODate | null };

/** Mismo día de pago, con la regla del asistente: semanal y quincenal por su ciclo; mensual por el día del mes. */
function samePayDate(cur: ISODate | null, next: ISODate | null, f: Freq, year: number): boolean {
  if (f === "monthly") return (cur ? parts(cur).d : null) === (next ? parts(next).d : null);
  return anchorPayDate(cur, f, year) === next;
}

/**
 * Qué cambia en una línea existente. Solo lo que la persona cambió en el asistente:
 * - el nombre, solo donde lo escribe ella (ingresos, otras deudas, metas) o si cambió el tipo de vivienda;
 * - el monto y la frecuencia; el día de pago solo en ingresos (en un gasto se conserva el suyo salvo que cambie la frecuencia).
 * Nunca la categoría. null = no es la misma clase de línea (no se toca).
 */
export function draftPatch(d: LineDraft, cur: ExistingLine, ctx: Pick<Ctx, "year" | "labels">): LinePatchDraft | null {
  if (d.kind !== cur.kind) return null;
  const patch: LinePatchDraft = {};
  const homeLabels = HOME_TYPES.map((t) => normName(ctx.labels.home[t]));
  const renamable = d.group === "income" || d.group === "goals" || (d.group === "debts" && !DEBT_KEYS.some((k) => ctx.labels.debts[k] === d.name))
    || (d.group === "home" && homeLabels.includes(normName(cur.name)));
  if (renamable && d.name.trim() !== cur.name) patch.name = d.name.trim();
  if (d.amountCents !== cur.amountCents) patch.amountCents = d.amountCents;
  if (d.frequency !== cur.frequency) { patch.frequency = d.frequency; patch.firstPayDate = d.firstPayDate; }
  else if (d.group === "income" && !samePayDate(cur.firstPayDate, d.firstPayDate, d.frequency, ctx.year)) patch.firstPayDate = d.firstPayDate;
  return patch;
}
export const isEmptyPatch = (p: LinePatchDraft | null): boolean => !p || Object.keys(p).length === 0;

/** ¿Cambió la meta? Solo entonces se recalcula su aporte (si no, abrir y guardar movería el aporte con el paso del tiempo). */
export function goalChanged(g: GoalDraft, cur: GoalLite): boolean {
  return g.name.trim() !== cur.name || g.targetCents !== cur.targetCents || g.month !== (cur.targetDate?.slice(0, 7) ?? "");
}

// ───────── Parte 1: "Tu patrimonio hasta ahora" ─────────
/** Lo que ya existe en la cuenta de la persona (se muestra y cuenta en el patrimonio, pero el asistente no lo toca). */
export type ExistingWealth = {
  accounts: { id: string; name: string; kind: AccountKind; balanceCents: Cents; inNetworth: boolean }[];
  debts: { id: string; name: string; balanceCents: Cents }[];
  assets: { id: string; name: string; valueCents: Cents; belonging: boolean; retirement: boolean }[];
  goals: { id: string; name: string; targetCents: Cents; accountName: string | null; accountId?: string | null; accountMode?: string | null }[];
  /** Ids de deudas / metas que el asistente ya muestra como respuestas ligadas a una línea del plan (no se listan dos veces) */
  coveredDebts: string[]; coveredGoals: string[];
};

/** Patrimonio = lo que ya existe + lo nuevo de este asistente (misma función del motor que usa /patrimonio). */
export function wealthSummary(existing: ExistingWealth, d: Drafts, today: ISODate): Patrimonio {
  return patrimonio({
    accounts: [
      ...existing.accounts.map((x) => ({ id: x.id, kind: x.kind, balanceCents: x.balanceCents, balanceDate: today, inNetworth: x.inNetworth, inForecast: x.inNetworth })),
      ...d.accounts.map((x) => ({ id: x.key, kind: x.kind, balanceCents: x.balanceCents, balanceDate: today, inNetworth: x.inNetworth, inForecast: x.inForecast })),
    ],
    investments: [
      ...existing.assets.filter((x) => !x.belonging).map((x) => ({ valueCents: x.valueCents, retirement: x.retirement })),
      ...d.assets.filter((x) => !x.belonging).map((x) => ({ valueCents: x.valueCents, retirement: x.kind === "retirement" })),
    ],
    assets: [...existing.assets.filter((x) => x.belonging), ...d.assets.filter((x) => x.belonging)].map((x) => ({ valueCents: "valueCents" in x ? x.valueCents : 0 })),
    // Las deudas ligadas a una línea del plan ya existen: su saldo ya está en `existing.debts`.
    debts: [...existing.debts, ...d.debts.filter((x) => !x.lineId).map((x) => ({ balanceCents: x.balanceCents ?? 0 }))],
  });
}

/**
 * Reglas de Metas para las metas NUEVAS del asistente (una cuenta propia es de una sola meta; una compartida no convive con una propia).
 * `existing` son las metas activas que ya viven en las cuentas elegidas; cada meta nueva se acumula para chocar con las siguientes.
 * Devuelve el primer choque (nombre de la meta que estorba y de qué lado) o null.
 */
export function newGoalsAccountConflict(
  existing: { id: string; name: string; accountId: string | null; accountMode: string | null }[],
  fresh: { name: string; accountKey?: string; accountMode?: "own" | "shared" }[],
): { name: string; reason: "own" | "shared" } | null {
  const rows = existing.map((g) => ({ ...g, completed: false }));
  for (const [i, g] of fresh.entries()) {
    if (!g.accountKey || !g.accountMode) continue;
    const c = accountConflict(rows, g.accountKey, g.accountMode, null);
    if (c) return c;
    rows.push({ id: `new${i}`, name: g.name, accountId: g.accountKey, accountMode: g.accountMode, completed: false });
  }
  return null;
}
