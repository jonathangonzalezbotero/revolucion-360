"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { fill } from "@/i18n";
import { useToast } from "@/components/ui/client";
import { formatMoney, type MoneyFormat } from "@/lib/engine";
import css from "../onboarding.module.css";
import { commitPlan, saveProgress } from "./actions";
import {
  ACCOUNT_KINDS, ASSET_KINDS, averageSummary, BASIC_KEYS, buildDrafts, canSkip, cents, DEBT_KEYS, DEBT_TYPES, GOAL_PLACES, HOME_TYPES, MAX_ROWS, monthlyAverage, partOf, PLATFORMS,
  restOfPlan, summarize, visibleSteps, wealthSummary, withRest,
  type Answers, type Ctx, type DebtType, type ExistingWealth, type Freq, type StepKey,
} from "./lib";
import type { WizardMessages } from "./messages";

type Props = {
  m: WizardMessages; fmt: MoneyFormat; ctx: Ctx; monthLabel: string; redo: boolean; initial: Answers;
  /** Arrancó con el plan que ya tenía: guardar actualiza esas líneas */
  loaded: boolean;
  /** Las líneas del plan del año y su monto en el mes que muestra el resumen */
  existing: { id: string; kind: "income" | "expense"; monthCents: number }[];
  /** Parte 1: lo que ya existe en la cuenta (se muestra, cuenta en el patrimonio y no se toca) */
  wealth: ExistingWealth;
  freelance: string; currencyName: string; familyCategory: string; taxSection: string; taxReserve: boolean; yes: string; no: string;
};
const FREQS: Freq[] = ["weekly", "fortnightly", "monthly"];
const GREEN: React.CSSProperties = { fontSize: 12, color: "var(--verde-fuerte)", fontWeight: 600 };

