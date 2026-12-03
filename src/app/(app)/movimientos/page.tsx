import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Empty, PageHeader, Skeleton } from "@/components/ui/basics";
import { requireUser } from "@/server/session";
import { FlowTabs } from "@/components/shell/FlowTabs";
import type { Period } from "./Detail";
import type { Query } from "./lib";
import { M } from "./messages";
import { MovimientosBody } from "./Sections";

export const metadata: Metadata = { title: "Control de gastos" };

type SP = Promise<{ [key: string]: string | string[] | undefined }>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MovimientosPage({ searchParams }: { searchParams: SP }) {
  const s = await requireUser();
  const m = M[s.locale];
  if (s.config.menu.movimientos === "off") redirect("/inicio");
  if (s.config.menu.movimientos === "soon") {
    return (
      <main className="page">
        <FlowTabs s={s} active="gastos" />
        <PageHeader title={m.title} />
        <Empty icon="mov" title={m.soon.title} text={m.soon.text}><Link href="/inicio" className="btn btn-secondary btn-sm">{m.soon.cta}</Link></Empty>
      </main>
    );
  }

  const sp = await searchParams;
  const get = (k: string) => { const v = sp[k]; return typeof v === "string" ? v : ""; };
  const review = get("ver") === "revisar";
  const lineId = UUID.test(get("linea")) ? get("linea") : "";
  // (Desde el 25 nov 2026 no hay "niveles": un `?nivel=` viejo se ignora. Marcar pagos fijos vive en el Plan anual.)

  // ───── Periodo y filtros de la dirección ─────
  const anio = Number(get("anio"));
  const year = Number.isInteger(anio) && anio >= 2000 && anio <= 2100 ? anio : s.year;
  const mesRaw = get("mes"), mesN = Number(mesRaw);
  const monthParam = Number.isInteger(mesN) && mesN >= 1 && mesN <= 12 ? mesN : null;
  const kind: Period["kind"] = monthParam ? "month" : mesRaw === "all" ? "year" : review || lineId ? "any" : year === s.year ? "month" : "year";
  const month = kind === "month" ? monthParam ?? s.month : null;
  const query: Query = { anio: year === s.year ? "" : String(year), mes: monthParam ? String(monthParam) : mesRaw === "all" ? "all" : "", ver: review ? "revisar" : "", linea: lineId };

  // Pantalla por partes (Jonathan, 3 dic 2026): las pestañas salen enseguida y la lista llega en su propio bloque.
  return (
    <main className="page">
      <FlowTabs s={s} active="gastos" />
      <Suspense fallback={<Skeleton blocks={[44, 52, 420]} label={s.t.actions.loading} />}>
        <MovimientosBody s={s} m={m} sp={sp} year={year} kind={kind} month={month} query={query} review={review} lineId={lineId} />
      </Suspense>
    </main>
  );
}
