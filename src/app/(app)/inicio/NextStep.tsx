"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { fill, type Locale } from "@/i18n";
import { formatDate, formatMoney, type MoneyFormat } from "@/lib/engine";
import { useToast } from "@/components/ui/client";
import { markNextPayment, toggleMark } from "../plan/actions";
import { hideKey, isHiddenToday, nextAction, type DueLine, type IncomeToday } from "./lib";
import type { M } from "./messages";

type T = (typeof M)["es"]["next"];
export type NextStepProps = {
  due: DueLine[]; income: IncomeToday[];
  upcoming: { name: string; date: string; amountCents: number } | null;
  today: string; month: number; t: T; canPlanSplit: boolean;
  fmt: MoneyFormat; locale: Locale;
};

/** Tarjeta protagonista de Inicio mensual: una sola acción a la vez, y al resolverla pasa a la siguiente. */
export function NextStep({ due, income, upcoming, today, month, t, canPlanSplit, fmt: moneyFmt, locale }: NextStepProps) {
  const fmt = (c: number) => formatMoney(c, moneyFmt);
  const dateLabel = (d: string) => formatDate(d, locale, "day");
  const toast = useToast();
  // Resueltos en esta visita, por línea y pago ("lineId:pago"): en un semanal, al marcar un pago vuelve a preguntar por el siguiente.
  const [done, setDone] = useState<Set<string>>(new Set());
  const payKey = (d: { lineId: string; index?: number }) => `${d.lineId}:${d.index ?? 1}`;
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    const h = new Set<string>();
    try { for (const i of income) if (isHiddenToday(localStorage.getItem(hideKey(i.lineId)), today)) h.add(i.lineId); } catch { /* sin almacenamiento */ }
    queueMicrotask(() => setHidden(h));
  }, [income, today]);

  const a = nextAction({ due: due.filter((d) => !done.has(payKey(d))), income: income.filter((i) => !hidden.has(i.lineId)), upcoming, today });

  // Pagos por fecha: en un semanal o quincenal "Ya lo pagué" marca su siguiente pago, no el mes entero.
  const pay = async (lineId: string, name: string, total = 1, index = 1) => {
    setBusy(true);
    const r = total > 1 ? await markNextPayment({ lineId, month, atLeast: index }) : await toggleMark({ lineId, month, paid: true });
    setBusy(false);
    if (!r.ok) { toast(r.error); return; }
    setDone((x) => new Set(x).add(payKey({ lineId, index })));
    setLast(name);
    toast(fill(t.marked, { name }), r.points);
  };
  // "Recibido": un ingreso de un solo pago solo se esconde por hoy (como siempre). Con varios pagos en el mes además marca
  // el siguiente pago como recibido (pagos por fecha).
  const got = async (lineId: string, total = 1, index = 1) => {
    if (total > 1) {
      setBusy(true);
      const r = await markNextPayment({ lineId, month, atLeast: index });
      setBusy(false);
      if (!r.ok) { toast(r.error); return; }
    }
    try { localStorage.setItem(hideKey(lineId), today); } catch { /* solo esta visita */ }
    setHidden((x) => new Set(x).add(lineId));
  };

  const eyebrow = a.kind === "pay" ? (a.when === "late" ? t.eyebrowLate : t.eyebrowToday) : a.kind === "income" ? t.eyebrowIncome : t.eyebrowClear;
  const headline = a.kind === "pay"
    ? fill(a.when === "late" ? t.late : t.today, { day: +a.date.slice(8), name: a.name, amount: fmt(a.amountCents) })
    : a.kind === "income" ? fill(t.income, { name: a.name, amount: fmt(a.amountCents) }) : t.clear;
  const link: React.CSSProperties = { alignSelf: "flex-start", minHeight: 44, display: "inline-flex", alignItems: "center", fontSize: 14, fontWeight: 600, color: "var(--blanco)" };

  return (
    <section role="status" aria-live="polite" aria-label={t.aria} className="dark-block" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {last ? <span style={{ fontSize: 14, fontWeight: 600, color: "var(--verde)" }}>{fill(t.doneLine, { name: last })}</span> : null}
      <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--amarillo)" }}>{eyebrow}</span>
      <strong className="big" style={{ fontSize: 28, lineHeight: 1.15 }}>{headline}</strong>
      {a.kind === "pay" ? <button type="button" className="btn" style={{ minHeight: 52, fontSize: 17 }} disabled={busy} onClick={() => pay(a.lineId, a.name, a.total, a.index)}>{t.paid}</button> : null}
      {a.kind === "income" ? (
        <span className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn" style={{ minHeight: 52, fontSize: 17 }} disabled={busy} onClick={() => got(a.lineId, a.total, a.index)}>{t.got}</button>
          {canPlanSplit ? <Link href={`/dia-de-pago?linea=${a.lineId}`} style={link}>{t.split}</Link> : null}
        </span>
      ) : null}
      {a.kind === "clear" ? (
        <>
          <span style={{ fontSize: 14, color: "var(--oscuro-texto)" }}>{a.next ? fill(t.clearNext, { name: a.next.name, date: dateLabel(a.next.date) }) : t.clearNone}</span>
          <Link href="/hoy" style={link}>{t.seeToday}</Link>
        </>
      ) : null}
    </section>
  );
}
