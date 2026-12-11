import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { WishItem } from "../../../models/WishItem";
import { DemoService } from "./demo.service";

const exemples: WishItem[] = [
  { id: 901, label: "Réservé", userTake: [{ name: "Emma Pelle" }], given: true, userGiven: true,
    comments: [{ text: "Public", type: "PUBLIC" }, { text: "Proches", type: "ALL" },
      { text: "Surprise", type: "PARTICIPANTS" }, { text: "Offrant", type: "OFFERS" }] },
  { id: 902, label: "Suggestion", suggest: true },
  { id: 903, label: "Déjà offert", allreadyGiven: true, given: true }
];

describe("Aperçu des envies selon la visibilité de la liste", () => {
  let service: DemoService;
  beforeEach(() => { service = TestBed.inject(DemoService); });

  it("masque les réservations et suggestions au bénéficiaire d'une liste privée", () => {
    const items = service.getWishForPrivacy(exemples, "PRIVATE");
    expect(items.map(wish => wish.id)).toEqual([901, 903]);
    expect(items[0].userTake).toEqual([]);
    expect(items[0].given).toBe(false);
    expect(items[0].comments.map(c => c.text)).toEqual(["Public", "Proches"]);
    expect(items[1].given).toBe(true);
  });

  it("anonymise les offrants en mode ouvert ou si l'anonymat est forcé", () => {
    expect(service.getWishForPrivacy(exemples, "OPEN")[0].userTake).toEqual([{ name: "anonyme" }]);
    expect(service.getWishForPrivacy(exemples, "PUBLIC", "OWNER", true)[0].userTake).toEqual([{ name: "anonyme" }]);
    expect(service.getWishForPrivacy(exemples, "PUBLIC")[0].userTake).toEqual([{ name: "Emma Pelle" }]);
    expect(exemples[0].userTake).toEqual([{ name: "Emma Pelle" }]);
  });

  it("montre ce que voient un membre invité, un non-membre et un visiteur", () => {
    const invites = service.getWishForPrivacy(exemples, "PRIVATE", "REGISTRER");
    expect(invites).toHaveLength(3);
    expect(invites[0].comments.map(c => c.text)).toEqual(["Public", "Proches", "Surprise", "Offrant"]);
    expect(service.getWishForPrivacy(exemples, "PRIVATE", "LOGGED")).toEqual([]);
    expect(service.getWishForPrivacy(exemples, "OPEN", "PUBLIC")).toEqual([]);
    expect(service.getWishForPrivacy(exemples, "PUBLIC", "PUBLIC").map(wish => wish.id)).toEqual([901, 903]);
  });
});
