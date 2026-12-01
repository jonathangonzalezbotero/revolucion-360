import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Empty, PageHeader } from "@/components/ui/basics";
import { formatDate, formatMoney, weekdayName } from "@/lib/engine";
import { requireUser } from "@/server/session";
import { loadHabit } from "../repaso/data";
import { DayOfPay, type PayRow } from "./DayOfPay";
import { proposeSplit } from "./lib";
import { M } from "./messages";

export const metadata: Metadata = { title: "Día de pago" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function DiaDePagoPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const s = await requireUser();
  if (s.config.menu.plan !== "on") redirect("/inicio");
  const m = M[s.locale];
  const sp = await searchParams;
  const linea = typeof sp.linea === "string" && UUID.test(sp.linea) ? sp.linea : "";
  const habit = linea ? await loadHabit(s) : null;
  const split = habit ? proposeSplit({ incomeLineId: linea, lines: habit.plan.lines, categories: habit.plan.categories, cells: habit.plan.cells, paid: habit.paid, today: s.today }) : null;
  const income = habit?.plan.lines.find((l) => l.id === linea);

  if (!split || !income) {
    return (
      <main className="page">
        <PageHeader title={m.title} />
        <Empty icon="wallet" title={m.emptyTitle} text={m.emptyText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.emptyCta}</Link></Empty>
      </main>
    );
  }

  const money = (c: number) => formatMoney(c, s.fmt);
  const rows: PayRow[] = split.rows.map((r) => ({
    lineId: r.lineId, name: r.name, group: r.group, plannedCents: r.plannedCents, amountCents: r.amountCents, partial: r.partial, coversLastDate: r.coversLastDate,
    sub: r.group === "expense" && r.date ? m.expenseSub.replace("{date}", formatDate(r.date, s.locale, "day")) : r.group === "goal" ? m.goalSub : r.group === "saving" ? m.savingSub : "",
  }));
  return (
    <main className="page" style={{ maxWidth: 560, width: "100%", marginInline: "auto" }}>
      <PageHeader title={m.title} eyebrow={<>{weekdayName(s.today, s.locale)} {formatDate(s.today, s.locale, "day")}</>} />
      <DayOfPay
        t={m} fmt={s.fmt} locale={s.locale} month={s.month} canEdit={s.canEdit}
        incomeName={income.name} incomeCents={split.incomeCents} incomeText={money(split.incomeCents)}
        basedOn={m.basedOn.replace("{date}", formatDate(split.untilDate, s.locale, "day"))}
        rows={rows} dayCents={split.dayCents} shortCents={split.shortCents}
      />
    </main>
  );
}
