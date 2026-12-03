import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/ui/basics";
import { fill } from "@/i18n";
import { formatDate, formatMoney } from "@/lib/engine";
import { requireUser } from "@/server/session";
import { loadHabit } from "../repaso/data";
import { cellText } from "../plan/lib";
import { Hoy, type Row } from "./Hoy";
import { buildHoy, hoyItems } from "./lib";
import { M } from "./messages";

export const metadata: Metadata = { title: "Hoy" };

export default async function HoyPage() {
  const s = await requireUser();
  const m = M[s.locale];
  const title = fill(m.title, { date: formatDate(s.today, s.locale, "day") });
  if (s.config.menu.plan !== "on") {
    return (
      <main className="page">
        <PageHeader title={title} />
        <Empty icon="wallet" title={m.off} text={m.offText} />
      </main>
    );
  }
  const habit = await loadHabit(s);
  const v = buildHoy({ today: s.today, lines: habit.lines, cells: habit.plan.cells, fixed: habit.fixed, paid: habit.paid, marks: habit.plan.marks, partial: habit.plan.paidCounts, perPayment: habit.plan.perPayment });
  const money = (c: number) => formatMoney(c, s.fmt);
  const sub = (i: ReturnType<typeof hoyItems>[number]) => {
    const d = formatDate(i.date, s.locale, "day");
    if (i.group === "overdue") return fill(m.dueOn, { date: d });
    if (i.group === "today") return m.dueTodaySub;
    if (i.group === "week") return fill(m.dueWeek, { date: d });
    return i.date === s.today ? m.incomeToday : fill(m.incomeOn, { date: d });
  };
  const row = (i: ReturnType<typeof hoyItems>[number]): Row => ({
    lineId: i.lineId, month: i.month, name: i.name, label: i.total > 1 ? fill(m.nth, { name: i.name, index: i.index, total: i.total }) : i.name,
    amount: money(i.amountCents), sub: sub(i), income: i.group === "income", index: i.index, total: i.total, done: i.done,
  });
  const groups = [
    { key: "overdue", title: m.overdue, tone: "bad" as const, rows: v.overdue.map(row) },
    { key: "today", title: m.dueToday, tone: "warn" as const, rows: v.today.map(row) },
    { key: "week", title: m.week, tone: "plain" as const, rows: v.week.map(row) },
    { key: "income", title: m.income, tone: "plain" as const, rows: v.income.map(row) },
  ].filter((g) => g.rows.length);
  const noDate = v.noDate.flatMap((n) => {
    const l = habit.lines.find((x) => x.id === n.lineId);
    return l ? [{ lineId: n.lineId, name: n.name, sub: fill(m.noDateSub, { amount: money(n.amountCents) }), amount: money(n.amountCents), frequency: l.frequency, categoryId: l.categoryId, year: l.year, amountText: cellText(l.amountCents) || "0" }] : [];
  });
  const next = v.next ? fill(m.allDoneNext, { name: v.next.name, date: formatDate(v.next.date, s.locale, "day") }) : m.allDoneNone;

  return (
    <main className="page" style={{ maxWidth: 560, width: "100%", marginInline: "auto" }}>
      <PageHeader title={title} />
      <Hoy t={m} groups={groups} noDate={noDate} next={next} canEdit={s.canEdit} month={s.month} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, marginTop: 8 }}>
        <Link href="/registrar" className="xs muted" style={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}>{m.loose}</Link>
        <Link href="/repaso" className="xs muted" style={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}>{m.week7}</Link>
      </div>
    </main>
  );
}
