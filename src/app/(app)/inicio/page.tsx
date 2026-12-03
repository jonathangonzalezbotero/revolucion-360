import type { Metadata } from "next";
import { Suspense } from "react";
import { fill } from "@/i18n";
import { PageHeader, Skeleton } from "@/components/ui/basics";
import { formatDate, weekdayName } from "@/lib/engine";
import { requireUser } from "@/server/session";
import { firstName } from "./lib";
import { M } from "./messages";
import { GoalsSection, TodaySection, YearSection } from "./Sections";

export const metadata: Metadata = { title: "Inicio" };

export default async function InicioPage() {
  const s = await requireUser();
  const m = M[s.locale];
  // Pantalla por partes (Jonathan, 3 dic 2026): el encabezado sale enseguida y el resto llega en tres bloques, en el mismo orden de siempre.
  // Cada bloque pide sus datos (los cargadores en caché se comparten) y los tres se pintan en paralelo.
  return (
    <main className="page">
      <PageHeader title={m.title} eyebrow={<>{fill(m.hello, { name: firstName(s.profile.name) })}<span className="only-desktop"> · {weekdayName(s.today, s.locale)} {formatDate(s.today, s.locale, "day")}</span></>} />
      <Suspense fallback={<Skeleton blocks={[170, 150]} label={s.t.actions.loading} />}>
        <TodaySection s={s} />
      </Suspense>
      <Suspense fallback={<Skeleton blocks={[130]} label={s.t.actions.loading} />}>
        <GoalsSection s={s} />
      </Suspense>
      <Suspense fallback={<Skeleton blocks={[300, 64, 96]} label={s.t.actions.loading} />}>
        <YearSection s={s} />
      </Suspense>
    </main>
  );
}
