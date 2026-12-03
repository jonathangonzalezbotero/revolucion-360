import { loadPlan, must } from "@/server/data";
import type { Session } from "@/server/session";
import { planStartMonth } from "./lib";

/**
 * Mes de inicio del plan de `year` (1–12): el mes de `plan_years.created_at` en la zona del usuario, o enero. Solo lee.
 * Se puede pedir en la misma ronda que `loadPlan` (en caché por petición): si la fila aún no existía y el plan del año en
 * curso sí tiene líneas, es que este mismo pedido acaba de copiar el año (`ensurePlanYear`), y se lee otra vez.
 */
export async function loadPlanStartMonth(s: Session, year: number): Promise<number> {
  const read = async () => must(await s.supabase.from("plan_years").select("created_at").eq("year", year).maybeSingle());
  const [plan, first] = await Promise.all([loadPlan(s, year), read()]);
  const row = !first && year === s.year && plan.lines.length > 0 ? await read() : first;
  return planStartMonth(row?.created_at, year, s.profile.timezone);
}