export function Wizard({ m, fmt, ctx, monthLabel, redo: redoNow, loaded, existing, wealth, initial, freelance, currencyName, familyCategory, taxSection, taxReserve, yes, no }: Props) {
  const router = useRouter();
  const toast = useToast();
  const steps = useMemo(() => visibleSteps(ctx.remesas), [ctx.remesas]);
  const [a, setA] = useState<Answers>(() => (steps.includes(initial.step) ? initial : { ...initial, step: "accounts" }));
  const [redo] = useState(redoNow); // no cambia a mitad de camino, aunque el plan se cree
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false); // ya se creó: los botones no vuelven a encenderse mientras navega

  const idx = steps.indexOf(a.step);
  const isPlan = a.step === "plan";
  const drafts = useMemo(() => buildDrafts(a, ctx), [a, ctx]);
  // Lo que el asistente no cubre de tu plan (líneas que ninguna respuesta cambia), en el mes del resumen.
  const rest = useMemo(() => restOfPlan(existing, drafts), [existing, drafts]);
  // Mientras responde: promedio mensual. En el último paso: el motor, mes real (lo mismo que verá en Inicio).
  const sum = withRest(isPlan ? summarize(drafts, ctx.year, ctx.month) : averageSummary(drafts), rest);
  const known = useMemo(() => new Set(existing.map((l) => l.id)), [existing]);
  const toUpdate = drafts.lines.filter((l) => l.lineId && known.has(l.lineId)).length, toAdd = drafts.lines.length - toUpdate;
  const nLines = (n: number) => (n === 1 ? m.plan.linesOne : fill(m.plan.lines, { n }));
  const money = (c: number) => formatMoney(c, fmt);
  const nw = useMemo(() => wealthSummary(wealth, drafts, ctx.today), [wealth, drafts, ctx.today]);
  const part1 = partOf(a.step) === 1;
  const netLabel = sum.net < 0 ? m.missing : m.surplus;
  // Un ingreso que el asistente no sabe leer (mes a mes, anual, único) sigue en tu plan: también cuenta.
  const hasIncome = drafts.lines.some((l) => l.kind === "income") || existing.some((l) => l.kind === "income");

  const set = (patch: Partial<Answers>) => setA((cur) => ({ ...cur, ...patch }));
  const go = (step: StepKey) => {
    setError("");
    const next = { ...a, step };
    setA(next);
    void saveProgress(next); // el avance se guarda en cada paso
    window.scrollTo({ top: 0 });
  };
  const forward = () => {
    if (a.step === "income" && !hasIncome) return setError(m.errors.income);
    go(steps[idx + 1]);
  };
  const skip = () => go(steps[idx + 1]);
  const commit = (to: "diagnostico" | "plan") => start(async () => {
    if (sent) return;
    setError("");
    const r = await commitPlan({ answers: a, to });
    if (!r.ok) return setError(r.error);
    setSent(true);
    toast(m.done, r.points);
    router.push(r.data.next);
    router.refresh();
  });

  const freqSelect = (id: string, value: Freq, onChange: (f: Freq) => void, label: string) => (
    <>
      <label htmlFor={id} className="sr-only">{label}</label>
      <select id={id} className={css.sel} value={value} onChange={(e) => onChange(e.target.value as Freq)}>
        {FREQS.map((f) => <option key={f} value={f}>{m.freqs[f]}</option>)}
      </select>
    </>
  );
  // Filas donde se abrió "Otra" plataforma (escribir a mano)
  const [other, setOther] = useState<number[]>([]);
  const otherOpen = (i: number, platform: string) => other.includes(i) || (platform !== "" && !(PLATFORMS as readonly string[]).includes(platform));
  const moneyInput = (id: string, value: string, onChange: (v: string) => void, placeholder: string, style?: React.CSSProperties) => (
    <input id={id} className={`${css.inp} num`} type="text" inputMode="decimal" maxLength={20} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={style} />
  );
  const lead = (title: string, text?: string) => (
    <>
      <h2 className={css.wzH2}>{title}</h2>
      {text ? <p style={{ fontSize: 14, color: "var(--gris)", lineHeight: 1.5 }}>{text}</p> : null}
    </>
  );

  const upIncome = (i: number, patch: Partial<Answers["incomes"][number]>) => set({ incomes: a.incomes.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const upExtra = (i: number, patch: Partial<Answers["extraDebts"][number]>) => set({ extraDebts: a.extraDebts.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const upGoal = (i: number, patch: Partial<Answers["goals"][number]>) => set({ goals: a.goals.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const upAccount = (i: number, patch: Partial<Answers["accounts"][number]>) => set({ accounts: a.accounts.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const upInvest = (i: number, patch: Partial<Answers["investments"][number]>) => set({ investments: a.investments.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  // Cuentas donde puede vivir una meta: las que ya tenías y las nuevas (no tarjetas ni de empresa)
  const goalAccounts = [
    ...wealth.accounts.filter((x) => x.kind !== "card" && x.kind !== "business").map((x) => ({ value: x.id, label: x.name })),
    ...a.accounts.filter((x) => x.kind !== "card" && x.kind !== "business").map((x) => ({ value: x.key, label: x.name.trim() || m.accounts.kinds[x.kind] })),
  ];
  // Cuentas que ya tienen meta (existente o de otra fila de este paso): una propia no admite otra meta; si la nueva es propia, tampoco una compartida
  const usedBy = (i: number, own: boolean) => {
    const out = new Map<string, string>();
    for (const g of wealth.goals) if (g.accountId && (own || g.accountMode === "own") && !out.has(g.accountId)) out.set(g.accountId, g.name);
    for (const [j, o] of a.goals.entries()) if (j !== i && o.account && (o.place === "own" || o.place === "shared") && (own || o.place === "own") && !out.has(o.account)) out.set(o.account, o.name.trim() || ctx.labels.goal);
    return out;
  };
  const removeAccount = (i: number) => {
    const key = a.accounts[i].key;
    set({ accounts: a.accounts.filter((_, j) => j !== i), goals: a.goals.map((g) => (g.account === key ? { ...g, account: undefined, place: undefined } : g)) });
  };
  const existingBox = (items: { id: string; name: string; value: string }[]) => (items.length ? (
    <div className={css.card} style={{ gap: 6 }}>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{m.existingTitle}</span>
      {items.map((x) => <div key={x.id} className={css.asideRow}><span>{x.name}</span><span className="num">{x.value}</span></div>)}
      <span className="hint">{m.existingNote}</span>
    </div>
  ) : null);
  const debtName = (k: (typeof DEBT_KEYS)[number]) => ctx.labels.debts[k];

  return (
    <div className={css.wz}>
      <Image className={css.wzLogo} src="/brand/logo-360.webp" alt={m.logoAlt} width={900} height={219} priority style={{ height: 36, width: "auto", alignSelf: "flex-start" }} />
      <div className={css.wzTop}>
        <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}><span className="only-desktop">{m.titleLong}</span><span className="only-mobile">{m.title}</span></span>
<div aria-label={m.stepsLabel} style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", flex: 1, minWidth: 0 }}>
          {([1, 2] as const).map((part) => (
            <div key={part} style={{ display: "flex", flexDirection: "column", gap: 4, flex: part === 1 ? "4 1 180px" : "5 1 200px", minWidth: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: partOf(a.step) === part ? "var(--tinta)" : "var(--gris)" }}>{part === 1 ? m.parts.one : m.parts.two}</span>
              <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", gap: 5 }}>
                {steps.filter((k) => partOf(k) === part).map((k) => {
                  const i = steps.indexOf(k);
                  return <li key={k} aria-current={i === idx ? "step" : undefined} title={m.short[k]} style={{ flex: i === idx ? 2 : 1, height: 6, borderRadius: 3, background: i <= idx ? "var(--tinta)" : "var(--linea-campo)" }}><span className="sr-only">{m.short[k]}</span></li>;
                })}
              </ol>
            </div>
          ))}
        </div>
        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--gris)", whiteSpace: "nowrap" }}>{fill(m.stepOf, { n: idx + 1, total: steps.length })}</span>
      </div>
      {redo ? <div className="banner banner-info"><span style={{ flex: "1 1 280px" }}>{loaded ? fill(m.redoLoaded, { year: ctx.year, month: monthLabel }) : m.redo}</span><Link href="/inicio" className="link">{m.backHome}</Link></div> : null}

      <div className={css.wzCols}>
        <div className={css.wzStrip}>
          {part1 ? (
            <>
              <span style={{ fontSize: 13, color: "var(--gris)" }}>{m.nw.title}</span>
              <strong className="num" style={{ fontSize: 20 }}>{money(nw.totalCents)}</strong>
            </>
          ) : (
            <>
              <span style={{ fontSize: 13, color: "var(--gris)" }}>{fill(m.perMonth, { label: netLabel })}</span>
              <strong className="num" style={{ fontSize: 20 }}>{money(Math.abs(sum.net))}</strong>
            </>
          )}
        </div>

        <main className={css.wzForm}>
          {a.step === "accounts" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {lead(m.accounts.title, m.accounts.text)}
              {existingBox(wealth.accounts.map((x) => ({ id: x.id, name: x.name, value: money(x.balanceCents) })))}
              {a.accounts.map((r, i) => (
                <div key={r.key} className={css.card}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <label htmlFor={`ga-n${i}`} className="sr-only">{m.accounts.name}</label>
                    <input id={`ga-n${i}`} className={css.inp} type="text" maxLength={80} value={r.name} onChange={(e) => upAccount(i, { name: e.target.value })} placeholder={m.accounts.namePh} />
                    <button type="button" className={css.x} aria-label={m.accounts.remove} onClick={() => removeAccount(i)}>×</button>
                  </div>
                  <div role="group" aria-label={m.accounts.type} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {ACCOUNT_KINDS.map((k) => <button key={k} type="button" aria-pressed={r.kind === k} className={`${css.chip} ${css.chipSm}`} onClick={() => upAccount(i, { kind: k })}>{m.accounts.kinds[k]}</button>)}
                  </div>
                  <label htmlFor={`ga-a${i}`} style={{ fontSize: 13, fontWeight: 600 }}>{r.kind === "card" ? m.accounts.balanceCard : m.accounts.balance}</label>
                  {moneyInput(`ga-a${i}`, r.amount, (v) => upAccount(i, { amount: v }), m.amountPh)}
                  <span className="hint">{m.accounts.hints[r.kind]}</span>
                </div>
              ))}
              {a.accounts.length < MAX_ROWS ? <button type="button" className={css.dashed} onClick={() => set({ accounts: [...a.accounts, { key: `n${Math.random().toString(36).slice(2, 10)}`, name: "", kind: "bank", amount: "" }] })}>{m.accounts.add}</button> : null}
            </div>
          ) : null}

          {a.step === "investments" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {lead(m.investments.title, m.investments.text)}
              {existingBox(wealth.assets.map((x) => ({ id: x.id, name: x.name, value: money(x.valueCents) })))}
              {a.investments.map((r, i) => (
                <div key={i} className={css.card}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <label htmlFor={`gn-n${i}`} className="sr-only">{m.investments.name}</label>
                    <input id={`gn-n${i}`} className={css.inp} type="text" maxLength={80} value={r.name} onChange={(e) => upInvest(i, { name: e.target.value })} placeholder={m.investments.namePh} />
                    <button type="button" className={css.x} aria-label={m.investments.remove} onClick={() => set({ investments: a.investments.filter((_, j) => j !== i) })}>×</button>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <label htmlFor={`gn-t${i}`} className="sr-only">{m.investments.type}</label>
                    <select id={`gn-t${i}`} className={css.sel} style={{ flex: 1 }} value={r.kind} onChange={(e) => upInvest(i, { kind: e.target.value as Answers["investments"][number]["kind"] })}>
                      {ASSET_KINDS.map((k) => <option key={k} value={k}>{m.investments.kinds[k]}</option>)}
                    </select>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
                      <label htmlFor={`gn-p${i}`} style={{ fontSize: 13, fontWeight: 600 }}>{m.investments.put}</label>
                      {moneyInput(`gn-p${i}`, r.put, (v) => upInvest(i, { put: v }), "0")}
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
                      <label htmlFor={`gn-a${i}`} style={{ fontSize: 13, fontWeight: 600 }}>{m.investments.value}</label>
                      {moneyInput(`gn-a${i}`, r.amount, (v) => upInvest(i, { amount: v }), r.put || "0")}
                    </div>
                  </div>
                  <span className="hint">{m.investments.valueHint}</span>
                  {!r.belonging ? (
                    <div role="group" aria-label={m.investments.platform} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{m.investments.platform}</span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {PLATFORMS.map((p) => <button key={p} type="button" aria-pressed={r.platform === p} className={`${css.chip} ${css.chipSm}`} onClick={() => { setOther((o) => o.filter((k) => k !== i)); upInvest(i, { platform: r.platform === p ? "" : p }); }}>{p}</button>)}
                        <button type="button" aria-pressed={otherOpen(i, r.platform)} className={`${css.chip} ${css.chipSm}`}
                          onClick={() => { if (otherOpen(i, r.platform)) { setOther((o) => o.filter((k) => k !== i)); upInvest(i, { platform: "" }); } else { setOther((o) => [...o, i]); upInvest(i, { platform: "" }); } }}>{m.investments.platformOther}</button>
                      </div>
                      {otherOpen(i, r.platform) ? <input className={css.inp} type="text" maxLength={40} aria-label={m.investments.platformOtherPh} value={r.platform} onChange={(e) => upInvest(i, { platform: e.target.value })} placeholder={m.investments.platformOtherPh} /> : null}
                    </div>
                  ) : null}
                  <button type="button" role="switch" aria-checked={r.belonging} className={`${css.chip} ${css.chipSm}`} style={{ alignSelf: "flex-start" }}
                    onClick={() => upInvest(i, { belonging: !r.belonging, platform: "", ...(!r.belonging && r.kind !== "property" && r.kind !== "other" ? { kind: "property" as const } : {}) })}>{m.investments.belonging}</button>
                  {r.belonging ? <span className="hint">{m.investments.belongingNote}</span> : null}
                </div>
              ))}
              {a.investments.length < MAX_ROWS ? <button type="button" className={css.dashed} onClick={() => set({ investments: [...a.investments, { name: "", kind: "etf", amount: "", put: "", platform: "", belonging: false }] })}>{m.investments.add}</button> : null}
            </div>
          ) : null}

          {a.step === "income" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {lead(m.income.title, m.income.text)}
              {a.incomes.map((r, i) => (
                <div key={i} className={css.card}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <label htmlFor={`gi-n${i}`} className="sr-only">{m.income.name}</label>
                    <input id={`gi-n${i}`} className={css.inp} type="text" maxLength={80} value={r.name} onChange={(e) => upIncome(i, { name: e.target.value })} placeholder={m.income.namePh} />
                    {a.incomes.length > 1 ? <button type="button" className={css.x} aria-label={m.income.remove} onClick={() => set({ incomes: a.incomes.filter((_, j) => j !== i) })}>×</button> : null}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <label htmlFor={`gi-a${i}`} className="sr-only">{m.amount}</label>
                    {moneyInput(`gi-a${i}`, r.amount, (v) => upIncome(i, { amount: v }), m.amountPh, { flex: 1 })}
                    {freqSelect(`gi-f${i}`, r.freq, (f) => upIncome(i, { freq: f }), m.frequency)}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <label htmlFor={`gi-d${i}`} style={{ fontSize: 13, fontWeight: 600 }}>{m.income.payDate}</label>
                    <input id={`gi-d${i}`} className={css.inp} type="date" value={r.payDate} onChange={(e) => upIncome(i, { payDate: e.target.value })} />
                    <span className="hint">{m.income.payDateHint}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <button type="button" role="switch" aria-checked={r.freelance} className={`${css.chip} ${css.chipSm}`} onClick={() => upIncome(i, { freelance: !r.freelance })}>{fill(m.income.freelance, { term: freelance })}</button>
                    <span className="num" style={GREEN}>{cents(r.amount) > 0 ? fill(m.approx, { amount: money(monthlyAverage(cents(r.amount), r.freq)) }) : ""}</span>
                  </div>
                </div>
              ))}
              {taxReserve && a.incomes.some((r) => r.freelance) ? <p className={css.warn}>{fill(m.income.freelanceNote, { term: freelance, section: taxSection })}</p> : null}
              {a.incomes.length < MAX_ROWS ? <button type="button" className={css.dashed} onClick={() => set({ incomes: [...a.incomes, { name: "", amount: "", freq: "monthly", payDate: "", freelance: false }] })}>{m.income.add}</button> : null}
            </div>
          ) : null}

          {a.step === "home" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {lead(m.home.title)}
              <div role="group" aria-label={m.home.group} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {HOME_TYPES.map((t) => <button key={t} type="button" aria-pressed={a.home.type === t} className={css.chip} onClick={() => set({ home: { ...a.home, type: t } })}>{m.home.types[t]}</button>)}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label htmlFor="gv-a" style={{ fontSize: 13, fontWeight: 600 }}>{m.home.amount}</label>
                <div style={{ display: "flex", gap: 8 }}>
                  {moneyInput("gv-a", a.home.amount, (v) => set({ home: { ...a.home, amount: v } }), m.amountPh, { flex: 1 })}
                  {freqSelect("gv-f", a.home.freq, (f) => set({ home: { ...a.home, freq: f } }), m.frequency)}
                </div>
                <span className="num" style={GREEN}>{fill(m.approx, { amount: money(monthlyAverage(cents(a.home.amount), a.home.freq)) })}</span>
                {a.home.type === "mortgage" ? <span className={css.info} style={{ marginTop: 4 }}>{m.home.mortgageNote}</span> : null}
              </div>
            </div>
          ) : null}

          {a.step === "basics" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {lead(m.basics.title, m.basics.text)}
              {BASIC_KEYS.map((k) => (
                <div key={k} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label htmlFor={`gb-a-${k}`} style={{ fontSize: 13, fontWeight: 600 }}>{m.basics.names[k]}</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {moneyInput(`gb-a-${k}`, a.basics[k].amount, (v) => set({ basics: { ...a.basics, [k]: { ...a.basics[k], amount: v } } }), m.amountPh, { flex: 1 })}
                    {freqSelect(`gb-f-${k}`, a.basics[k].freq, (f) => set({ basics: { ...a.basics, [k]: { ...a.basics[k], freq: f } } }), fill(m.frequencyOf, { name: m.basics.names[k] }))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {a.step === "debts" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {lead(m.debts.title, m.debts.text)}
              {existingBox(wealth.debts.filter((x) => !wealth.coveredDebts.includes(x.id)).map((x) => ({ id: x.id, name: x.name, value: money(x.balanceCents) })))}
              {DEBT_KEYS.map((k) => {
                const d = a.debts[k];
                return (
                  <div key={k} className={css.debtRow} data-on={d.on}>
                    <button type="button" role="checkbox" aria-checked={d.on} className={css.debtToggle} onClick={() => set({ debts: { ...a.debts, [k]: { ...d, on: !d.on } } })}>
                      <span aria-hidden="true" className={css.debtMark}>{d.on ? "✓" : "+"}</span>{debtName(k)}
                    </button>
                    {d.on ? (
                      <>
                        <label htmlFor={`gd-${k}`} className="sr-only">{fill(m.debts.payment, { name: debtName(k) })}</label>
                        {moneyInput(`gd-${k}`, d.amount, (v) => set({ debts: { ...a.debts, [k]: { ...d, amount: v } } }), m.debts.paymentPh, { width: 120, flex: "none" })}
                        {d.lineId ? null : (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, flexBasis: "100%" }}>
                            <label htmlFor={`gd-b-${k}`} className="sr-only">{m.debts.balance}</label>
                            {moneyInput(`gd-b-${k}`, d.balance ?? "", (v) => set({ debts: { ...a.debts, [k]: { ...d, balance: v } } }), m.debts.balancePh, { flex: "1 1 110px" })}
                            <label htmlFor={`gd-r-${k}`} className="sr-only">{m.debts.rate}</label>
                            {moneyInput(`gd-r-${k}`, d.rate ?? "", (v) => set({ debts: { ...a.debts, [k]: { ...d, rate: v } } }), m.debts.ratePh, { width: 110, flex: "1 1 110px" })}
                          </div>
                        )}
                      </>
                    ) : null}
                  </div>
                );
              })}
              {a.extraDebts.map((x, i) => (
                <div key={i} className={css.cardOpen}>
                  <label htmlFor={`gx-n${i}`} style={{ fontSize: 12, fontWeight: 500, color: "var(--gris)" }}>{m.debts.name}</label>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input id={`gx-n${i}`} className={css.inp} type="text" maxLength={80} value={x.name} onChange={(e) => upExtra(i, { name: e.target.value })} placeholder={m.debts.namePh} />
                    <button type="button" className={css.x} aria-label={m.debts.remove} onClick={() => set({ extraDebts: a.extraDebts.filter((_, j) => j !== i) })}>×</button>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <label htmlFor={`gx-t${i}`} className="sr-only">{m.debts.type}</label>
                    <select id={`gx-t${i}`} className={css.sel} style={{ flex: 1 }} value={x.type} onChange={(e) => upExtra(i, { type: e.target.value as DebtType })}>
                      {DEBT_TYPES.map((t) => <option key={t} value={t}>{m.debts.types[t]}</option>)}
                    </select>
                    <label htmlFor={`gx-v${i}`} className="sr-only">{m.debts.monthly}</label>
                    {moneyInput(`gx-v${i}`, x.amount, (v) => upExtra(i, { amount: v }), m.debts.paymentPh, { width: 120, flex: "none" })}
                  </div>
                  {x.lineId ? null : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <label htmlFor={`gx-b${i}`} className="sr-only">{m.debts.balance}</label>
                      {moneyInput(`gx-b${i}`, x.balance ?? "", (v) => upExtra(i, { balance: v }), m.debts.balancePh, { flex: "1 1 110px" })}
                      <label htmlFor={`gx-r${i}`} className="sr-only">{m.debts.rate}</label>
                      {moneyInput(`gx-r${i}`, x.rate ?? "", (v) => upExtra(i, { rate: v }), m.debts.ratePh, { width: 110, flex: "1 1 110px" })}
                    </div>
                  )}
                </div>
              ))}
              {a.extraDebts.length < MAX_ROWS ? <button type="button" className={css.dashed} onClick={() => set({ extraDebts: [...a.extraDebts, { name: "", type: "mortgage", amount: "" }] })}>{m.debts.add}</button> : null}
            </div>
          ) : null}

          {a.step === "family" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {lead(m.family.title)}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                <button type="button" aria-pressed={a.family.on === true} className={css.yesNo} onClick={() => set({ family: { ...a.family, on: true } })}>{yes}</button>
                <button type="button" aria-pressed={a.family.on === false} className={css.yesNo} onClick={() => set({ family: { ...a.family, on: false } })}>{no}</button>
              </div>
              {a.family.on ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <label htmlFor="gr-a" style={{ fontSize: 13, fontWeight: 600 }}>{fill(m.family.amount, { currency: currencyName })}</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    {moneyInput("gr-a", a.family.amount, (v) => set({ family: { ...a.family, amount: v } }), m.amountPh, { flex: 1 })}
                    {freqSelect("gr-f", a.family.freq, (f) => set({ family: { ...a.family, freq: f } }), m.frequency)}
                  </div>
                  <span className="hint">{fill(m.family.note, { category: familyCategory })}</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {a.step === "goals" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {lead(m.goals.title, m.goals.text)}
              {existingBox(wealth.goals.filter((x) => !wealth.coveredGoals.includes(x.id)).map((x) => ({ id: x.id, name: x.name, value: x.accountName ? fill(m.goals.livesIn, { name: x.accountName }) : money(x.targetCents) })))}
              {a.goals.map((g, i) => (
                <div key={i} className={css.card} style={{ gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <label htmlFor={`gm-n${i}`} className="sr-only">{m.goals.name}</label>
                    <input id={`gm-n${i}`} className={css.inp} type="text" maxLength={80} value={g.name} onChange={(e) => upGoal(i, { name: e.target.value })} placeholder={m.goals.namePh} />
                    <button type="button" className={css.x} aria-label={m.goals.remove} onClick={() => set({ goals: a.goals.filter((_, j) => j !== i) })}>×</button>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <label htmlFor={`gm-a${i}`} className="sr-only">{m.goals.amount}</label>
                    {moneyInput(`gm-a${i}`, g.amount, (v) => upGoal(i, { amount: v }), m.goals.amountPh, { flex: 1 })}
                    <label htmlFor={`gm-f${i}`} className="sr-only">{m.goals.date}</label>
                    <input id={`gm-f${i}`} className={css.inp} type="month" min={ctx.today.slice(0, 7)} value={g.date} onChange={(e) => upGoal(i, { date: e.target.value })} style={{ width: 150, flex: "none" }} />
                  </div>
                  {g.lineId ? null : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{m.goals.place}</span>
                      <div role="group" aria-label={m.goals.place} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {GOAL_PLACES.map((pl) => (
                          <button key={pl} type="button" aria-pressed={(g.place ?? "none") === pl} className={`${css.chip} ${css.chipSm}`} onClick={() => upGoal(i, pl === "none" ? { place: undefined, account: undefined } : { place: pl })}>{m.goals.places[pl]}</button>
                        ))}
                      </div>
                      {g.place === "own" || g.place === "shared" ? (
                        goalAccounts.length ? (
                          <>
                            <label htmlFor={`gm-c${i}`} className="sr-only">{m.goals.account}</label>
                            <select id={`gm-c${i}`} className={css.sel} value={g.account ?? ""} onChange={(e) => upGoal(i, { account: e.target.value || undefined })}>
                              <option value="">{m.goals.pick}</option>
                              {goalAccounts.map((x) => {
                                const by = usedBy(i, g.place === "own").get(x.value);
                                return <option key={x.value} value={x.value} disabled={!!by && g.account !== x.value}>{by ? `${x.label} · ${m.goals.usedBy.replace("{goal}", by)}` : x.label}</option>;
                              })}
                            </select>
                          </>
                        ) : <span className="hint">{m.goals.noAccounts}</span>
                      ) : null}
                    </div>
                  )}
                </div>
              ))}
              {a.goals.length < MAX_ROWS ? <button type="button" className={css.dashed} onClick={() => set({ goals: [...a.goals, { name: "", amount: "", date: "" }] })}>{m.goals.add}</button> : null}
            </div>
          ) : null}

          {isPlan ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {lead(toUpdate > 0 ? m.plan.titleLoaded : m.plan.title)}
              {toUpdate > 0 ? (
                <p style={{ fontSize: 14, color: "var(--gris)", lineHeight: 1.5 }}>{m.plan.leadUpdate} <strong style={{ color: "var(--tinta)" }}>{nLines(toUpdate)}</strong>{toAdd > 0 ? <> {m.plan.leadAdd} <strong style={{ color: "var(--tinta)" }}>{nLines(toAdd)}</strong></> : null}. {m.plan.tailLoaded}</p>
              ) : (
                <p style={{ fontSize: 14, color: "var(--gris)", lineHeight: 1.5 }}>{m.plan.lead} <strong style={{ color: "var(--tinta)" }}>{nLines(sum.lines)}</strong> {m.plan.tail}</p>
              )}
              <div className={css.totals}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 12, color: "var(--gris)" }}>{m.plan.in}</span><span className="num" style={{ fontSize: 18, fontWeight: 600 }}>{money(sum.income)}</span></div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 12, color: "var(--gris)" }}>{m.plan.out}</span><span className="num" style={{ fontSize: 18, fontWeight: 600 }}>{money(sum.expense)}</span></div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 12, color: "var(--gris)" }}>{netLabel}</span><span className="num" style={{ fontSize: 18, fontWeight: 600 }}>{money(Math.abs(sum.net))}</span></div>
              </div>
              <span className="hint only-mobile">{fill(m.aside.noteReal, { month: monthLabel })}</span>
              {error || !hasIncome ? <p role="alert" className={css.alert}>{error || m.errors.incomeFirst}</p> : null}
              <button type="button" className={css.cta} disabled={pending || sent || !hasIncome} onClick={() => commit("diagnostico")}>{pending || sent ? (toUpdate > 0 ? m.plan.savingLoaded : m.plan.saving) : m.plan.cta}</button>
              <button type="button" className={css.textLink} disabled={pending || sent || !hasIncome} onClick={() => commit("plan")}>{m.plan.toPlan}</button>
            </div>
          ) : error ? <p role="alert" className={css.alert}>{error}</p> : null}

          <div className={css.wzNav}>
            <button type="button" className={css.back} onClick={() => go(steps[idx - 1])} disabled={pending || sent} style={{ visibility: idx === 0 ? "hidden" : "visible" }}><span aria-hidden="true">‹ </span>{m.nav.back}</button>
            {canSkip(a.step) ? <button type="button" className={css.textLink} onClick={skip}>{m.skip}</button> : null}
            {isPlan ? null : <button type="button" className={css.next} onClick={forward}>{steps[idx + 1] === "plan" ? m.nav.create : m.nav.next}</button>}
          </div>
        </main>

        <aside aria-label={part1 ? m.nw.title : m.aside.title} className={css.wzAside}>
          {part1 ? (
            <>
              <span style={{ fontSize: 13, color: "var(--gris)", fontWeight: 600 }}>{m.nw.title}</span>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{m.nw.today}</span><strong className="num big" style={{ fontSize: 26 }}>{money(nw.totalCents)}</strong>
              </div>
              <div className={css.asideRow} style={{ color: "var(--tinta)" }}><span>{m.nw.accounts}</span><strong className="num">{money(nw.accountsCents)}</strong></div>
              <div className={css.asideRow}><span>{m.nw.cards}</span><span className="num">{money(-nw.cardsCents)}</span></div>
              <div className={css.asideRow}><span>{m.nw.debts}</span><span className="num">{money(-nw.debtsCents)}</span></div>
              <div className={css.asideRow}><span>{m.nw.investments}</span><span className="num">{money(nw.investmentsCents)}</span></div>
              {nw.assetsCents > 0 ? <div className={css.asideRow}><span>{m.nw.belongings}</span><span className="num">{money(nw.assetsCents)}</span></div> : null}
              <span style={{ fontSize: 12, color: "var(--gris)", lineHeight: 1.5 }}>{a.step === "accounts" && a.accounts.some((r) => r.kind === "business") ? m.accounts.hints.business : m.nw.note}</span>
            </>
          ) : (
            <>
          <span style={{ fontSize: 13, color: "var(--gris)", fontWeight: 600 }}>{m.aside.title}</span>
          <div className={css.asideRow} style={{ color: "var(--tinta)" }}><span>{m.aside.in}</span><strong className="num">{money(sum.income)}</strong></div>
          <div className={css.asideRow}><span>{m.aside.home}</span><span className="num">{money(sum.home)}</span></div>
          <div className={css.asideRow}><span>{m.aside.basics}</span><span className="num">{money(sum.basics)}</span></div>
          <div className={css.asideRow}><span>{m.aside.debts}</span><span className="num">{money(sum.debts)}</span></div>
          {ctx.remesas ? <div className={css.asideRow}><span>{m.aside.family}</span><span className="num">{money(sum.family)}</span></div> : null}
          {sum.goals > 0 ? <div className={css.asideRow}><span>{m.aside.goals}</span><span className="num">{money(sum.goals)}</span></div> : null}
          {rest.expense > 0 ? <div className={css.asideRow}><span>{m.aside.rest}</span><span className="num">{money(rest.expense)}</span></div> : null}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1px solid var(--linea)", paddingTop: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{netLabel}</span><strong className="num big" style={{ fontSize: 26 }}>{money(Math.abs(sum.net))}</strong>
          </div>
          <span style={{ fontSize: 12, color: "var(--gris)", lineHeight: 1.5 }}>{isPlan ? fill(m.aside.noteReal, { month: monthLabel }) : m.aside.note}</span>
              <div className={css.asideRow}><span>{m.nw.today}</span><span className="num">{money(nw.totalCents)}</span></div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}