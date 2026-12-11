import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { akitaConfig } from "@akita-to-ngrx-signals/core";
import { DemoQuery } from "./demo.query";
import { DemoService } from "./demo.service";
import { DemoStore } from "./demo.store";

describe("DemoService / DemoQuery (données de démonstration)", () => {
  let service: DemoService;
  let store: DemoStore;
  let query: DemoQuery;

  beforeEach(() => {
    akitaConfig({ resettable: true });
    TestBed.resetTestingModule();
    service = TestBed.inject(DemoService);
    store = TestBed.inject(DemoStore);
    query = TestBed.inject(DemoQuery);
    store.reset();
  });

  const all = (p: any, u?: any, a?: boolean) =>
    service.getWishForPrivacy(p, u, a);

  it("propriétaire : peut modifier, ne peut pas participer ni suggérer, sans commentaires", () => {
    for (const p of ["OPEN", "PRIVATE", "PUBLIC"] as const) {
      const items = all(p, "OWNER");
      expect(items.length).toBeGreaterThan(0);
      for (const w of items) {
        expect(w.canEdit).toBe(true);
        expect(w.canParticipate).toBe(false);
        expect(w.canSuggest).toBe(false);
        expect(w.comments).toBeNull();
        expect(w.suggest).toBeFalsy();
      }
    }
  });

  it("propriétaire en liste OPEN/PRIVATE : cache qui a offert quoi ; en PUBLIC : conserve", () => {
    for (const w of all("OPEN", "OWNER")) {
      expect(w.given).toBe(false);
      expect(w.userGiven).toBe(false);
      expect(w.userTake).toEqual([]);
    }
    for (const w of all("PRIVATE", "OWNER")) expect(w.given).toBe(false);
    expect(all("PUBLIC", "OWNER").some(w => w.given)).toBe(true);
  });

  it("forceAnonymous : le propriétaire voit un donateur anonyme sur les envies déjà offertes", () => {
    const items = all("OPEN", "OWNER", true);
    const anon = items.filter(
      w => w.userTake && w.userTake[0] && w.userTake[0].name === "anonymous"
    );
    expect(anon.length).toBeGreaterThan(0);
    for (const w of anon) {
      expect(w.given).toBe(true);
      expect(w.userGiven).toBe(true);
    }
  });

  it("utilisateur inscrit : peut participer, pas modifier, sauf liste PUBLIC (rien affiché)", () => {
    for (const p of ["OPEN", "PRIVATE"] as const) {
      const items = all(p, "REGISTRER");
      expect(items.length).toBeGreaterThan(0);
      for (const w of items) {
        expect(w.canParticipate).toBe(true);
        expect(w.canEdit).toBe(false);
      }
    }
    expect(all("PUBLIC", "REGISTRER")).toEqual([]);
  });

  it("visiteur public : ne voit rien sur OPEN/PRIVATE ; en PUBLIC, lecture seule sans dons", () => {
    expect(all("OPEN", "PUBLIC")).toEqual([]);
    expect(all("PRIVATE", "PUBLIC")).toEqual([]);
    const items = all("PUBLIC", "PUBLIC");
    expect(items.length).toBeGreaterThan(0);
    for (const w of items) {
      expect(w.canEdit).toBe(false);
      expect(w.canParticipate).toBe(false);
      expect(w.given).toBe(false);
      expect(w.userTake).toEqual([]);
    }
  });

  it("utilisateur par défaut = propriétaire, et les données source ne sont pas modifiées", () => {
    const first = all("OPEN");
    expect(first[0].canEdit).toBe(true);
    all("PUBLIC", "PUBLIC");
    expect(all("PUBLIC", "OWNER").some(w => w.given)).toBe(true);
  });

  it("store : add, update (remplace), remove et setWishList, exposés par la requête", () => {
    let items: any[] = [];
    query.selectAll().subscribe(v => (items = v));
    service.add([{ id: 1, date: 1 } as any, { id: 2, date: 2 } as any]);
    expect(items.map(i => i.id)).toEqual([2, 1]); // tri par date décroissante
    service.remove(2);
    expect(items.map(i => i.id)).toEqual([1]);
    service.update([{ id: 7, date: 5 } as any]);
    expect(items.map(i => i.id)).toEqual([7]);
    service.setWishList({ name: "demo" } as any);
    expect(store.getValue().wishList.name).toBe("demo");
    expect(service.get()).toBeUndefined();
  });
});
