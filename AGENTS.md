# Instructions pour les assistants et les contributeurs

Application web de listes d'envies : front Angular dans `liste-envies-front/`, back Java dans `liste-envies-war/`. Voir `README.md` pour le développement et `TESTING.md` pour les tests.

## Règle : toute nouvelle feature vient avec ses tests

Une feature ou une correction de bug n'est pas terminée tant qu'elle n'a pas :

1. Des tests unitaires qui la couvrent (front : Vitest à côté du code ; back : JUnit si le back change). Pour un bug, le test doit échouer sans la correction.
2. Un test e2e Playwright dans `liste-envies-front/e2e/tests/` quand la feature change ce que voit ou fait l'utilisateur (parcours, règle de visibilité, partage, formulaire). Étendre le fichier du parcours concerné ou en créer un.
3. Si la feature touche l'interface : contrôle d'accessibilité (axe dans `accessibilite.spec.ts`, pas de nouvelle violation critique, libellés et noms accessibles sur les boutons à icône).
4. La CI verte : `ci.yml` (tests unitaires, build) et `e2e.yml`. Le rapport e2e de la PR est sur GitHub Pages.
5. La documentation à jour : `TESTING.md`, `liste-envies-front/TESTS.md` ou `e2e/README.md` si une convention change.

Skills du projet (dans `.agents/skills/`, aussi visibles sous `.claude/skills/`) :

- `feature-ready` : checklist à parcourir avant de déclarer une feature prête.
- `tests-unitaires` : écrire et lancer les tests Vitest (front) et JUnit (back).
- `tests-e2e` : écrire, déboguer et maintenir les tests Playwright, l'accessibilité axe et les captures de référence.

Les lire avant d'écrire un test ou de déclarer une feature prête.

## Conventions de travail

- Ne jamais committer de secret (`firebase.json`, clés, jetons). Le test e2e utilise un compte de service factice généré localement.
- Ne pas modifier le code applicatif uniquement pour le rendre testable, sauf besoin réel (ajouter un libellé accessible est un bon exemple de besoin réel).
- Une PR par sujet, en brouillon tant que la CI n'est pas verte. Ne pas fusionner sans accord du mainteneur.
- Langue : français pour les messages de commit, les tests (titres des cas) et la documentation. Pas de tiret long.
- Commandes utiles : `yarn test --watch=false`, `yarn lint` (dans `liste-envies-front/`), `mvn clean test` (dans `liste-envies-war/`).
