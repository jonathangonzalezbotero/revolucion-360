import { redirect } from "next/navigation";
import { flowHref } from "@/components/shell/nav-lib";
import { requireUser } from "@/server/session";

// El resumen de Flujo de caja ahora es el encabezado del Plan (3 dic 2026): la pestaña abre la primera pantalla del grupo que admin dejó prendida.
export default async function FlujoPage(): Promise<never> {
  const s = await requireUser();
  redirect(flowHref(s.config.menu) ?? "/plan");
}
