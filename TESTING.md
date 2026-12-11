# Tests du projet : où ils sont, comment les lancer, conventions

Trois niveaux de tests, tous exécutés par la CI GitHub Actions.

| Niveau | Où | Outil | Quand il tourne |
| --- | --- | --- | --- |
| Unitaires front | `liste-envies-front/src/**/*.spec.ts` | Vitest via `ng test` (jsdom) | `ci.yml`, à chaque push |
| Unitaires back | `liste-envies-war/src/test/java/` | JUnit, émulateur Datastore local | `ci.yml`, à chaque push (`mvn clean test`) |
| Bout en bout (e2e) | `liste-envies-front/e2e/tests/*.spec.ts` | Playwright (Chromium) | `e2e.yml` sur chaque PR |

## Tests unitaires du front

```bash
cd liste-envies-front
yarn install
yarn test --watch=false                                   # toute la suite
yarn ng test --watch=false --include='src/app/page/add-list/*.spec.ts'   # un dossier ou un fichier
```

- Le fichier de test est à côté du code testé : `truc.component.ts` et `truc.component.spec.ts`. Les rendus complets s'appellent `*.render.spec.ts`.
- Le code applicatif n'est pas modifié pour être testé. On injecte des doublures par les fournisseurs Angular. `vi.mock` ne fonctionne pas avec le builder Angular.
- HTTP : `provideHttpClientTesting` (aucun appel réseau). Firebase : `src/app/testing/fake-firebase.ts`. Stores Akita réels.
- Un test qui valide la correction d'un bug doit échouer sans la correction : vérifier en retirant le correctif.
- Matrice de couverture par fonction, limites et contournements : `liste-envies-front/TESTS.md`.

## Tests unitaires du back

```bash
cd liste-envies-war
mvn clean test
```

Les tests de service utilisent `BaseDatastoreTest` (émulateur local, aucune base partagée).

## Tests e2e (Playwright)

Un navigateur réel pilote le vrai front, le vrai backend Java et les émulateurs Firebase Auth et Datastore. Aucun service Google réel, aucun secret.

```bash
cd liste-envies-front
yarn install
npx playwright install chromium
yarn build-e2e      # front construit avec l'émulateur d'authentification
yarn e2e:stack      # Datastore 8081, Auth 9099, backend + front sur http://localhost:8090
yarn e2e            # lance Playwright (traces et captures dans playwright-report/)
yarn e2e:stop
```

Prérequis : JDK 25, Maven, Node 26. La pile est lente à démarrer en local : la CI reste la référence. Détails de la pile : `liste-envies-front/e2e/README.md`.

### Organisation

- Un fichier par parcours utilisateur, nommé en français : `participations.spec.ts`, `partage-et-confidentialite.spec.ts`, `liste-cycle-de-vie.spec.ts`, etc.
- Fonctions communes dans `e2e/tests/helpers.ts` : `creerCompte` (compte créé directement dans l'émulateur), `seConnecter`, `creerListe`, `ajouterEnvie`, `ouvrirEdition`, `partagerAvec`, `visible` (ignore les textes en double masqués).
- Un test = un parcours, avec les vraies règles métier. La règle centrale « le propriétaire ne voit pas qui offre quoi » se teste avec deux sessions de navigateur (deux `browser.newContext`).
- Données uniques par test (`unique()` dans les titres) : les tests partagent la même base et ne se nettoient pas.
- Sélecteurs : rôles et libellés visibles (`getByRole`, `getByLabel`) d'abord. Pas d'attente fixe pour attendre une donnée : attendre la réponse réseau (`waitForResponse`) ou un état visible.
- Après une action qui enregistre (ajout d'envie, création de liste), attendre la réponse du POST avant de naviguer : une navigation annule la requête en cours (`ajouterEnvie` le fait déjà).
- Bug connu : `test.fail()` avec un commentaire qui explique le bug. Le test redevient rouge à la correction, il faut alors retirer `test.fail()`.
- Accessibilité : `accessibilite.spec.ts` scanne les écrans avec axe (WCAG A et AA). Les violations critiques font échouer le test, sauf celles listées dans `CONNUES` (à vider au fil des corrections).
- Captures de référence : `visuel.spec.ts`, horloge figée, contenus variables masqués. Les images `e2e/baselines/*-chromium-linux.png` sont générées par la CI Linux, jamais en local (procédure dans `e2e/README.md`).

### CI et rapport

- `e2e.yml` : sur chaque PR, build, pile, tests. Le rapport Playwright est joint au run (artefact), publié sur GitHub Pages (`https://patou.github.io/liste-envies/pr-<numéro>/`) et résumé dans un commentaire de la PR. Le démarrage de la pile est relancé jusqu'à 3 fois (erreur Maven transitoire).
- L'application est zoneless (plus de zone.js, `provideZonelessChangeDetection`) : `e2e.yml` teste donc directement ce mode. Une donnée qui change sans que l'écran se mette à jour est un bug de détection de changements (signal, `async`, `markForCheck`).
- Un échec e2e se lit dans le rapport (trace, capture, vidéo de chaque étape) : ouvrir le lien de la PR plutôt que de relancer à l'aveugle.

## Skills pour les assistants

Trois skills dans `.agents/skills/` (visibles aussi sous `.claude/skills/`) : `feature-ready` (checklist), `tests-unitaires`, `tests-e2e`. La règle « chaque feature vient avec ses tests » est dans `AGENTS.md`.

### Données de démonstration

Les exemples de l'accueil proviennent de `liste-envies-war/src/main/resources/demo/catalogue.json` et des JSON qu'il référence. Les idées de voyage (`demo-voyage`) sont un exemple complémentaire de type « Autre », distinct de la liste de départ. Ne pas y mettre de données copiées d'un compte, de marques ni d'URL de produit. Les images de fond sont des ressources locales ; les envies mélangent emojis et illustrations générées locales (`assets/demo`). Dans chaque liste (y compris le jeu d’aperçu), viser environ 70 % d’envies avec photo et 20 % avec plusieurs photos, sur 15 envies. Les photos sont en WebP et sans marque ; les liens d’exemple sont des recherches génériques, jamais des annonces de produits. Chaque envie comporte de 0 à 5 commentaires fictifs, majoritairement réservés aux membres et aux offrants. Quand les bénéficiaires sont inclus, le commentaire ne contient qu’une question qui leur est destinée. Le catalogue montre tous les exemples fictifs ; l’aperçu de l’éditeur filtre selon le profil choisi. Les exemples ne sont pas écrits dans Datastore. Le jeu `apercu.json` est indépendant et n'est utilisé que dans l'éditeur de liste. Ses envies sont nommées selon la fonctionnalité qu'elles illustrent (offerte, suggestion, commentaires, etc.) : le changement de profil et de visibilité ne doit jamais charger ni modifier les envies réelles. Voir `demos-fictives.spec.ts` et `DemoCatalogTest`.
