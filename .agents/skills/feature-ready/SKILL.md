---
name: feature-ready
description: Checklist « feature prête » du projet liste d'envies. À utiliser avant de déclarer terminée une feature ou une correction de bug : tests unitaires, test e2e, accessibilité, CI verte, documentation.
---

# Feature prête : checklist

Skills liées : `tests-unitaires` (comment écrire et lancer les tests unitaires), `tests-e2e` (comment écrire et déboguer les tests Playwright).

À parcourir avant de dire qu'une feature ou un correctif est prêt. Chaque case se prouve (commande lancée, lien du run CI), elle ne se coche pas de mémoire.

## 1. Tests unitaires
- [ ] Le comportement nouveau ou corrigé a un test Vitest à côté du code (`*.spec.ts`, rendu complet dans `*.render.spec.ts`). Back modifié : test JUnit dans `liste-envies-war/src/test/java/`.
- [ ] Cas limites couverts (liste vide, utilisateur non connecté, erreur API, texte libre).
- [ ] Pour un bug : le test échoue sans le correctif (retirer le correctif, relancer, remettre).
- [ ] `cd liste-envies-front && yarn test --watch=false` passe en entier.

## 2. Test e2e
- [ ] Si l'utilisateur voit ou fait quelque chose de nouveau : un test dans `liste-envies-front/e2e/tests/` (fichier du parcours concerné, sinon nouveau fichier nommé en français).
- [ ] Règles de visibilité testées avec deux sessions (propriétaire et proche) quand elles comptent.
- [ ] Données uniques (`unique()`), attentes sur les réponses réseau, pas de `waitForTimeout` pour attendre une donnée.
- [ ] Un bug connu non corrigé est marqué `test.fail()` avec son explication, jamais ignoré.

## 3. Accessibilité
- [ ] Boutons à icône seule : nom accessible (`aria-label`). Images : `alt`. Champs : libellé.
- [ ] `accessibilite.spec.ts` couvre le nouvel écran, aucune nouvelle violation critique, aucune règle ajoutée à `CONNUES`.
- [ ] Navigation au clavier possible sur le nouveau parcours.

## 4. Rendu visuel
- [ ] Si l'écran change : vérifié sur mobile (390 px) et desktop. Captures de référence (`e2e/tests/visuel.spec.ts`) mises à jour par la CI si le changement est voulu (procédure : `e2e/README.md`).

## 5. CI et rapport
- [ ] `ci.yml` vert (tests unitaires front et back, build).
- [ ] `e2e.yml` vert. Ouvrir le rapport de la PR (`https://patou.github.io/liste-envies/pr-<numéro>/`) en cas d'échec.
- [ ] Application zoneless : toute donnée qui change après un appel réseau, un minuteur ou une bibliothèque tierce doit passer par un signal, le pipe `async` ou `markForCheck()` (sinon l'écran ne se met pas à jour).

## 6. Hygiène
- [ ] `yarn lint` propre.
- [ ] Aucun secret ni fichier local committé.
- [ ] Documentation à jour si une convention a changé (`TESTING.md`, `liste-envies-front/TESTS.md`, `e2e/README.md`).
- [ ] PR en brouillon tant que ce qui précède n'est pas vrai, aucune fusion sans accord du mainteneur.
