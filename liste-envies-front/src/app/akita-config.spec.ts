import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { configureAkita } from "./akita-config";
import { WishStore } from "./state/wishes/wish.store";

describe("configureAkita", () => {
  it("rend les stores resettables : changer de liste vide les envies de la liste precedente", () => {
    configureAkita();
    const store = TestBed.inject(WishStore);
    store.upsertMany([{ id: "a", title: "envie de la liste 1" } as any]);
    expect(store.getValue().ids).toEqual(["a"]);

    store.reset();

    expect(store.getValue().ids).toEqual([]);
  });
});
