// Retos por categoría (3 dic 2026): qué reto invita el Cierre de mes. Funciones puras de src/app/(app)/retos/lib.ts.
import { describe, expect, it } from "vitest";
import { categoryWords, ChallengeInput, matchesCategory, normalizeChallenge, pickReto, splitCategoryWords } from "@/app/(app)/retos/lib";

describe("categoryWords", () => {
  it("separa por coma, quita tildes, mayúsculas, repetidas y palabras de 1 letra", () => {
    expect(categoryWords(" Comida, DELIVERY ,  restaurántes, comida, a, ")).toEqual(["comida", "delivery", "restaurantes"]);
  });
  it("máximo 8 palabras; vacío = []", () => {
    expect(categoryWords("a1,b2,c3,d4,e5,f6,g7,h8,i9,j10")).toHaveLength(8);
    expect(categoryWords("")).toEqual([]);
  });
});

describe("matchesCategory", () => {
  it("busca la palabra dentro del nombre de la categoría, sin tildes ni mayúsculas", () => {
    expect(matchesCategory(["comida"], "Comida y ocio")).toBe(true);
    expect(matchesCategory(["vehiculo"], "Vehículo")).toBe(true);
    expect(matchesCategory(["delivery", "cafe"], "Café afuera")).toBe(true);
    expect(matchesCategory(["comida"], "Transporte")).toBe(false);
    expect(matchesCategory([], "Comida y ocio")).toBe(false);
  });
});

describe("pickReto", () => {
  const delivery = { id: "d", categories: ["comida", "delivery"] };
  const transporte = { id: "t", categories: ["vehiculo", "transporte"] };
  const general = { id: "g", categories: [] as string[] };

  it("se pasó en una categoría con reto propio: ese reto, y se nombra la categoría", () => {
    expect(pickReto([general, transporte, delivery], "Comida y ocio")).toEqual({ reto: delivery, matched: true });
  });
  it("se pasó pero no hay reto de esa categoría: uno general, sin nombrarla", () => {
    expect(pickReto([transporte, general], "Comida y ocio")).toEqual({ reto: general, matched: false });
  });
  it("nunca invita a un reto de otra categoría", () => {
    expect(pickReto([transporte], "Comida y ocio")).toBeNull();
    expect(pickReto([transporte], null)).toBeNull();
  });
  it("no se pasó en nada: uno general", () => {
    expect(pickReto([delivery, general], null)).toEqual({ reto: general, matched: false });
    expect(pickReto([], null)).toBeNull();
  });
});

describe("ChallengeInput: categorías", () => {
  const base = { title: "Sin delivery", image: "meta-emergencia", measure: "checkin", days: 30, audience: "all", points: 30 };
  it("por defecto sin categorías; se guardan limpias", () => {
    expect(ChallengeInput.parse(base).categories).toEqual([]);
    const d = ChallengeInput.parse({ ...base, categories: ["Comida", "Délivery"] });
    expect(normalizeChallenge(d).categories).toEqual(["comida", "delivery"]);
  });
  it("más de 8 palabras no pasa", () => {
    expect(ChallengeInput.safeParse({ ...base, categories: Array.from({ length: 9 }, (_, i) => `w${i}`) }).success).toBe(false);
  });
});

describe("selector de categorías", () => {
  const opts = ["Hogar y básicos", "Comida y ocio", "Vehículo"];
  it("la categoría elegida sirve aunque la persona la haya renombrado más corta", () => {
    expect(matchesCategory(["comida y ocio"], "Comida")).toBe(true);
    expect(matchesCategory(["vehiculo"], "Vehículo y gasolina")).toBe(true);
    expect(matchesCategory(["comida y ocio"], "Hogar")).toBe(false);
  });
  it("al abrir un reto, separa las elegidas de las palabras extra", () => {
    expect(splitCategoryWords(["comida y ocio", "delivery", "vehiculo"], opts)).toEqual({ picked: ["comida y ocio", "vehiculo"], extra: "delivery" });
    expect(splitCategoryWords([], opts)).toEqual({ picked: [], extra: "" });
  });
});
