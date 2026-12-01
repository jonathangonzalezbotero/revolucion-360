import type { Cents } from "./money";
import type { AccountLite } from "./finance";

// ───────── Patrimonio (decidido 1 dic 2026) ─────────
// Patrimonio = cuentas + inversiones + bienes − deudas − tarjetas. Las metas nunca se suman: su plata ya está en las cuentas.

export type PatrimonioInput = {
  accounts: AccountLite[];
  /** Valor de hoy de cada activo de Inversiones. `retirement` (super, jubilación) cuenta, pero se muestra aparte. */
  investments: { valueCents: Cents; retirement: boolean }[];
  /** Bienes que no son inversión: casa, carro. */
  assets: { valueCents: Cents }[];
  /** Saldo pendiente de cada deuda (positivo = lo que debes). Las tarjetas van en `accounts`. */
  debts: { balanceCents: Cents }[];
};

export type Patrimonio = {
  totalCents: Cents;
  /** Lo que tienes: cuentas en positivo + inversiones + bienes. */
  haveCents: Cents;
  /** Lo que debes, en positivo: tarjetas + deudas. */
  oweCents: Cents;
  accountsCents: Cents;
  investmentsCents: Cents;
  /** Parte de `investmentsCents` que es super o jubilación. */
  retirementCents: Cents;
  assetsCents: Cents;
  cardsCents: Cents;
  debtsCents: Cents;
};

export function patrimonio(i: PatrimonioInput): Patrimonio {
  const counted = i.accounts.filter((a) => a.inNetworth);
  const accountsCents = counted.reduce((s, a) => s + Math.max(0, a.balanceCents), 0);
  const cardsCents = counted.reduce((s, a) => s + Math.max(0, -a.balanceCents), 0);
  const investmentsCents = i.investments.reduce((s, x) => s + Math.max(0, x.valueCents), 0);
  const retirementCents = i.investments.filter((x) => x.retirement).reduce((s, x) => s + Math.max(0, x.valueCents), 0);
  const assetsCents = i.assets.reduce((s, x) => s + Math.max(0, x.valueCents), 0);
  const debtsCents = i.debts.reduce((s, d) => s + Math.max(0, d.balanceCents), 0);
  const haveCents = accountsCents + investmentsCents + assetsCents;
  const oweCents = cardsCents + debtsCents;
  return { totalCents: haveCents - oweCents, haveCents, oweCents, accountsCents, investmentsCents, retirementCents, assetsCents, cardsCents, debtsCents };
}

/**
 * Avance de una meta. Con cuenta propia, lo ahorrado ES el saldo de la cuenta (un solo número en los dos lados);
 * en una cuenta compartida o sin cuenta, son sus aportes.
 */
export function goalSaved(link: { kind: "own"; accountBalanceCents: Cents } | { kind: "shared" | "none"; entries: Cents[] }): Cents {
  if (link.kind === "own") return Math.max(0, link.accountBalanceCents);
  return link.entries.reduce((a, b) => a + b, 0);
}

/** Cuenta compartida: lo apartado para cada meta y lo que queda libre (nunca negativo). */
export function accountSplit(balanceCents: Cents, goals: { id: string; savedCents: Cents }[]): { goals: { id: string; savedCents: Cents }[]; freeCents: Cents; overCents: Cents } {
  const assigned = goals.reduce((s, g) => s + Math.max(0, g.savedCents), 0);
  const free = balanceCents - assigned;
  return { goals, freeCents: Math.max(0, free), overCents: Math.max(0, -free) };
}

// ───────── Libertad financiera ─────────
// Eres libre cuando tus ingresos pasivos cubren tus gastos. Ingresos pasivos = retiro seguro (4 % al año) de lo invertido
// + rentas que ya entran. Rendimiento por defecto 7 % con 3 % de inflación aparte (~4 % real; decidido el 1 dic 2026). Todo en plata de hoy: el rendimiento real es (1 + rendimiento) / (1 + inflación) − 1.

export type LibertadInput = {
  monthlyExpensesCents: Cents;
  /** Invertido hoy, sin el super o jubilación (eso va en `retirementCents`). */
  investedCents: Cents;
  retirementCents?: Cents;
  /** Rentas que ya entran cada mes (arriendos, dividendos que no se reinvierten). */
  rentsMonthlyCents?: Cents;
  monthlyContributionCents: Cents;
  /** Rendimiento anual en puntos básicos: 600 = 6 %. */
  returnBps?: number;
  inflationBps?: number;
  withdrawalBps?: number;
  maxYears?: number;
};

export type Libertad = {
  /** Invertido que necesitas para que lo pasivo cubra tus gastos. */
  targetCents: Cents;
  passiveMonthlyCents: Cents;
  /** 0–1: ingresos pasivos / gastos. */
  progress: number;
  reached: boolean;
  /** Meses hasta llegar a este ritmo; null si no llegas en `maxYears`. */
  months: number | null;
  /** Lo mismo contando el super o jubilación (que solo se usa a la edad de retiro). */
  monthsWithRetirement: number | null;
};

