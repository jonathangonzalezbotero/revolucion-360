import { must } from "@/server/data";
import type { Session } from "@/server/session";
import { planStartMonth } from "./lib";

/** Mes de inicio del plan de `year` (1–12): el mes de `plan_years.created_at` en la zona del usuario, o enero. Solo lee. */
export async function loadPlanStartMonth(s: Session, year: number): Promise<number> {
  const row = must(await s.supabase.from("plan_years").select("created_at").eq("year", year).maybeSingle());
  return planStartMonth(row?.created_at, year, s.profile.timezone);
}
