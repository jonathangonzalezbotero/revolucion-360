import { ToastProvider } from "@/components/ui/client";
import { TopBar } from "@/components/shell/TopBar";
import { topBarTexts } from "@/components/shell/topbar-texts";
import { getSession, requireUser } from "@/server/session";

// Onboarding y asistente: con sesión, pero sin el menú de la app.
// Quien ya terminó el onboarding y repite el asistente ve arriba la barra fija ("‹ Inicio", campana y panel de la cuenta); quien es nuevo, no.
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const s = (await getSession()) ?? (await requireUser({ allowOnboarding: true }));
  let bar: React.ReactNode = null;
  if (s.profile.onboardingStep === "done") {
    const { count } = await s.supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    const { titles, m } = topBarTexts(s);
    bar = <TopBar locale={s.locale} titles={titles} m={m} name={s.profile.name || s.profile.email} email={s.profile.email} initial={(s.profile.name || s.profile.email).trim().charAt(0).toUpperCase()} unread={(count ?? 0) > 0} canEdit={s.canEdit} isAdmin={s.isAdmin} backHome />;
  }
  return <ToastProvider ptsLabel={s.t.nav.pts}>{bar}{children}</ToastProvider>;
}
