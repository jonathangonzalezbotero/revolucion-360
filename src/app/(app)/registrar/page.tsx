import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Empty, PageHeader } from "@/components/ui/basics";
import { addDays } from "@/lib/engine";
import { loadAccounts, loadCategories, must } from "@/server/data";
import { requireUser } from "@/server/session";
import { Quick } from "./Quick";
import { countByCategory, defaultAccount } from "./lib";
import { M } from "./messages";

export const metadata: Metadata = { title: "Registro rápido" };

export default async function RegistrarPage() {
  const s = await requireUser();
  const m = M[s.locale];
  if (s.config.menu.movimientos === "off") redirect("/inicio");
  if (s.config.menu.movimientos === "soon" || !s.has("mov")) {
    return (
      <main className="page">
        <PageHeader title={m.title} />
        <Empty icon="mov" title={m.soon.title} text={m.soon.text}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.soon.cta}</Link></Empty>
      </main>
    );
  }
  if (!s.canEdit) {
    return (
      <main className="page">
        <PageHeader title={m.title} />
        <div className="banner"><span>{m.readOnly}</span>{s.plan === "read_only" ? <Link href="/activar" className="link">{s.t.readOnly.cta}</Link> : null}</div>
      </main>
    );
  }

  const [categories, accounts, recent] = await Promise.all([
    loadCategories(s), loadAccounts(s),
    s.supabase.from("transactions").select("category_id").is("deleted_at", null).not("category_id", "is", null).gte("date", addDays(s.today, -90)).lte("date", s.today).limit(5000),
  ]);
  const counts = countByCategory(must(recent));

  return (
    <main className="page">
      <Quick
        categories={categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, sort: c.sort }))}
        accounts={accounts.map((a) => ({ id: a.id, name: a.name, kind: a.kind }))}
        counts={counts} defaultAccount={defaultAccount(accounts)} today={s.today} fmt={s.fmt} text={m}
      />
    </main>
  );
}
