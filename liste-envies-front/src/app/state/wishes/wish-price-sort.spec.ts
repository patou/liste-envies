import { Order } from "@akita-to-ngrx-signals/core";
import { describe, expect, it } from "vitest";
import { priceComparator, priceValue } from "./wish.service";

describe("tri par prix (texte libre)", () => {
  it("extrait le premier nombre", () => {
    expect(priceValue("14,99 €")).toBe(14.99);
    expect(priceValue("Entre 10 et 20 €")).toBe(10);
    expect(priceValue("Environ 100 €")).toBe(100);
    expect(priceValue("1 200 €")).toBe(1200);
    expect(priceValue("gratuit")).toBeNull();
    expect(priceValue(null)).toBeNull();
  });

  it("trie en numérique (9 avant 10 avant 100), les sans prix toujours à la fin", () => {
    const envies: any[] = [
      { label: "c", price: "100 €" },
      { label: "sans", price: null },
      { label: "a", price: "9 €" },
      { label: "b", price: "Entre 10 et 20 €" }
    ];
    const asc = [...envies].sort(priceComparator(Order.ASC)).map(e => e.label);
    expect(asc).toEqual(["a", "b", "c", "sans"]);
    const desc = [...envies]
      .sort(priceComparator(Order.DESC))
      .map(e => e.label);
    expect(desc).toEqual(["c", "b", "a", "sans"]);
  });
});
