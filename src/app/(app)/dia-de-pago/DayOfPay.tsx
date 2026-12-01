"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fill } from "@/i18n";
import { useToast } from "@/components/ui/client";
import { formatMoney, parseMoney, type MoneyFormat } from "@/lib/engine";
import { toggleMark } from "../plan/actions";
import { linesToMark, totals, type SplitRow } from "./lib";
import type { M } from "./messages";

type T = (typeof M)["es"];
export type PayRow = Pick<SplitRow, "lineId" | "name" | "group" | "plannedCents" | "amountCents" | "partial" | "coversLastDate"> & { sub: string };

const DOT: Record<string, string> = { expense: "var(--tinta)", goal: "var(--amarillo-oscuro)", saving: "var(--verde)", day: "var(--naranja)" };
const DAY = "__day";

/** Día de pago: reparto editable del ingreso. Confirmar marca pagadas las filas que quedaron en el plan o por encima. */
export function DayOfPay({ t, fmt, month, canEdit, incomeName, incomeCents, incomeText, basedOn, rows, dayCents, shortCents }: {
  t: T; fmt: MoneyFormat; locale: string; month: number; canEdit: boolean; incomeName: string; incomeCents: number; incomeText: string; basedOn: string;
  rows: PayRow[]; dayCents: number; shortCents: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const money = (c: number) => formatMoney(c, fmt);
  const [text, setText] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(rows.map((r) => [r.lineId, String(r.amountCents / 100)])), [DAY]: String(dayCents / 100) }));
  const [busy, setBusy] = useState(false);

  const cents = (id: string) => Math.max(0, parseMoney(text[id] ?? "") ?? 0);
  const amounts = Object.fromEntries(rows.map((r) => [r.lineId, cents(r.lineId)]));
  const { splitCents, leftCents } = totals(incomeCents, [...rows.map((r) => amounts[r.lineId]), cents(DAY)]);

  const confirm = async () => {
    setBusy(true);
    let n = 0;
    for (const lineId of linesToMark(rows.map((r) => ({ ...r, date: null })), amounts)) {
      const r = await toggleMark({ lineId, month, paid: true });
      if (!r.ok) { setBusy(false); toast(r.error); return; }
      n += 1;
    }
    toast(n ? fill(t.done, { n }) : t.doneNone);
    router.push("/inicio");
  };

  const field = (id: string, name: string, sub: string, dot: string) => (
    <div key={id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderTop: "1px solid var(--linea)" }}>
      <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", flex: "none", background: dot }} />
      <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <label htmlFor={`dp-${id}`} style={{ fontSize: 14, fontWeight: 600 }}>{name}</label>
        <span className="xs muted">{sub}</span>
      </span>
      <input id={`dp-${id}`} className="input input-money num" style={{ width: 110 }} inputMode="decimal" aria-label={fill(t.amountOf, { name })}
        value={text[id] ?? ""} disabled={!canEdit} onChange={(e) => setText((x) => ({ ...x, [id]: e.target.value }))} />
    </div>
  );

  return (
    <>
      <section className="card" aria-labelledby="dp-in" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span className="small muted">{incomeName}</span>
        <h2 id="dp-in" style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          {t.arrived} <span className="num" style={{ display: "block", fontSize: 44, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1.1, color: "var(--verde)" }}>{incomeText}</span>
        </h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.5 }}><strong>{t.explain}</strong></p>
      </section>

      {shortCents > 0 ? (
        <div role="alert" className="card card-tight" style={{ borderColor: "var(--rojo)" }}>
          <strong style={{ color: "var(--rojo)" }}>{fill(t.short, { amount: money(shortCents) })}</strong>
          <p className="small muted" style={{ margin: "4px 0 0" }}>{t.shortSub}</p>
        </div>
      ) : null}

      <section aria-labelledby="dp-r" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="row-between"><h2 id="dp-r" style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>{t.propose}</h2><span className="xs muted">{basedOn}</span></div>
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          {rows.map((r) => field(r.lineId, r.name, r.sub, DOT[r.group]))}
          {field(DAY, t.day, t.daySub, DOT.day)}
        </div>
        <div role="status" className="row-between small muted" style={{ padding: "6px 6px 0" }}>
          <span>{t.split} <strong className="num" style={{ color: "var(--tinta)" }}>{money(splitCents)}</strong> {t.of} <span className="num">{incomeText}</span></span>
          <strong className="num" style={{ color: leftCents < 0 ? "var(--rojo)" : "var(--tinta)" }}>
            {leftCents === 0 ? t.allSplit : leftCents > 0 ? fill(t.unsplit, { amount: money(leftCents) }) : fill(t.over, { amount: money(-leftCents) })}
          </strong>
        </div>
      </section>

      {canEdit ? (
        <>
          <p className="xs muted" style={{ margin: 0, padding: "0 4px", lineHeight: 1.5 }}>{t.note}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button type="button" className="btn" style={{ minHeight: 52, fontSize: 16 }} disabled={busy || leftCents < 0} onClick={confirm} aria-describedby={leftCents < 0 ? "dp-over" : undefined}>{busy ? t.confirming : t.confirm}</button>
            {leftCents < 0 ? <p id="dp-over" role="alert" className="small" style={{ margin: 0, color: "var(--rojo)" }}>{fill(t.over, { amount: money(-leftCents) })}. {t.overFix}</p> : null}
            <Link href="/inicio" className="btn btn-secondary" style={{ border: 0, background: "transparent" }}>{t.notNow}</Link>
          </div>
        </>
      ) : null}
    </>
  );
}
