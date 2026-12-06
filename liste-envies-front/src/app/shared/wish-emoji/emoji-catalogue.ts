import { normaliser } from "./wish-emoji";

/**
 * Catalogue complet des emojis (emojibase, libellés et mots-clés en français), pour le sélecteur
 * flottant. Chargé à l'ouverture du sélecteur seulement (chunk séparé).
 */
export interface EmojiCatalogue {
  emoji: string;
  libelle: string;
  /** Mots normalisés (sans accent, minuscules) du libellé. */
  motsLibelle: string[];
  /** Mots normalisés des mots-clés associés. */
  motsCles: string[];
  ordre: number;
}

export interface GroupeEmoji {
  cle: string;
  titre: string;
  /** Emoji qui représente la catégorie dans la barre. */
  icone: string;
  emojis: EmojiCatalogue[];
}

const ICONES: Record<string, string> = {
  "smileys-emotion": "😀",
  "people-body": "🧑",
  "animals-nature": "🐻",
  "food-drink": "🍔",
  "travel-places": "✈️",
  activities: "⚽",
  objects: "💡",
  symbols: "🔣",
  flags: "🏁"
};

const CLE_RECENTS = "liste-envies-emojis-recents";
const NB_RECENTS = 16;

let catalogue: Promise<GroupeEmoji[]> | null = null;

export function chargerCatalogue(): Promise<GroupeEmoji[]> {
  if (!catalogue) {
    catalogue = Promise.all([
      import("emojibase-data/fr/compact.json"),
      import("emojibase-data/fr/messages.json")
    ])
      .then(([compact, messages]) => {
        const donnees = ((compact as any).default ?? compact) as {
          unicode: string;
          label: string;
          order: number;
          group?: number;
          tags?: string[];
        }[];
        const groupes = (((messages as any).default ?? messages).groups ?? []) as {
          key: string;
          message: string;
          order: number;
        }[];
        const mots = (t: string) => normaliser(t).split(" ").filter(Boolean);
        return groupes
          .filter(g => ICONES[g.key])
          .map(g => ({
            cle: g.key,
            titre: g.message.charAt(0).toUpperCase() + g.message.slice(1),
            icone: ICONES[g.key],
            emojis: donnees
              .filter(e => e.group === g.order)
              .map(e => ({
                emoji: e.unicode,
                libelle: e.label,
                motsLibelle: mots(e.label),
                motsCles: (e.tags ?? []).flatMap(mots),
                ordre: e.order
              }))
              .sort((a, b) => a.ordre - b.ordre)
          }));
      })
      .catch(err => {
        catalogue = null;
        throw err;
      });
  }
  return catalogue;
}

/**
 * Recherche dans tous les mots de l'emoji (libellé et mots-clés) : chaque mot saisi doit commencer
 * un mot de l'emoji. Les emojis dont le libellé correspond passent avant ceux qui ne correspondent
 * que par un mot-clé.
 */
export function rechercherEmojis(groupes: GroupeEmoji[], requete: string): EmojiCatalogue[] {
  const mots = normaliser(requete).split(" ").filter(Boolean);
  if (mots.length === 0) return [];
  const trouves: { e: EmojiCatalogue; score: number }[] = [];
  for (const g of groupes) {
    for (const e of g.emojis) {
      let score = 0;
      let tous = true;
      for (const m of mots) {
        if (e.motsLibelle.some(x => x === m)) score += 4;
        else if (e.motsLibelle.some(x => x.startsWith(m))) score += 3;
        else if (e.motsCles.some(x => x === m)) score += 2;
        else if (e.motsCles.some(x => x.startsWith(m))) score += 1;
        else {
          tous = false;
          break;
        }
      }
      if (tous) trouves.push({ e, score });
    }
  }
  return trouves.sort((a, b) => b.score - a.score || a.e.ordre - b.e.ordre).map(x => x.e);
}

export function lireRecents(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLE_RECENTS) ?? "[]");
    return Array.isArray(v) ? v.filter(x => typeof x === "string").slice(0, NB_RECENTS) : [];
  } catch {
    return [];
  }
}

export function ajouterRecent(emoji: string): void {
  try {
    const liste = [emoji, ...lireRecents().filter(e => e !== emoji)].slice(0, NB_RECENTS);
    localStorage.setItem(CLE_RECENTS, JSON.stringify(liste));
  } catch {
    // stockage indisponible : on ignore
  }
}
