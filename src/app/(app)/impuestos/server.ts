import { cache } from "react";
import type { Session } from "@/server/session";

/**
 * ¿Se muestra "Impuestos y empresa" en el menú y en Patrimonio? (Jonathan, 3 dic 2026: Deudas quedó solo con deudas.)
 * Solo a quien la usa: activó el apartado para impuestos (en el asistente o en la pantalla) o tiene una cuenta de empresa.
 * La pantalla se puede abrir igual desde Perfil ("¿Cobras con ABN o tienes empresa?"). Nunca lanza: si algo falla, no se muestra.
 */
export const loadTaxesActive = cache(async (s: Session): Promise<boolean> => {
  if (s.config.menu.deudas === "off") return false;
  try {
    const [tax, biz] = await Promise.all([
      s.supabase.from("tax_settings").select("enabled").maybeSingle(),
      s.supabase.from("accounts").select("id", { count: "exact", head: true }).eq("kind", "business").is("archived_at", null),
    ]);
    return !!tax.data?.enabled || (biz.count ?? 0) > 0;
  } catch {
    return false;
  }
});
