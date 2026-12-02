"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { fill } from "@/i18n";
import { formatMoney, type MoneyFormat } from "@/lib/engine";
import { useToast } from "@/components/ui/client";
import { addTx } from "../movimientos/actions";
import { cleanAmount, KEYS, pressKey, splitAmount, splitCategories, topCategories, type CatLite, type Key } from "./lib";
import type { M } from "./messages";
import css from "./registrar.module.css";

type Acc = { id: string; name: string; kind: string };
type Text = (typeof M)["es"];
type Props = { categories: CatLite[]; accounts: Acc[]; counts: Record<string, number>; defaultAccount: string; today: string; fmt: MoneyFormat; text: Text };
type Dup = { description: string; date: string; amountCents: number };

/** Registro rápido: monto con teclado propio, categoría en un toque, guardar. */
export function Quick({ categories, accounts, counts, defaultAccount, today, fmt, text: t }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [type, setType] = useState<"out" | "in">("out");
  const [amount, setAmount] = useState("");
  const [cat, setCat] = useState<string>(() => topCategories(categories, counts, "out")[0]?.id ?? "");
  const [acc, setAcc] = useState(defaultAccount);
  const [date, setDate] = useState(today);
  const [desc, setDesc] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<Dup | null>(null);
  const [error, setError] = useState("");

  const { top, more } = useMemo(() => splitCategories(categories, counts, type), [categories, counts, type]);
  const inTop = top.some((c) => c.id === cat);
  const catName = categories.find((c) => c.id === cat)?.name ?? "";

  const changeType = (next: "out" | "in") => {
    setType(next); setDup(null); setError(""); setShowMore(false);
    setCat(topCategories(categories, counts, next)[0]?.id ?? "");
  };

  const press = (k: Key | string) => { setAmount((a) => pressKey(a, k)); setDup(null); setError(""); };

  // teclado físico (si el foco está en un campo de texto, las teclas son de ese campo)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA")) return;
      if (/^\d$/.test(e.key) || e.key === "." || e.key === ",") { e.preventDefault(); press(e.key); }
      else if (e.key === "Backspace") { e.preventDefault(); press("del"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const leave = () => { if (window.history.length > 1) router.back(); else router.push("/inicio"); };

  const { int, dec } = splitAmount(amount);
  const shown = formatMoney(int * 100, fmt, { cents: false }) + (dec === null ? "" : "." + dec);

  const save = async (force = false) => {
    const clean = cleanAmount(amount);
    if (!clean) return setError(t.needAmount);
    setBusy(true); setError("");
    const r = await addTx({ amount: clean, date, description: desc, accountId: acc || null, toAccountId: null, categoryId: cat || null, lineId: null, type, note: "", repeat: "", force });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (r.data.duplicate) return setDup(r.data.duplicate);
    toast(t.saved, r.points);
    leave();
  };

  return (
    <section className={css.card} aria-labelledby="rr-t">
      <div className={css.top}>
        <h1 id="rr-t" className="sr-only">{t.title}</h1>
        <div role="radiogroup" aria-label={t.type} className={css.seg}>
          <button type="button" role="radio" aria-checked={type === "out"} onClick={() => changeType("out")}>{t.out}</button>
          <button type="button" role="radio" aria-checked={type === "in"} onClick={() => changeType("in")}>{t.in}</button>
        </div>
        <button type="button" className={css.x} aria-label={t.close} onClick={leave}>✕</button>
      </div>

      <div className={css.amount} role="status" aria-live="polite" aria-label={t.amount}>
        <span className="num big" data-in={type === "in"}>{shown}</span>
      </div>

      <div role="radiogroup" aria-label={t.category} className={css.chips}>
        {top.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={cat === c.id} className={css.chip} onClick={() => setCat(cat === c.id ? "" : c.id)}>{c.name}</button>
        ))}
        {showMore ? more.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={cat === c.id} className={css.chip} onClick={() => setCat(cat === c.id ? "" : c.id)}>{c.name}</button>
        )) : !inTop && cat ? <button type="button" role="radio" aria-checked className={css.chip} onClick={() => setCat("")}>{catName}</button> : null}
        {more.length ? <button type="button" className={css.chip} aria-expanded={showMore} onClick={() => setShowMore((v) => !v)}>{showMore ? t.less : t.more}</button> : null}
      </div>
      <p className={css.help}>{t.catHint}</p>

      <div className={css.grid2}>
        <label className={css.fld}>
          {t.account}
          <select className={css.in} value={acc} onChange={(e) => setAcc(e.target.value)}>
            <option value="">{t.noAccount}</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label className={css.fld}>
          {date === today ? `${t.date} · ${t.today}` : t.date}
          <input type="date" className={css.in} value={date} max="9999-12-31" onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>
      <label className={css.fld}>
        {t.desc}
        <input type="text" className={css.in} maxLength={160} placeholder={type === "in" ? t.descPhIn : t.descPhOut} value={desc} onChange={(e) => setDesc(e.target.value)} />
      </label>

      <div className={css.keys} role="group" aria-label={t.keypad}>
        {KEYS.map((k) => (
          <button key={k} type="button" className={`num ${css.key}`} aria-label={k === "del" ? t.del : k === "." ? t.dot : k} onClick={() => press(k)}>{k === "del" ? "⌫" : k}</button>
        ))}
      </div>

      {dup ? (
        <div className={css.dup} role="alert">
          <strong>{t.dupTitle}</strong>
          <span>{fill(t.dupText, { desc: dup.description, date: dup.date, amount: formatMoney(Math.abs(dup.amountCents), fmt) })}</span>
          <div className={css.dupRow}>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => save(true)}>{t.dupForce}</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDup(null)}>{t.dupCancel}</button>
          </div>
        </div>
      ) : null}
      {error ? <p className={css.err} role="alert">{error}</p> : null}

      <button type="button" className="btn" style={{ minHeight: 52, fontSize: 16 }} disabled={busy} onClick={() => save(false)}>{busy ? t.saving : t.save}</button>
      <p className={css.help}>{t.help}</p>
    </section>
  );
}
