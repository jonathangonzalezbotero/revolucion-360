import { describe, expect, it } from "vitest";
import { cleanAmount, countByCategory, defaultAccount, pressKey, splitAmount, splitCategories, topCategories, type CatLite } from "../src/app/(app)/registrar/lib";
import { readFileSync } from "node:fs";

const type = (keys: string[]) => keys.reduce(pressKey, "");

describe("teclado", () => {
  it("AC1: 4, 5, punto, 5, 0 da 45.50 y un tercer decimal se ignora", () => {
    expect(type(["4", "5", ".", "5", "0"])).toBe("45.50");
    expect(type(["4", "5", ".", "5", "0", "9"])).toBe("45.50");
  });
  it("punto: uno solo; al inicio queda 0.", () => {
    expect(type(["."])).toBe("0.");
    expect(type(["1", ".", ".", "2"])).toBe("1.2");
    expect(type(["1", ","])).toBe("1.");
  });
  it("sin ceros a la izquierda", () => {
    expect(type(["0", "0", "5"])).toBe("5");
    expect(type(["0", "0"])).toBe("0");
    expect(type(["0", ".", "0", "5"])).toBe("0.05");
  });
  it("borrar", () => {
    expect(type(["1", "2", "del"])).toBe("1");
    expect(type(["del"])).toBe("");
    expect(type(["1", ".", "del"])).toBe("1");
  });
  it("tope de dígitos enteros y teclas raras", () => {
    expect(type(Array(12).fill("9"))).toHaveLength(9);
    expect(pressKey("5", "x")).toBe("5");
  });
  it("cleanAmount y splitAmount", () => {
    expect(cleanAmount("45.")).toBe("45");
    expect(cleanAmount("0")).toBe("");
    expect(cleanAmount("0.00")).toBe("");
    expect(cleanAmount("45.50")).toBe("45.50");
    expect(splitAmount("")).toEqual({ int: 0, dec: null });
    expect(splitAmount("45.")).toEqual({ int: 45, dec: "" });
    expect(splitAmount("45.5")).toEqual({ int: 45, dec: "5" });
  });
});

const cats: CatLite[] = [
  { id: "a", name: "Comida", kind: "expense", sort: 1 }, { id: "b", name: "Café", kind: "expense", sort: 2 },
  { id: "c", name: "Transporte", kind: "expense", sort: 3 }, { id: "d", name: "Salidas", kind: "expense", sort: 4 },
  { id: "e", name: "Súper", kind: "expense", sort: 5 }, { id: "f", name: "Ropa", kind: "expense", sort: 6 },
  { id: "g", name: "Sueldo", kind: "income", sort: 7 }, { id: "h", name: "Extra", kind: "income", sort: 8 },
  { id: "i", name: "Deuda", kind: "debt", sort: 9 },
];

describe("categorías más usadas", () => {
  it("ordena por uso y toma 5 del tipo", () => {
    const counts = countByCategory([{ category_id: "f" }, { category_id: "f" }, { category_id: "f" }, { category_id: "e" }, { category_id: "e" }, { category_id: null }, { category_id: "g" }]);
    expect(counts).toEqual({ f: 3, e: 2, g: 1 });
    expect(topCategories(cats, counts, "out").map((c) => c.id)).toEqual(["f", "e", "a", "b", "c"]);
    expect(topCategories(cats, counts, "in").map((c) => c.id)).toEqual(["g", "h"]);
  });
  it("sin movimientos, por sort", () => {
    expect(topCategories(cats, {}, "out").map((c) => c.id)).toEqual(["a", "b", "c", "d", "e"]);
  });
  it("no muta la lista original", () => {
    const copy = [...cats];
    topCategories(cats, { f: 9 }, "out");
    expect(cats).toEqual(copy);
  });
});

describe("más usadas y resto (Más)", () => {
  it("AC2: gasto = top 5 + resto sin income; sin repetir", () => {
    const { top, more } = splitCategories(cats, { f: 3 }, "out");
    expect(top.map((c) => c.id)).toEqual(["f", "a", "b", "c", "d"]);
    expect(more.map((c) => c.id)).toEqual(["e", "i"]);
    expect(more.some((c) => c.kind === "income")).toBe(false);
  });
  it("ingreso: solo income; sin resto no hay Más", () => {
    const { top, more } = splitCategories(cats, {}, "in");
    expect(top.map((c) => c.id)).toEqual(["g", "h"]);
    expect(more).toEqual([]);
  });
  it("ingreso con más de 5: el resto son solo income", () => {
    const many: CatLite[] = Array.from({ length: 7 }, (_, i) => ({ id: `i${i}`, name: `I${i}`, kind: "income", sort: i }));
    const r = splitCategories([...many, ...cats], {}, "in");
    expect(r.top).toHaveLength(5);
    expect(r.more).toHaveLength(4);
    expect(r.more.every((c) => c.kind === "income")).toBe(true);
  });
});

describe("cuenta por defecto y manifest", () => {
  it("primera banco o efectivo", () => {
    expect(defaultAccount([{ id: "1", kind: "card" }, { id: "2", kind: "cash" }, { id: "3", kind: "bank" }])).toBe("2");
    expect(defaultAccount([{ id: "1", kind: "card" }])).toBe("1");
    expect(defaultAccount([])).toBe("");
  });
  it("AC5: el manifest tiene el atajo a /registrar", () => {
    const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(m.shortcuts[0]).toMatchObject({ name: "Registrar gasto", short_name: "Registrar", url: "/registrar" });
    expect(m.start_url).toBe("/inicio");
  });
});
