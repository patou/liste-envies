import { normaliser } from "./wish-emoji";

/**
 * Complément du dictionnaire : recherche dans les libellés français d'emojibase (CLDR),
 * chargés à la demande (chunk séparé) seulement pour une envie sans photo que le dictionnaire
 * ne reconnaît pas. Strict : seuls les mots du titre qui sont dans le libellé de l'emoji
 * comptent (pas les mots-clés associés, trop bruités), sinon on garde 🎁.
 */
interface EntreeEmoji {
  emoji: string;
  order: number;
  label: Set<string>;
}

const MOTS_VIDES = new Set(
  "de du des la le les un une et en au aux pour sur avec sans par ou ma mon mes ta ton son sa ses pas plus tres bon petit grand".split(" ")
);
const GROUPES_UTILES = new Set([3, 4, 5, 6, 7]); // nature, nourriture, voyages, activités, objets
const SEUIL = 6; // un mot du titre (poids 2) trouvé dans le libellé (poids 3)

let index: Promise<EntreeEmoji[]> | null = null;

function singulier(mot: string): string {
  return mot.length > 3 && /[sx]$/.test(mot) ? mot.slice(0, -1) : mot;
}

function mots(texte: string | null | undefined): string[] {
  return normaliser(texte)
    .split(" ")
    .filter(m => m.length >= 3 && !MOTS_VIDES.has(m))
    .map(singulier);
}

function charger(): Promise<EntreeEmoji[]> {
  if (!index) {
    index = import("emojibase-data/fr/compact.json").then(module => {
      const donnees = ((module as any).default ?? module) as {
        unicode: string;
        label: string;
        order: number;
        group?: number;
      }[];
      return donnees
        .filter(e => e.group !== undefined && GROUPES_UTILES.has(e.group))
        .map(e => ({ emoji: e.unicode, order: e.order, label: new Set(mots(e.label)) }));
    });
  }
  return index;
}

/** Retourne un emoji, ou null si rien de fiable (l'appelant garde alors son choix). */
export async function emojiComplement(
  titre: string | null | undefined,
  description?: string | null
): Promise<string | null> {
  const motsTitre = mots(titre);
  const motsDescription = mots(description);
  if (motsTitre.length === 0 && motsDescription.length === 0) return null;
  try {
    const entrees = await charger();
    let meilleur: EntreeEmoji | null = null;
    let meilleurScore = 0;
    for (const e of entrees) {
      let score = 0;
      for (const m of motsTitre) if (e.label.has(m)) score += 6;
      for (const m of motsDescription) if (e.label.has(m)) score += 3;
      if (score > meilleurScore || (score === meilleurScore && meilleur && e.order < meilleur.order)) {
        meilleur = e;
        meilleurScore = score;
      }
    }
    return meilleur && meilleurScore >= SEUIL ? meilleur.emoji : null;
  } catch {
    index = null;
    return null;
  }
}
