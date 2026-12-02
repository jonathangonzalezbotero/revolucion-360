/** Lógica pura del registro rápido: teclado numérico y categorías más usadas. */

export const MAX_INT_DIGITS = 9;
export const MAX_DECIMALS = 2;
export const TOP_CATEGORIES = 5;

export type Key = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "del";
export const KEYS: Key[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"];

/** Aplica una tecla al monto escrito (texto como "45.5"). Ignora lo que no cabe: un 3er decimal, un 2º punto, ceros a la izquierda. */
export function pressKey(amount: string, key: Key | string): string {
  if (key === "del") return amount.slice(0, -1);
  if (key === "." || key === ",") return amount.includes(".") ? amount : (amount || "0") + ".";
  if (!/^\d$/.test(key)) return amount;
  const [int, dec] = amount.split(".");
  if (amount.includes(".")) return (dec ?? "").length >= MAX_DECIMALS ? amount : amount + key;
  if (int === "0") return key === "0" ? amount : key; // sin ceros a la izquierda
  return int.length >= MAX_INT_DIGITS ? amount : int + key;
}

/** Monto listo para guardar ("45." → "45"), o "" si no hay un monto mayor que cero. */
export function cleanAmount(amount: string): string {
  const a = amount.endsWith(".") ? amount.slice(0, -1) : amount;
  return a && Number(a) > 0 ? a : "";
}

/** Parte entera, y si hay punto, los decimales escritos (para mostrar "$45." o "$45.50" mientras se teclea). */
export function splitAmount(amount: string): { int: number; dec: string | null } {
  const [i, d] = (amount || "0").split(".");
  return { int: Number(i || 0), dec: amount.includes(".") ? d ?? "" : null };
}

export type CatLite = { id: string; name: string; kind: string; sort: number };

/**
 * Las `n` categorías más usadas del tipo elegido (gasto → expense, ingreso → income).
 * Orden: más movimientos primero; empate o sin movimientos, por `sort` y nombre.
 */
export function topCategories<T extends CatLite>(cats: T[], counts: Record<string, number>, type: "out" | "in", n = TOP_CATEGORIES): T[] {
  const kind = type === "in" ? "income" : "expense";
  return cats
    .filter((c) => c.kind === kind)
    .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || a.sort - b.sort || a.name.localeCompare(b.name))
    .slice(0, n);
}

/**
 * Separa las categorías del tipo elegido en `top` (las más usadas) y `more` (todas las demás del tipo).
 * Gasto: todo lo que no sea `income`; ingreso: solo `income`. Nunca mezcla tipos.
 */
export function splitCategories<T extends CatLite>(cats: T[], counts: Record<string, number>, type: "out" | "in", n = TOP_CATEGORIES): { top: T[]; more: T[] } {
  const top = topCategories(cats, counts, type, n);
  const used = new Set(top.map((c) => c.id));
  const more = cats
    .filter((c) => (type === "in" ? c.kind === "income" : c.kind !== "income") && !used.has(c.id))
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  return { top, more };
}

/** Cuenta movimientos por categoría (ignora los que no tienen). */
export function countByCategory(rows: { category_id: string | null }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.category_id) out[r.category_id] = (out[r.category_id] ?? 0) + 1;
  return out;
}

/** Cuenta por defecto: la primera banco o efectivo; si no hay, la primera que exista. */
export function defaultAccount<T extends { id: string; kind: string }>(accounts: T[]): string {
  return (accounts.find((a) => a.kind === "bank" || a.kind === "cash") ?? accounts[0])?.id ?? "";
}
