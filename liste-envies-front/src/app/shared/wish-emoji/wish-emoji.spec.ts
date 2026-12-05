import { describe, expect, it } from "vitest";
import {
  couleurFond,
  EMOJI_PAR_DEFAUT,
  emojiAutomatique,
  emojiPourEnvie,
  normaliser
} from "./wish-emoji";

/** [titre, description, emojis acceptables]. Les cas ambigus acceptent plusieurs emojis. */
const CAS: [string, string | null, string[]][] = [
  ["Casque audio Bluetooth", null, ["🎧"]],
  ["Le Seigneur des Anneaux, intégrale", null, ["📚"]],
  ["Vélo de ville bleu", null, ["🚴"]],
  ["Plaid en laine", null, ["🛏️"]],
  ["Livre de cuisine italienne", null, ["🍳", "📚"]],
  ["Baskets Nike Air Max", null, ["👟"]],
  ["Machine à café Nespresso", null, ["☕", "🍳"]],
  ["Lego Star Wars", null, ["🧩"]],
  ["Montre connectée", null, ["⌚"]],
  ["Sac à dos de randonnée", null, ["🥾", "👜"]],
  ["Parfum Chanel N°5", null, ["🧴"]],
  ["Abonnement Netflix", null, ["🎬"]],
  ["Week-end à Rome", null, ["✈️"]],
  ["Tapis de yoga", null, ["🧘"]],
  ["Enceinte JBL", null, ["🎧"]],
  ["Bon pour un massage", null, ["💆"]],
  ["Kindle Paperwhite", null, ["📚"]],
  ["Poussette Yoyo", null, ["🍼"]],
  ["Perceuse sans fil Bosch", null, ["🔧"]],
  ["Jeu de société Catan", null, ["🎲"]],
  ["Écharpe en cachemire", null, ["🧣"]],
  ["Chaussettes de ski", null, ["🧦", "⛷️"]],
  ["Crème de jour", null, ["🧴"]],
  ["Ordinateur portable", null, ["💻"]],
  ["Tente 3 places", null, ["⛺"]],
  ["Appareil photo Fujifilm", null, ["📷"]],
  ["Coque iPhone", null, ["📱"]],
  ["Bouquet de fleurs", null, ["💐", "🌿"]],
  ["Un grand sourire", null, ["🎁"]],
  ["Les chaussures de ma fille", null, ["👟"]],
  ["Guitare électrique", null, ["🎸"]],
  ["Boîte de chocolats", null, ["🍫"]],
  ["Voyage au Japon", null, ["✈️"]],
  ["Imprimante 3D", null, ["💻"]],
  ["Robot aspirateur", null, ["🧹", "🤖"]],
  ["Sèche-cheveux Dyson", null, ["🧴", "💄"]],
  ["Trottinette électrique", null, ["🛴"]],
  ["Serviettes de bain", null, ["🛁"]],
  ["Théière en fonte", null, ["☕"]],
  ["Arrosoir", null, ["🌿"]],
  ["Carte cadeau Fnac", null, ["🎁"]],
  ["Veste de pluie", null, ["☂️", "👕"]],
  ["Cours de poterie", null, ["🎨", "🎓"]],
  ["PS5 manette supplémentaire", null, ["🎮"]],
  ["Cafetière à piston", null, ["☕", "🍳"]],
  ["Un bon livre", null, ["📚"]],
  ["Peluche licorne", null, ["🧸"]],
  ["Place de concert Coldplay", null, ["🎟️"]],
  ["Pull de Noël", null, ["👕", "🎄"]],
  ["Calendrier de l'avent", null, ["🎄"]],
  ["Cadre photo numérique", null, ["🖼️", "📷"]],
  ["Un truc sympa pour la cuisine", null, ["🍳"]],
  ["Couteau de chef japonais", null, ["🍳"]],
  ["Rien de précis", null, ["🎁"]],
  // Titre vague, description parlante : la description doit servir
  ["Pour papa", "<p>Un casque pour écouter ses podcasts</p>", ["🎧"]],
  ["Surprise", "Une paire de baskets taille 42", ["👟"]],
  // Le titre prime sur la description
  ["Plante verte", "Pour mettre dans le salon, avec un joli pot", ["🌿"]],
  ["Whisky", "<p>Un livre sur le whisky aussi</p>", ["🍷"]]
];

describe("emoji automatique pour une envie sans photo", () => {
  it("mesure du taux de bons choix sur une liste réaliste", () => {
    const ratés: string[] = [];
    let bons = 0;
    for (const [titre, description, attendus] of CAS) {
      const choisi = emojiAutomatique(titre, description);
      if (attendus.includes(choisi)) bons++;
      else ratés.push(`${titre} -> ${choisi} (attendu ${attendus.join(" ou ")})`);
    }
    const taux = Math.round((100 * bons) / CAS.length);
    console.log(`EMOJI: ${bons}/${CAS.length} bons choix (${taux} %)`);
    ratés.forEach(r => console.log("EMOJI RATÉ: " + r));
    expect(CAS.length).toBeGreaterThanOrEqual(40);
    expect(taux).toBeGreaterThanOrEqual(80);
  });

  it("repli sur 🎁 quand rien ne correspond, ou pour un texte vide", () => {
    expect(emojiAutomatique("xyzzy qwerty")).toBe(EMOJI_PAR_DEFAUT);
    expect(emojiAutomatique("", null)).toBe(EMOJI_PAR_DEFAUT);
    expect(emojiAutomatique(undefined, undefined)).toBe(EMOJI_PAR_DEFAUT);
  });

  it("insensible à la casse, aux accents et au pluriel", () => {
    expect(emojiAutomatique("CASQUES")).toBe("🎧");
    expect(emojiAutomatique("Écouteurs")).toBe("🎧");
    expect(emojiAutomatique("des jeux de société")).toBe("🎲");
    expect(emojiAutomatique("bijoux")).toBe("💍");
  });

  it("le choix manuel du propriétaire l'emporte, l'automatique sert sinon", () => {
    expect(emojiPourEnvie({ label: "Casque", emoji: "🐶" })).toBe("🐶");
    expect(emojiPourEnvie({ label: "Casque", emoji: "  " })).toBe("🎧");
    expect(emojiPourEnvie({ label: "Casque" })).toBe("🎧");
  });

  it("couleur de fond stable pour un même titre, et valide", () => {
    expect(couleurFond("Vélo")).toBe(couleurFond("vélo "));
    expect(couleurFond("Vélo")).toMatch(/^hsl\(\d{1,3}, 70%, 90%\)$/);
    expect(couleurFond("Vélo")).not.toBe(couleurFond("Livre"));
  });

  it("normaliser retire HTML, accents et ponctuation", () => {
    expect(normaliser("<p>Café&nbsp;Crème !</p>")).toBe("cafe creme");
    expect(normaliser(null)).toBe("");
  });
});
