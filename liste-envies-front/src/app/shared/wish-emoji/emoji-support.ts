/**
 * Détecte si l'appareil sait dessiner un emoji. Un emoji trop récent pour la police du système
 * s'affiche en carré barré (« tofu »), ou en plusieurs glyphes séparés pour une séquence (ZWJ, drapeau).
 * Test par rendu canvas, résultat gardé en mémoire (un test par emoji, une seule fois).
 *  - emoji d'un seul caractère : son rendu est comparé à celui d'un caractère inexistant (le carré de la police) ;
 *  - séquence : elle doit tenir dans la largeur d'un emoji, sinon elle est éclatée en plusieurs glyphes.
 * Sans canvas (tests, vieux navigateur), tout est considéré comme supporté.
 */
const cache = new Map<string, boolean>();
const TAILLE = 32;
const INEXISTANT = "\u{10FFFE}";

let contexte: CanvasRenderingContext2D | null | undefined;
let rendu: Map<string, string> | undefined;
let largeurReference = 0;
let renduInexistant = "";

function init(): CanvasRenderingContext2D | null {
  if (contexte !== undefined) return contexte;
  contexte = null;
  try {
    if (typeof document === "undefined" || /jsdom|happydom/i.test(navigator.userAgent)) return null;
    const canvas = document.createElement("canvas");
    canvas.width = TAILLE * 3;
    canvas.height = TAILLE * 2;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.textBaseline = "top";
    ctx.font = `${TAILLE}px sans-serif`;
    contexte = ctx;
    rendu = new Map();
    largeurReference = ctx.measureText("😀").width;
    renduInexistant = empreinte(INEXISTANT);
  } catch {
    contexte = null;
  }
  return contexte;
}

function empreinte(texte: string): string {
  const ctx = contexte!;
  ctx.clearRect(0, 0, TAILLE * 3, TAILLE * 2);
  ctx.fillStyle = "#000";
  ctx.fillText(texte, 0, 0);
  const data = ctx.getImageData(0, 0, TAILLE * 3, TAILLE * 2).data;
  let h = "";
  for (let i = 3; i < data.length; i += 4) h += data[i] > 0 ? "1" : "0";
  return h;
}

export function emojiSupporte(emoji: string): boolean {
  const connu = cache.get(emoji);
  if (connu !== undefined) return connu;
  let ok = true;
  const ctx = init();
  if (ctx) {
    try {
      const caracteres = Array.from(emoji).length;
      if (caracteres > 1 && ctx.measureText(emoji).width > largeurReference * 1.5) ok = false;
      else if (empreinte(emoji) === renduInexistant) ok = false;
    } catch {
      ok = true;
    }
  }
  cache.set(emoji, ok);
  return ok;
}

export function filtrerSupportes(emojis: string[]): string[] {
  return emojis.filter(emojiSupporte);
}
