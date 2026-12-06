/**
 * Choix automatique, gratuit et hors ligne, d'un emoji pour une envie sans photo.
 *
 * Principe : dictionnaire de mots-clés français (sans accents ni casse, au singulier) vers un
 * emoji. On cherche d'abord dans le titre (expressions, puis mots dans l'ordre), puis dans la
 * description. Si rien ne correspond : 🎁. La couleur de fond est dérivée du titre (stable).
 */

export const EMOJI_PAR_DEFAUT = "🎁";

/** Expressions (plusieurs mots) testées avant les mots seuls, car elles lèvent des ambiguïtés. */
const EXPRESSIONS: [string, string[]][] = [
  ["🍳", ["livre de cuisine", "robot de cuisine", "robot cuiseur", "batterie de cuisine", "ustensile de cuisine", "couteau de cuisine"]],
  ["📱", ["coque de telephone", "coque telephone", "chargeur de telephone"]],
  ["🧸", ["peluche", "doudou"]],
  ["🎮", ["jeu video", "carte cadeau jeu"]],
  ["🎲", ["jeu de societe", "jeu de cartes", "jeu de plateau"]],
  ["🧩", ["jeu de construction"]],
  ["🍷", ["coffret vin", "bouteille de vin", "cave a vin"]],
  ["💆", ["bon massage", "bon spa", "bon pour un massage", "bon pour un spa"]],
  ["🚴", ["velo electrique", "velo de course", "velo de ville", "vtt"]],
  ["👟", ["chaussure de sport", "chaussure de course", "chaussure de randonnee"]],
  ["🥾", ["chaussure de marche"]],
  ["🛏️", ["linge de lit", "drap housse", "housse de couette"]],
  ["🕯️", ["bougie parfumee"]],
  ["🎟️", ["place de concert", "place de cinema", "place de theatre", "billet de concert", "billet de train", "billet d avion"]],
  ["✈️", ["billet d avion", "week end", "weekend", "voyage"]],
  ["🍼", ["biberon", "tetine"]],
  ["🔧", ["boite a outils", "caisse a outils"]],
  ["🥊", ["gant de boxe", "boxe", "sac de frappe"]],
  ["🐶", ["collier pour chien", "collier chien", "manteau pour chien"]]
];

