import { describe, expect, it } from "vitest";
import { suggestionsEmoji, suggestionsEmojiRapides } from "./emoji-suggestions";
import { emojiAutomatique } from "./wish-emoji";

describe("suggestions d'emoji", () => {
  it("le premier est toujours le choix automatique de la carte", async () => {
    for (const t of ["Raquette de tennis", "Un hamster", "Coffret de thé", "Zzzz qqqq", "Casque audio"]) {
      const s = await suggestionsEmoji(t);
      const auto = emojiAutomatique(t);
      if (auto !== "🎁") expect(s[0]).toBe(auto);
    }
  });
  it("10 au plus, sans doublon, sans 🎁 sauf comme choix automatique par défaut", async () => {
    const s = await suggestionsEmoji("Livre de cuisine pour un bébé avec un chien et un vélo", "un gâteau, du café et du vin");
    expect(s.length).toBeLessThanOrEqual(10);
    expect(new Set(s).size).toBe(s.length);
    expect(s.slice(1)).not.toContain("🎁");
  });
  it("rien de reconnu : 🎁 en choix automatique, liste réduite à lui", async () => {
    expect(await suggestionsEmoji("Zzzz qqqq")).toEqual(["🎁"]);
    expect(await suggestionsEmoji("")).toEqual(["🎁"]);
  });
  it("complète avec emojibase quand le dictionnaire ne connaît pas le mot", async () => {
    expect((await suggestionsEmoji("Un hamster"))[0]).toBe("🐹");
    expect(suggestionsEmojiRapides("Un hamster")).toEqual(["🎁"]);
  });
  it("un mot précis passe devant « coffret » (🎁 général)", () => {
    expect(emojiAutomatique("Coffret de thé")).not.toBe("🎁");
  });
});
