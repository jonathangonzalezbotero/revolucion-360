"use client";
import { useEffect, useState } from "react";
import { fill } from "@/i18n";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/client";
import { toggleMark } from "../plan/actions";
import { hideKey, isHiddenToday } from "./lib";
import type { M } from "./messages";

type T = (typeof M)["es"]["paidAsk"];
export type ToPayItem = { lineId: string; name: string; amount: string; amountCents: number };

/** "¿Pagado?": una fila por línea de gasto que vence hoy (o ya venció este mes) y sigue sin pagar. Solo con permiso de editar. */
export function ToPay({ items, month, today, t }: { items: ToPayItem[]; month: number; today: string; t: T }) {
  const toast = useToast();
  const [done, setDone] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const h = new Set<string>();
    try { for (const i of items) if (isHiddenToday(localStorage.getItem(hideKey(i.lineId)), today)) h.add(i.lineId); } catch { /* sin almacenamiento: se muestran todas */ }
    queueMicrotask(() => setHidden(h));
  }, [items, today]);

  const yes = async (i: ToPayItem) => {
    setBusy(i.lineId);
    const r = await toggleMark({ lineId: i.lineId, month, paid: true });
    setBusy(null);
    if (!r.ok) { toast(r.error); return; }
    setDone((x) => new Set(x).add(i.lineId));
    toast(fill(t.marked, { name: i.name }), r.points);
  };
  const no = (i: ToPayItem) => {
    try { localStorage.setItem(hideKey(i.lineId), today); } catch { /* solo esta visita */ }
    setHidden((x) => new Set(x).add(i.lineId));
  };

  return (
    <>
      {items.filter((i) => !done.has(i.lineId) && !hidden.has(i.lineId)).map((i) => (
        <div key={i.lineId} style={{ flexWrap: "wrap" }}>
          <span className="icon-box"><Icon name="receipt" size={19} /></span>
          <span style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 2 }}>
            <strong style={{ fontSize: 15 }}>{fill(t.title, { name: i.name })} · <span className="num">{i.amount}</span></strong>
            <span className="xs muted">{t.sub}</span>
          </span>
          <span className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm" disabled={busy === i.lineId} onClick={() => yes(i)}>{t.yes}</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => no(i)}>{t.no}</button>
          </span>
        </div>
      ))}
    </>
  );
}