/** Mots seuls (singulier, sans accents). */
const MOTS: [string, string[]][] = [
  // Lecture, culture
  ["📚", ["livre", "roman", "bd", "manga", "bande dessinee", "encyclopedie", "dictionnaire", "biographie", "lecture", "liseuse", "kindle"]],
  ["🎬", ["film", "dvd", "bluray", "cinema", "serie", "netflix"]],
  ["🎵", ["musique", "cd", "vinyle", "disque", "album", "chanson"]],
  ["🎧", ["casque", "ecouteur", "airpods", "enceinte", "baffle", "hifi"]],
  ["🎸", ["guitare", "ukulele", "basse", "violon", "piano", "clavier", "batterie", "flute", "saxophone", "instrument"]],
  ["🎨", ["peinture", "pinceau", "aquarelle", "dessin", "crayon", "feutre", "palette", "toile", "carnet de croquis"]],
  ["📷", ["appareil photo", "photo", "camera", "reflex", "polaroid", "gopro", "objectif"]],
  ["🔭", ["telescope", "jumelle", "microscope"]],
  // Jeux, enfants
  ["🎮", ["console", "manette", "playstation", "xbox", "nintendo", "switch", "ps5", "ps4", "videogame"]],
  ["🎲", ["jeu", "monopoly", "echec", "scrabble", "domino", "tarot"]],
  ["🧩", ["puzzle", "lego", "playmobil", "construction", "kapla", "duplo"]],
  ["🧸", ["peluche", "nounours", "poupee", "jouet", "barbie"]],
  ["🚗", ["voiture", "auto", "circuit", "camion", "moto"]],
  ["🍼", ["bebe", "naissance", "poussette", "couche", "berceau", "layette", "body", "pyjama bebe"]],
  ["🛴", ["trottinette", "skateboard", "skate", "roller", "patin"]],
  // Mode, beauté
  ["👟", ["basket", "sneaker", "chaussure", "running", "botte", "bottine", "sandale", "mocassin"]],
  ["👕", ["tshirt", "t shirt", "chemise", "pull", "sweat", "polo", "vetement", "veste", "manteau", "doudoune", "robe", "jupe", "pantalon", "jean", "short", "maillot"]],
  ["🧣", ["echarpe", "echarpe", "bonnet", "gant", "cache cou", "foulard", "chale", "mitaine"]],
  ["👜", ["sac", "sacoche", "cartable", "pochette", "maroquinerie", "portefeuille", "valise", "besace"]],
  ["⌚", ["montre", "bracelet", "horloge", "reveil"]],
  ["💍", ["bague", "collier", "bijou", "boucle d oreille", "pendentif", "alliance", "diamant"]],
  ["👓", ["lunette", "lunettes"]],
  ["💄", ["maquillage", "rouge a levre", "mascara", "vernis", "palette maquillage", "fond de teint"]],
  ["🧴", ["parfum", "creme", "soin", "shampoing", "gel douche", "huile", "serum", "lotion", "eau de toilette", "deodorant"]],
  ["🪒", ["rasoir", "tondeuse", "barbe"]],
  ["🕯️", ["bougie", "encens", "diffuseur"]],
  // Maison, cuisine
  ["🍳", ["cuisine", "poele", "casserole", "marmite", "cocotte", "wok", "cuiseur", "mixeur", "blender", "batteur", "friteuse", "airfryer", "thermomix", "spatule", "planche a decouper", "couteau", "moule", "robot", "cookeo", "grille pain", "bouilloire", "cafetiere", "expresso", "nespresso"]],
  ["☕", ["cafe", "the", "tasse", "mug", "theiere", "infusion"]],
  ["🍷", ["vin", "champagne", "whisky", "biere", "cocktail", "rhum", "gin", "alcool", "verre", "carafe", "apero"]],
  ["🍫", ["chocolat", "bonbon", "confiserie", "gateau", "patisserie", "biscuit", "praline", "macaron"]],
  ["🍽️", ["assiette", "vaisselle", "couvert", "service", "plat", "bol", "restaurant", "diner", "repas"]],
  ["🛏️", ["lit", "matelas", "oreiller", "couette", "drap", "plaid", "couverture", "coussin", "traversin", "chambre"]],
  ["🛋️", ["canape", "fauteuil", "sofa", "pouf", "meuble", "table", "chaise", "etagere", "commode", "bureau", "bibliotheque", "tabouret"]],
  ["💡", ["lampe", "luminaire", "ampoule", "lustre", "applique", "guirlande"]],
  ["🖼️", ["cadre", "tableau", "affiche", "poster", "decoration", "deco", "vase", "miroir"]],
  ["🌿", ["plante", "pot", "jardin", "jardinage", "arrosoir", "graine", "fleur", "bouquet", "orchidee", "bonsai", "potager", "terreau"]],
  ["🧹", ["aspirateur", "balai", "menage", "serpillere", "nettoyage", "robot aspirateur"]],
  ["🧺", ["lessive", "machine a laver", "lave linge", "seche linge", "fer a repasser", "panier"]],
  ["🔧", ["outil", "perceuse", "visseuse", "marteau", "tournevis", "scie", "bricolage", "cle", "ponceuse", "etabli"]],
  ["🛁", ["bain", "baignoire", "serviette", "peignoir", "douche", "salle de bain"]],
  // Technologie
  ["💻", ["ordinateur", "ordi", "laptop", "macbook", "pc", "tablette", "ipad", "ecran", "souris", "clavier", "disque dur", "ssd", "imprimante", "webcam"]],
  ["📱", ["telephone", "iphone", "smartphone", "portable", "samsung", "pixel", "coque", "chargeur", "batterie externe", "powerbank"]],
  ["📺", ["television", "tv", "projecteur", "videoprojecteur", "chromecast", "decodeur"]],
  ["🤖", ["robot", "drone", "arduino", "raspberry", "domotique", "alexa"]],
  ["🔌", ["cable", "prise", "adaptateur", "multiprise", "rallonge"]],
  // Sport, loisirs, plein air
  ["🚴", ["velo", "cyclisme", "casque velo", "vtt", "bicyclette"]],
  ["⚽", ["football", "foot", "ballon", "rugby", "basketball", "handball", "volley", "volleyball"]],
  ["🎾", ["tennis", "raquette", "badminton", "padel", "ping pong", "squash"]],
  ["🏊", ["natation", "piscine", "maillot de bain", "palme", "masque de plongee", "plongee", "lunettes de natation"]],
  ["🏃", ["course", "jogging", "marathon", "trail", "footing"]],
  ["🧘", ["yoga", "pilates", "meditation", "tapis de yoga", "fitness", "gym", "musculation", "haltere", "tapis de sport"]],
  ["⛷️", ["ski", "snowboard", "luge", "raquettes a neige", "combinaison de ski"]],
  ["🥾", ["randonnee", "rando", "trek", "trekking", "bivouac", "sac a dos"]],
  ["⛺", ["tente", "camping", "duvet", "hamac", "sac de couchage", "camp"]],
  ["🎣", ["peche", "canne a peche", "moulinet", "leurre"]],
  ["⛳", ["golf", "club de golf"]],
  ["🏄", ["surf", "planche", "paddle", "kayak", "voile", "wetsuit", "combinaison"]],
  ["🏋️", ["velo d appartement", "rameur", "tapis de course", "kettlebell"]],
  ["🔦", ["lampe torche", "frontale", "lampe frontale"]],
  // Animaux
  ["🐶", ["chien", "laisse", "collier chien", "croquette", "niche", "gamelle", "chiot"]],
  ["🐱", ["chat", "litiere", "griffoir", "chaton"]],
  ["🐟", ["aquarium", "poisson"]],
  ["🐴", ["cheval", "equitation", "selle"]],
  // Voyages, sorties
  ["✈️", ["avion", "vol", "aeroport", "vacances", "sejour", "croisiere", "escapade", "city trip", "citytrip", "hotel", "gite", "airbnb"]],
  ["🚆", ["train", "sncf", "interrail"]],
  ["🗺️", ["carte", "guide", "atlas", "globe", "itineraire"]],
  ["🎟️", ["concert", "spectacle", "theatre", "opera", "festival", "billet", "place", "entree", "musee", "parc", "zoo", "expo", "exposition"]],
  ["💆", ["massage", "spa", "thalasso", "hammam", "sauna", "bien etre", "institut", "manucure", "coiffeur", "coiffure"]],
  ["🍕", ["pizza", "burger", "sushi", "kebab", "tacos", "pate", "cuisinier", "traiteur", "brunch", "glace"]],
  ["🍷", ["degustation", "oenologie", "cave", "brasserie", "bar"]],
  ["🎂", ["anniversaire", "gateau d anniversaire", "bougie d anniversaire", "fete"]],
  // Fêtes, divers
  ["🎄", ["noel", "sapin", "calendrier de l avent", "creche", "pere noel"]],
  ["💐", ["mariage", "marie", "saint valentin", "amour", "romantique", "couple", "lune de miel", "fiancaille"]],
  ["🏡", ["maison", "appartement", "immobilier", "loyer", "demenagement", "deco maison"]],
  ["🚗", ["permis", "pneu", "autoradio", "gps", "siege auto", "vehicule", "garage"]],
  ["💰", ["argent", "cagnotte", "participation", "chèque", "cheque", "enveloppe", "euro", "epargne", "tirelire"]],
  ["🎁", ["carte cadeau", "bon cadeau", "coffret"]],
  ["🎓", ["diplome", "etude", "ecole", "formation", "cours", "universite", "rentree", "stylo", "cahier", "trousse", "agenda", "papeterie", "calculatrice"]],
  ["🏍️", ["casque moto", "blouson moto", "scooter"]],
  ["🧶", ["tricot", "laine", "crochet", "couture", "machine a coudre", "tissu", "broderie", "pelote", "aiguille"]],
  ["🎭", ["deguisement", "costume", "masque", "carnaval", "magie", "marionnette"]],
  ["🔥", ["barbecue", "plancha", "brasero", "cheminee", "poele a bois", "bois", "allume feu", "allume feu"]],
  ["☂️", ["parapluie", "impermeable", "k way", "kway", "poncho"]],
  ["🕶️", ["soleil", "plage", "bronzage", "creme solaire", "lunettes de soleil"]],
  ["🪑", ["balancoire", "hamac jardin", "salon de jardin", "transat", "parasol"]],
  ["🧳", ["bagage", "sac de voyage", "trousse de toilette", "pochette de voyage", "malle"]],
  ["🌙", ["nuit", "veilleuse", "pyjama", "sommeil", "reveil lumineux"]],
  ["🧦", ["chaussette", "collant", "slip", "sous vetement", "boxer", "lingerie", "pantoufle", "chausson"]]
];

