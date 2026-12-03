import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { fill } from "@/i18n";
import { Empty, PageHeader, Skeleton } from "@/components/ui/basics";
import { Icon } from "@/components/ui/Icon";
import { monthName } from "@/lib/engine";
import { closureTarget } from "@/server/closure";
import { requireUser } from "@/server/session";
import { FlowTabs } from "@/components/shell/FlowTabs";
import { parsePeriod, periodOfDate, type Period } from "./lib";
import { M } from "./messages";
import { CierreBody } from "./Sections";

export const metadata: Metadata = { title: "Cierre de mes" };

export default async function CierrePage({ searchParams }: { searchParams: Promise<{ anio?: string | string[]; mes?: string | string[] }> }) {
  const s = await requireUser();
  const m = M[s.locale];
  const sp = await searchParams;

  if (s.config.menu.cierre !== "on") {
    return (
      <main className="page">
        <FlowTabs s={s} active="cierre" />
        <PageHeader title={m.title} />
        <Empty icon="check" title={m.soonTitle} text={m.soonText}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.goHome}</Link></Empty>
      </main>
    );
  }
  const today = { year: s.year, month: s.month };
  const asked = parsePeriod(sp.anio, sp.mes, today, periodOfDate(s.profile.createdAt));
  // El mes queda fijo en la dirección: así no cambia debajo del usuario cuando el cierre se guarda y la página se recarga.
  if (!asked) {
    const target = await closureTarget(s);
    const p = target ? { year: target.year, month: target.month } : today;
    redirect(`/cierre?anio=${p.year}&mes=${p.month}`);
  }
  const period: Period = asked;
  const name = monthName(period.month, s.locale);

  // Pantalla por partes: pestañas y encabezado salen enseguida; el cierre llega en su propio bloque.
  // FlowTabs pide `closureTarget` (en caché por petición) en paralelo con los datos del bloque.
  return (
    <main className="page">
      <FlowTabs s={s} active="cierre" />
      <PageHeader title={m.title} eyebrow={<><span className="only-desktop">{fill(m.eyebrow, { month: name, year: period.year })}</span><span className="only-mobile">{fill(m.eyebrowShort, { month: name })}</span></>}>
        <span className="only-mobile"><Link href="/inicio" className="btn btn-secondary" aria-label={m.close} style={{ width: 44, height: 44, padding: 0 }}><Icon name="x" size={20} /></Link></span>
      </PageHeader>
      <Suspense fallback={<Skeleton blocks={[120, 220, 220, 180]} label={s.t.actions.loading} />}>
        <CierreBody s={s} m={m} period={period} />
      </Suspense>
    </main>
  );
}
