import { describe, expect, it } from "vitest";
import { chargerCatalogue, rechercherEmojis } from "./emoji-catalogue";

describe("emoji-catalogue", () => {
  it("charge les catégories sans les composants, avec des centaines d'emojis", async () => {
    const g = await chargerCatalogue();
    expect(g.map(x => x.cle)).not.toContain("component");
    expect(g.reduce((n, x) => n + x.emojis.length, 0)).toBeGreaterThan(1500);
  });
  it("cherche dans le libellé, sans accent", async () => {
    const g = await chargerCatalogue();
    expect(rechercherEmojis(g, "pompe essence").map(e => e.emoji)).toContain("⛽");
    expect(rechercherEmojis(g, "ecole").length).toBeGreaterThan(0);
  });
  it("cherche aussi dans les mots-clés, et le libellé passe avant", async () => {
    const g = await chargerCatalogue();
    const r = rechercherEmojis(g, "gazole").map(e => e.emoji);
    expect(r).toContain("⛽");
    const chat = rechercherEmojis(g, "chat").map(e => e.emoji);
    expect(chat[0]).toMatch(/🐱|🐈|😺/u);
  });
  it("préfixe : « raqu » trouve la raquette, requête vide ou inconnue : rien", async () => {
    const g = await chargerCatalogue();
    expect(rechercherEmojis(g, "raqu").length).toBeGreaterThan(0);
    expect(rechercherEmojis(g, "  ")).toEqual([]);
    expect(rechercherEmojis(g, "zzzqqq")).toEqual([]);
  });
  it("accents : avec ou sans accent, même résultat (école, été, ÉCOLE, bébé)", async () => {
    const g = await chargerCatalogue();
    const liste = (q: string) => rechercherEmojis(g, q).map(e => e.emoji);
    for (const [avec, sans] of [["école", "ecole"], ["été", "ete"], ["ÉCOLE", "ecole"], ["bébé", "bebe"], ["  École  ", "ecole"]]) {
      expect(liste(avec).length).toBeGreaterThan(0);
      expect(liste(avec)).toEqual(liste(sans));
    }
    expect(liste("école")).toContain("🏫");
  });
});