/** Emoji proposés dans le sélecteur du propriétaire. */
/** Emojis génériques proposés à la suite des suggestions. */
export const EMOJIS_GENERIQUES: string[] = ["🎁", "🎉", "⭐", "❤️"];

export const EMOJIS_PROPOSES: string[] = [
  "🎁", "📚", "🎬", "🎵", "🎧", "🎸", "🎨", "📷",
  "🎮", "🎲", "🧩", "🧸", "🍼", "🚗", "🚴", "⚽",
  "👟", "👕", "🧣", "👜", "⌚", "💍", "💄", "🧴",
  "🍳", "☕", "🍷", "🍫", "🍕", "🎂", "🛏️", "🛋️",
  "💡", "🖼️", "🌿", "🧹", "🔧", "💻", "📱", "📺",
  "✈️", "⛺", "🥾", "🏊", "🧘", "🎟️", "💆", "🐶",
  "🐱", "🎄", "💐", "🏡", "🎓", "🧶", "🔥", "💰"
];

function retirerHtml(texte: string): string {
  return texte.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ");
}

/** Minuscules, sans accents, sans ponctuation, mots séparés par un espace. */
export function normaliser(texte: string | null | undefined): string {
  if (!texte) return "";
  return retirerHtml(texte)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Singulier approximatif : « jeux » -> « jeu », « chaussures » -> « chaussure ». */
function singulier(mot: string): string {
  if (mot.length > 3 && (mot.endsWith("s") || mot.endsWith("x"))) {
    return mot.slice(0, -1);
  }
  return mot;
}

function formes(texte: string): string[] {
  return texte.split(" ").filter(Boolean);
}

const INDEX_EXPRESSIONS: [string, string][] = EXPRESSIONS.flatMap(([emoji, liste]) =>
  liste.map(k => [normaliser(k), emoji] as [string, string])
).sort((a, b) => b[0].length - a[0].length);

const INDEX_MOTS = new Map<string, string>();
// Les mots listés d'abord gagnent en cas de doublon (premier emoji déclaré).
for (const [emoji, liste] of MOTS) {
  for (const k of liste) {
    const n = normaliser(k);
    if (!n.includes(" ")) {
      const cle = singulier(n);
      if (!INDEX_MOTS.has(cle)) INDEX_MOTS.set(cle, emoji);
    }
  }
}
const INDEX_MOTS_COMPOSES: [string, string][] = MOTS.flatMap(([emoji, liste]) =>
  liste.map(k => normaliser(k)).filter(n => n.includes(" ")).map(n => [n, emoji] as [string, string])
).sort((a, b) => b[0].length - a[0].length);

/** Tous les emojis du dictionnaire qui correspondent, dans l'ordre de priorité (le premier est le choix de `chercher`). */
function chercherTous(texteNormalise: string): string[] {
  if (!texteNormalise) return [];
  const entoure = ` ${texteNormalise} `;
  const contient = (expr: string) =>
    entoure.includes(` ${expr} `) || entoure.includes(` ${expr}s `) || entoure.includes(` ${expr}x `);
  const trouves: string[] = [];
  for (const [expr, emoji] of INDEX_EXPRESSIONS) {
    if (contient(expr)) trouves.push(emoji);
  }
  for (const [expr, emoji] of INDEX_MOTS_COMPOSES) {
    if (contient(expr)) trouves.push(emoji);
  }
  for (const mot of formes(texteNormalise)) {
    const emoji = INDEX_MOTS.get(singulier(mot));
    if (emoji) trouves.push(emoji);
  }
  return trouves;
}

function chercher(texteNormalise: string): string | null {
  return chercherTous(texteNormalise)[0] ?? null;
}

/**
 * Emojis du dictionnaire proches du texte saisi, sans doublon : ceux du titre d'abord,
 * puis ceux de la description. Le premier est toujours le choix de `emojiAutomatique`.
 */
export function emojisDuDictionnaire(titre?: string | null, description?: string | null): string[] {
  return Array.from(new Set([...chercherTous(normaliser(titre)), ...chercherTous(normaliser(description))]));
}

/** Emoji choisi automatiquement : titre d'abord, puis description, sinon 🎁. */
export function emojiAutomatique(titre?: string | null, description?: string | null): string {
  // 🎁 dans le dictionnaire veut dire « cadeau en général » (coffret, cadeau...) : un mot plus précis passe devant.
  const precis = (t: string) => chercherTous(normaliser(t)).find(e => e !== EMOJI_PAR_DEFAUT);
  return (titre ? precis(titre) : undefined) ?? (description ? precis(description) : undefined) ?? EMOJI_PAR_DEFAUT;
}

/** Emoji affiché : le choix manuel du propriétaire s'il existe, sinon le choix automatique. */
export function emojiPourEnvie(envie: { label?: string | null; description?: string | null; emoji?: string | null }): string {
  const manuel = envie.emoji?.trim();
  return manuel ? manuel : emojiAutomatique(envie.label, envie.description);
}

function hash(texte: string): number {
  let h = 5381;
  for (let i = 0; i < texte.length; i++) {
    h = ((h << 5) + h + texte.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** Fond pastel stable, dérivé du titre (même titre, même couleur). */
export function couleurFond(titre?: string | null): string {
  const teinte = hash(normaliser(titre) || "envie") % 360;
  return `hsl(${teinte}, 70%, 90%)`;
}
