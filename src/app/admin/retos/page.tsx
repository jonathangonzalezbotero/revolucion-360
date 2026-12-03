import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Empty } from "@/components/ui/basics";
import { must } from "@/server/data";
import { requireAdmin } from "@/server/session";
import { notReady } from "@/app/(app)/retos/server";
import css from "../_shared/admin.module.css";
import { AdminHeader } from "../_shared/ui";
import { M } from "./messages";
import { AdminRetosView, type ChallengeItem } from "./AdminRetosView";

export const metadata: Metadata = { title: "Retos" };

type Row = Omit<ChallengeItem, "joined" | "done" | "left">;
const COLS = "id, title, description, image, measure, action, wildcards, days, starts_on, audience, group_id, invite_code, points, badge_name, show_board, status, target";

/**
 * Retos del panel (solo el Dueño): lista con SOLO totales (se unieron, terminaron, salieron; `admin_challenge_totals`),
 * editor y "Así lo ve el alumno". Nunca qué hizo cada persona ni montos.
 */
export default async function AdminRetos() {
  const s = await requireAdmin("retos");
  const m = M[s.locale];
  const db = s.supabase as unknown as SupabaseClient; // tablas de la migración 037: sin tipos hasta regenerarlos
  // `categories` es de la migración 047: si aún no está (42703), se lee sin ella y los retos quedan sin categoría.
  const [chRes0, totRes, groupsRes, countriesRes] = await Promise.all([
    db.from("challenges").select(`${COLS}, categories`).order("created_at", { ascending: false }),
    db.rpc("admin_challenge_totals"),
    s.supabase.from("groups").select("id, name").order("name"),
    s.supabase.from("countries").select("categories").eq("enabled", true).order("sort"),
  ]);
  // Categorías de gasto sugeridas (las que se copian a cada cuenta nueva): las opciones del selector de categorías.
  // Son solo nombres de plantilla, nunca las categorías de un usuario.
  const catOptions: string[] = [];
  for (const c of countriesRes.data ?? []) {
    const list = Array.isArray(c.categories) ? (c.categories as { name?: unknown; kind?: unknown }[]) : [];
    for (const x of list) if ((x?.kind === "expense" || x?.kind === "debt") && typeof x.name === "string" && !catOptions.includes(x.name)) catOptions.push(x.name);
  }
  const noCats = chRes0.error?.code === "42703" || chRes0.error?.code === "PGRST204";
  const chRes = noCats ? await db.from("challenges").select(COLS).order("created_at", { ascending: false }) : chRes0;
  if (notReady(chRes.error) || notReady(totRes.error)) {
    return (
      <main className={css.page}>
        <AdminHeader eyebrow={m.eyebrow} title={m.title} />
        <Empty icon="target" title={m.notReadyTitle} text={m.notReadyText} />
      </main>
    );
  }
  const totals = new Map((must(totRes) as { challenge_id: string; joined: number; done: number; left_count: number }[]).map((t) => [t.challenge_id, t]));
  const items: ChallengeItem[] = (must(chRes) as (Omit<Row, "categories"> & { categories?: string[] | null })[]).map((c) => {
    const t = totals.get(c.id);
    return { ...c, categories: c.categories ?? [], joined: t?.joined ?? 0, done: t?.done ?? 0, left: t?.left_count ?? 0 };
  });
  return (
    <main className={css.page}>
      <AdminRetosView m={m} locale={s.locale} today={s.today} items={items} groups={must(groupsRes)} catOptions={catOptions} creator={s.profile.name.trim().split(/\s+/)[0] ?? ""} />
    </main>
  );
}
