import type { Metadata } from "next";
import Link from "next/link";
import { fill } from "@/i18n";
import { Empty, PageHeader } from "@/components/ui/basics";
import { fetchAll, loadAccounts, must } from "@/server/data";
import { requireUser } from "@/server/session";
import { term } from "@/server/terms";
import { Empresa } from "../deudas/Empresa";
import { Impuestos } from "../deudas/Impuestos";
import { companySummary, taxReserveOf, taxStatus, type CompanyClass } from "../deudas/lib";
import { M } from "../deudas/messages";

export const metadata: Metadata = { title: "Impuestos y empresa" };

/**
 * Impuestos y empresa (Jonathan, 3 dic 2026): el apartado para impuestos (ABN) y la cuenta de la empresa, que antes iban
 * dentro de Deudas. Solo le sirven a quien cobra como independiente o tiene empresa: en el menú aparece solo si la usa
 * (`loadTaxesActive`); siempre se puede abrir desde Perfil. Usa el mismo interruptor de admin que Deudas.
 */
export default async function ImpuestosPage() {
  const s = await requireUser();
  const m = M[s.locale];
  if (s.config.menu.deudas !== "on") {
    return (
      <main className="page">
        <PageHeader title={m.taxesPage.title} eyebrow={m.taxesPage.eyebrow} />
        <Empty icon="receipt" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }

  const [taxRes, taxEntries, coEntries, accounts, countryRes] = await Promise.all([
    s.supabase.from("tax_settings").select("enabled, percent_bps").maybeSingle(),
    fetchAll<{ id: string; date: string; kind: string; amount_cents: number; note: string }>((a, b) => s.supabase.from("tax_entries").select("id, date, kind, amount_cents, note").order("date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b)),
    fetchAll<{ id: string; date: string; kind: string; class: string; amount_cents: number; note: string }>((a, b) => s.supabase.from("company_entries").select("id, date, kind, class, amount_cents, note").order("date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(a, b)),
    loadAccounts(s),
    s.supabase.from("countries").select("terms, tax_reserve_enabled, tax_reserve_note").eq("code", s.profile.country).maybeSingle(),
  ]);
  const tax = must(taxRes), countryRow = must(countryRes);
  const countryTerms = (countryRow?.terms ?? {}) as Record<string, string>;
  const taxReserve = taxReserveOf(countryRow);
  const freelance = term(s, "freelance", countryTerms), retirement = term(s, "retirement", countryTerms), taxOffice = term(s, "tax_office", countryTerms);
  const company = term(s, "company", countryTerms);

  const taxList = taxEntries.map((e) => ({ id: e.id, date: e.date, kind: e.kind as "ingreso" | "apartado" | "pago", amountCents: e.amount_cents, note: e.note }));
  const coList = coEntries.map((e) => ({ id: e.id, date: e.date, kind: e.kind as "aporte" | "retiro", cls: e.class as CompanyClass, amountCents: e.amount_cents, note: e.note }));
  const coSum = companySummary(coList.map((e) => ({ date: e.date, kind: e.kind, class: e.cls, amountCents: e.amountCents })), s.year);
  const business = accounts.find((a) => a.kind === "business");
  const coTitle = business?.name || fill(m.coDefault, { company });

  return (
    <main className="page">
      <PageHeader title={m.taxesPage.title} eyebrow={fill(m.taxesPage.eyebrow, { freelance })} />
      {taxReserve.show ? <Impuestos
        note={taxReserve.note} enabled={!!tax?.enabled} percentBps={tax?.percent_bps ?? 0} status={taxStatus(taxList, tax?.percent_bps ?? 0, s.year, s.month)} entries={taxList.slice(0, 8)}
        freelance={freelance} retirement={retirement} taxOffice={taxOffice} year={s.year} today={s.today} canEdit={s.canEdit} m={m} fmt={s.fmt} locale={s.locale}
      /> : null}
      <Empresa
        title={coTitle} summaryLabel={business?.name ? fill(m.coSummaryNamed, { name: business.name }) : m.coSummary}
        note={s.profile.country === "AU" ? fill(m.co7a, { name: business?.name || m.coYours, company }) : m.coNoAdvice}
        retirement={retirement} taxOffice={taxOffice} sum={coSum}
        unclassified={coList.filter((e) => e.kind === "retiro" && e.cls === "sin_clasificar")} recent={coList.slice(0, 8)}
        year={s.year} today={s.today} canEdit={s.canEdit} m={m} fmt={s.fmt} locale={s.locale}
      />
    </main>
  );
}