export const LIBERTAD_DEFAULTS = { returnBps: 700, inflationBps: 300, withdrawalBps: 400, maxYears: 60 } as const;

export function libertad(i: LibertadInput): Libertad {
  const returnBps = i.returnBps ?? LIBERTAD_DEFAULTS.returnBps;
  const inflationBps = i.inflationBps ?? LIBERTAD_DEFAULTS.inflationBps;
  const withdrawalBps = i.withdrawalBps ?? LIBERTAD_DEFAULTS.withdrawalBps;
  const maxMonths = (i.maxYears ?? LIBERTAD_DEFAULTS.maxYears) * 12;
  const rents = Math.max(0, i.rentsMonthlyCents ?? 0);
  const expenses = Math.max(0, i.monthlyExpensesCents);
  const gapYearly = Math.max(0, expenses - rents) * 12;
  const targetCents = withdrawalBps > 0 ? Math.ceil((gapYearly * 10_000) / withdrawalBps) : 0;
  const passive = (invested: number) => Math.round((invested * withdrawalBps) / 10_000 / 12) + rents;
  const passiveMonthlyCents = passive(Math.max(0, i.investedCents));
  const progress = expenses > 0 ? Math.min(1, passiveMonthlyCents / expenses) : 1;
  const reached = expenses === 0 || passiveMonthlyCents >= expenses;

  const real = (1 + returnBps / 10_000) / (1 + inflationBps / 10_000) - 1;
  const monthly = Math.pow(1 + real, 1 / 12) - 1;
  const monthsTo = (start: number): number | null => {
    let v = Math.max(0, start);
    if (v >= targetCents) return 0;
    for (let m = 1; m <= maxMonths; m++) {
      v = v * (1 + monthly) + Math.max(0, i.monthlyContributionCents);
      if (v >= targetCents) return m;
    }
    return null;
  };
  return {
    targetCents, passiveMonthlyCents, progress, reached,
    months: reached ? 0 : monthsTo(i.investedCents),
    monthsWithRetirement: reached ? 0 : monthsTo(i.investedCents + Math.max(0, i.retirementCents ?? 0)),
  };
}

// ───────── Etapas (aprobadas por Jonathan el 1 dic 2026) ─────────
// 1 Seguridad: fondo de emergencia ≥ 3 meses de gastos básicos · 2 Estabilidad: sin deudas de consumo (tarjetas, Afterpay/Zip,
// préstamos personales) · 3 Independencia: ingresos pasivos ≥ gastos básicos · 4 Libertad: ingresos pasivos ≥ todos los gastos.
// Una etapa cuenta como lograda solo si las anteriores también lo están; `current` = la primera que falta (5 = todas).

export type EtapasInput = {
  emergencyFundCents: Cents;
  basicMonthlyCents: Cents;
  /** Saldo de deudas de consumo + tarjetas, en positivo. */
  consumerDebtCents: Cents;
  passiveMonthlyCents: Cents;
  monthlyExpensesCents: Cents;
  fundMonths?: number;
};
export type Etapa = { n: 1 | 2 | 3 | 4; done: boolean; progress: number };

export function etapas(i: EtapasInput): { list: Etapa[]; current: 1 | 2 | 3 | 4 | 5 } {
  const fundTarget = Math.max(0, i.basicMonthlyCents) * (i.fundMonths ?? 3);
  const ratio = (a: number, b: number) => (b <= 0 ? 1 : Math.min(1, Math.max(0, a / b)));
  const raw: [boolean, number][] = [
    [fundTarget > 0 ? i.emergencyFundCents >= fundTarget : i.emergencyFundCents > 0, fundTarget > 0 ? ratio(i.emergencyFundCents, fundTarget) : (i.emergencyFundCents > 0 ? 1 : 0)],
    [i.consumerDebtCents <= 0, i.consumerDebtCents <= 0 ? 1 : 0],
    [i.basicMonthlyCents > 0 && i.passiveMonthlyCents >= i.basicMonthlyCents, ratio(i.passiveMonthlyCents, i.basicMonthlyCents)],
    [i.monthlyExpensesCents > 0 && i.passiveMonthlyCents >= i.monthlyExpensesCents, ratio(i.passiveMonthlyCents, i.monthlyExpensesCents)],
  ];
  let ok = true;
  const list = raw.map(([d, p], k) => { ok = ok && d; return { n: (k + 1) as Etapa["n"], done: ok, progress: p }; });
  const firstMissing = list.find((e) => !e.done);
  return { list, current: firstMissing ? firstMissing.n : 5 };
}

/**
 * Tarjetas contadas dos veces (decidido 1 dic 2026): si la persona tiene tarjetas en Cuentas (saldo negativo), las deudas
 * de tipo "tarjeta" no se restan otra vez del patrimonio. Sin tarjetas en Cuentas, la deuda de tarjeta sí cuenta.
 */
export function withoutDuplicateCards<T extends { kind: string }>(debts: T[], hasCardAccount: boolean): T[] {
  return hasCardAccount ? debts.filter((d) => d.kind !== "card") : debts;
}
