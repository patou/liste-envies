import { emojiAutomatique, emojisDuDictionnaire, EMOJI_PAR_DEFAUT } from "./wish-emoji";
import { candidatsComplement } from "./emoji-complement";
import { emojiSupporte } from "./emoji-support";

export const NB_SUGGESTIONS = 10;

/**
 * Suggestions d'emoji pour le texte saisi (10 au plus, sans doublon).
 * Le premier est TOUJOURS le choix automatique, celui que verra la carte si le propriétaire ne choisit rien
 * (dictionnaire, puis emojibase par libellé, sinon 🎁). Les suivants sont les emojis proches, par ordre de
 * pertinence : dictionnaire (titre puis description), emojibase par libellé, puis emojibase par mot-clé associé.
 */
export async function suggestionsEmoji(
  titre?: string | null,
  description?: string | null,
  max = NB_SUGGESTIONS
): Promise<string[]> {
  const dictionnaire = emojisDuDictionnaire(titre, description).filter(e => e !== EMOJI_PAR_DEFAUT);
  const { stricts, larges } = await candidatsComplement(titre, description);
  const automatique = emojiAutomatique(titre, description);
  const choixAuto = automatique !== EMOJI_PAR_DEFAUT ? automatique : (stricts[0] ?? EMOJI_PAR_DEFAUT);
  return Array.from(new Set([choixAuto, ...dictionnaire, ...stricts, ...larges]))
    .filter(emojiSupporte)
    .slice(0, max);
}

/** Version immédiate (dictionnaire seul), affichée pendant que emojibase se charge. */
export function suggestionsEmojiRapides(titre?: string | null, description?: string | null, max = NB_SUGGESTIONS): string[] {
  return Array.from(
    new Set([
      emojiAutomatique(titre, description),
      ...emojisDuDictionnaire(titre, description).filter(e => e !== EMOJI_PAR_DEFAUT)
    ])
  )
    .filter(emojiSupporte)
    .slice(0, max);
}
