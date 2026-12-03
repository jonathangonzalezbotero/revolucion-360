"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { fill } from "@/i18n";
import { useToast } from "@/components/ui/client";
import { formatMoney, type Cents, type MoneyFormat } from "@/lib/engine";
import { joinChallenge } from "../retos/actions";
import css from "./cierre.module.css";
import type { CierreText } from "./messages";

/**
 * Reto que se ofrece al cerrar el mes (`pickReto`; solo si la persona no tiene uno activo).
 * `matched` = el reto es de la categoría en que se pasó: solo entonces se nombra la categoría.
 */
export type RetoOffer = { challengeId: string; title: string; how: string; img: string; prize: string; matched: boolean };

/**
 * Invitación a un reto en el Cierre (decidido por Jonathan el 3 dic 2026): el cierre es el momento con más intención del mes.
 * Si se pasó en una categoría, se nombra ("Te pasaste $480 en Comida afuera"); "Me animo" une al reto aquí mismo.
 * "Ahora no" solo la esconde en esta pantalla.
 */
export function RetoInvite({ reto, next, over, fmt, m }: {
  reto: RetoOffer; next: string; over: { name: string; diffCents: Cents } | null; fmt: MoneyFormat; m: CierreText;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [state, setState] = useState<"ask" | "joined" | "hidden">("ask");
  const [error, setError] = useState("");
  if (state === "hidden") return null;
  const join = () => start(async () => {
    setError("");
    const r = await joinChallenge({ challengeId: reto.challengeId });
    if (!r.ok) return setError(r.error);
    setState("joined");
    toast(r.data.text, r.points);
  });
  return (
    <section aria-labelledby="reto-inv-h" className={css.retoInv}>
      <Image src={reto.img} alt="" aria-hidden="true" width={64} height={64} sizes="64px" className={css.retoImg} />
      <div className={css.retoBody}>
        {state === "joined" ? (
          <>
            <h2 id="reto-inv-h" className={css.lfTitle}>{fill(m.retoJoined, { name: reto.title })}</h2>
            <Link href={`/retos?reto=${reto.challengeId}`} className="link small" style={{ fontWeight: 600 }}>{m.retoSee}</Link>
          </>
        ) : (
          <>
            <h2 id="reto-inv-h" className={css.lfTitle}>{fill(m.retoTitle, { next })}</h2>
            <span className={css.lfText}>
              {over && reto.matched ? fill(m.retoHookOver, { name: over.name, amount: formatMoney(over.diffCents, fmt) }) : m.retoHook}
            </span>
            <div className={css.retoCard}>
              <strong>{reto.title}</strong>
              <span className="xs muted">{reto.how}</span>
              <span className="xs muted">{m.retoPrize} <strong>{reto.prize}</strong></span>
            </div>
            <div className={css.lfPicks}>
              <button type="button" className={css.lfGoal} disabled={pending} onClick={join}>{m.retoJoin}</button>
              <Link href="/retos" className={css.lfNo} style={{ display: "inline-flex", alignItems: "center" }}>{m.retoOthers}</Link>
              <button type="button" className={css.lfNo} disabled={pending} onClick={() => setState("hidden")}>{m.notNow}</button>
            </div>
            {error ? <p role="alert" className="error">{error}</p> : null}
          </>
        )}
      </div>
    </section>
  );
}
