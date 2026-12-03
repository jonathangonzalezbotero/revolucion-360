import { redirect } from "next/navigation";
import { clampMonth } from "../../lib";

/**
 * "Plan vs. real" se quitó el 3 dic 2026 (Jonathan): repetía lo que ya hace el Plan anual. Esta dirección queda solo
 * para que los enlaces viejos (favoritos, historial) sigan sirviendo: abre ese mes en el Plan anual.
 */
export default async function MesPage({ params, searchParams }: { params: Promise<{ mes: string }>; searchParams: Promise<{ anio?: string | string[] }> }) {
  const month = clampMonth((await params).mes);
  const raw = (await searchParams).anio;
  const year = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!month) redirect("/plan");
  redirect(`/plan?mes=${month}${Number.isInteger(year) && year >= 2000 && year <= 2100 ? `&anio=${year}` : ""}`);
}
