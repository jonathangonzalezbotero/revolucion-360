"use client";
import Link from "next/link";
import { useState } from "react";
import { Empty } from "@/components/ui/basics";
import { fill } from "@/i18n";
import { formatMoney, libertad, LIBERTAD_DEFAULTS, type Cents, type MoneyFormat } from "@/lib/engine";
import { arrival, buildChart, coverageText, pctText, sliderRange } from "./lib";
import type { LibertadMessages } from "./messages";
import s from "./libertad.module.css";

export type Base = { expensesCents: Cents; investedCents: Cents; retirementCents: Cents; rentsCents: Cents; contributionCents: Cents };

type Props = { m: LibertadMessages; locale: "es" | "en"; fmt: MoneyFormat; startYear: number; base: Base; retirement: string; stages: React.ReactNode };

const units = (c: Cents) => Math.round(c / 100);

/** Cabecera, "¿Qué pasa si…?", gráfico y super aparte: todo se recalcula en el navegador con el motor. Las etapas llegan ya hechas. */
export function Libertad({ m, locale, fmt, startYear, base, retirement, stages }: Props) {
  const start = { contribution: units(base.contributionCents), expenses: units(base.expensesCents), rate: LIBERTAD_DEFAULTS.returnBps / 100 };
  const [contribution, setContribution] = useState(start.contribution);
  const [expenses, setExpenses] = useState(start.expenses);
  const [rate, setRate] = useState(start.rate);
  const money = (u: number) => formatMoney(u * 100, fmt);

  const input = {
    monthlyExpensesCents: expenses * 100, investedCents: base.investedCents, retirementCents: base.retirementCents,
    rentsMonthlyCents: base.rentsCents, monthlyContributionCents: contribution * 100, returnBps: Math.round(rate * 100),
  };
  const lib = libertad(input);
  const arr = arrival(lib.months, startYear);
  const arrS = arrival(lib.monthsWithRetirement, startYear);
  const noData = expenses === 0;
  const chart = noData ? null : buildChart({ expensesCents: input.monthlyExpensesCents, investedCents: base.investedCents, rentsMonthlyCents: base.rentsCents, contributionCents: input.monthlyContributionCents, returnBps: input.returnBps }, lib.months, startYear);
  const real = ((1 + input.returnBps / 10_000) / (1 + LIBERTAD_DEFAULTS.inflationBps / 10_000) - 1) * 100;
  const rangeC = sliderRange(base.contributionCents, 2000), rangeE = sliderRange(base.expensesCents, 5000);
  const yieldCents = Math.round((base.investedCents * LIBERTAD_DEFAULTS.withdrawalBps) / 10_000 / 12);
  const rateTxt = pctText(rate, locale);
  const pct = Math.round(lib.progress * 100);
  const pctShown = coverageText(input.monthlyExpensesCents, lib.progress);

  const result = arr.kind === "free" ? m.free : arr.kind === "never" ? m.never : fill(arr.years === 1 ? m.arrivesOne : m.arrives, { year: arr.year, years: arr.years });
  const sub = arr.kind === "free" ? fill(m.freeSub, { expenses: money(expenses) })
    : arr.kind === "never" ? m.neverSub : fill(m.arrivesSub, { contribution: money(contribution), rate: rateTxt, expenses: money(expenses) });
  const chartAria = arr.kind === "year" ? `${m.chartAria}. ${fill(m.chartAriaHit, { year: arr.year })}` : arr.kind === "never" ? `${m.chartAria}. ${m.chartAriaNever}` : m.chartAria;
  const superTxt = base.retirementCents <= 0 ? fill(m.superNone, { retirement })
    : arrS.kind === "free" ? fill(m.superNow, { retirement }) : arrS.kind === "never" ? fill(m.superNo, { retirement }) : fill(m.superYes, { retirement, year: arrS.year });

  return (
    <>
      <section className={s.hero} aria-labelledby="lhd">
        <h2 id="lhd" className={s.def}>{m.defPre}<strong>{m.defStrong}</strong>{m.defPost}</h2>
        <div className={s.cover}>
          <span className={`num big ${s.pct}`}>{pctShown}</span>
          <span className={s.coverText}>{m.coverage}</span>
        </div>
        <div className={s.bar} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={noData ? undefined : pct} aria-label={m.coverage}><div style={{ width: `${noData ? 0 : pct}%` }} /></div>
        <dl className={s.stats}>
          <div><dt>{m.passiveLabel}</dt><dd className="num">{fill(m.perMonth, { amount: formatMoney(lib.passiveMonthlyCents, fmt) })}</dd><dd className={s.note}>{fill(m.passiveNote, { invested: formatMoney(yieldCents, fmt), rents: formatMoney(base.rentsCents, fmt) })}</dd></div>
          <div><dt>{m.expensesLabel}</dt><dd className="num">{fill(m.perMonth, { amount: money(expenses) })}</dd><dd className={s.note}>{m.expensesNote}</dd></div>
          <div><dt>{m.targetLabel}</dt><dd className="num">{formatMoney(lib.targetCents, fmt)}</dd><dd className={s.note}>{m.targetNote}</dd></div>
        </dl>
      </section>

      <div className={s.cols}>
        <section className={s.pace} aria-labelledby="lrd">
          <h2 id="lrd">{m.paceTitle}</h2>
          {noData || !chart ? (
            <Empty icon="trend" title={m.chartEmptyTitle} text={m.chartEmptyText}>
              <div className={s.actions}>
                <Link href="/inversiones" className="btn btn-primary btn-sm">{m.chartEmptyInv}</Link>
                <Link href="/plan" className="btn btn-secondary btn-sm">{m.chartEmptyPlan}</Link>
              </div>
            </Empty>
          ) : (
            <>
              <p role="status" className={`big ${s.result}`}>{result}</p>
              <span className={s.sub}>{sub}</span>
              <figure className={s.chart}>
                <svg role="img" aria-label={chartAria} viewBox="0 0 560 200" preserveAspectRatio="xMidYMid meet">
                  <polyline points={chart.expenses} fill="none" stroke="var(--rojo)" strokeWidth="2" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
                  <polyline points={chart.passive} fill="none" stroke="var(--tinta)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  {chart.hit ? <circle cx={chart.hit.x} cy={chart.hit.y} r="6" fill="var(--amarillo)" stroke="var(--tinta)" strokeWidth="2" /> : null}
                </svg>
                <div className={s.years} aria-hidden="true"><span>{chart.startYear}</span><span>{chart.endYear}</span></div>
                <figcaption>
                  <span><i className={s.lineSolid} aria-hidden="true" />{m.legendPassive}</span>
                  <span><i className={s.lineDash} aria-hidden="true" />{m.legendExpenses}</span>
                </figcaption>
              </figure>
            </>
          )}
        </section>

        <section className={s.panel} aria-labelledby="lwd">
          <div><h2 id="lwd">{m.whatIf}</h2><span className={s.sub}>{m.whatIfSub}</span></div>
          <div className={s.slider}>
            <div><label htmlFor="lib-aporte">{m.contribution}</label><span className="num">{money(contribution)}</span></div>
            <input id="lib-aporte" type="range" min={0} max={rangeC.max} step={rangeC.step} value={contribution} onChange={(e) => setContribution(Number(e.target.value))} />
          </div>
          <div className={s.slider}>
            <div><label htmlFor="lib-gastos">{m.monthlyExpenses}</label><span className="num">{money(expenses)}</span></div>
            <input id="lib-gastos" type="range" min={0} max={rangeE.max} step={rangeE.step} value={expenses} onChange={(e) => setExpenses(Number(e.target.value))} />
          </div>
          <div className={s.slider}>
            <div><label htmlFor="lib-rend">{m.yield}</label><span className="num">{rateTxt}</span></div>
            <input id="lib-rend" type="range" min={0} max={12} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value))} />
          </div>
          <span className={s.note}>{fill(m.realNote, { real: pctText(real, locale) })}</span>
          <button type="button" className="btn btn-secondary" onClick={() => { setContribution(start.contribution); setExpenses(start.expenses); setRate(start.rate); }}>{m.reset}</button>
        </section>
      </div>

      {stages}

      <section className={s.panel} aria-labelledby="lsd">
        <h2 id="lsd" className={s.superH}>{fill(m.superTitle, { retirement })}</h2>
        <span className={s.superText}>{superTxt}</span>
        {base.retirementCents > 0 ? <span className={s.note}>{fill(m.superNote, { retirement, amount: formatMoney(base.retirementCents, fmt) })}</span> : null}
      </section>
    </>
  );
}
