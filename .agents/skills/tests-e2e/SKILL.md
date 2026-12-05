---
name: tests-e2e
description: Écrire, lancer, déboguer et maintenir les tests e2e Playwright du projet liste d'envies (vrai front, vrai backend, émulateurs Firebase Auth et Datastore), les captures de référence, l'accessibilité axe et le rapport de PR. À utiliser quand une feature change ce que voit l'utilisateur ou quand un test e2e échoue.
---

# Tests e2e (Playwright)

Référence : `TESTING.md` (section e2e) et `liste-envies-front/e2e/README.md`.

## Lancer
Depuis `liste-envies-front/` : `yarn install`, `npx playwright install chromium`, `yarn build-e2e`, `yarn e2e:stack`, `yarn e2e`, `yarn e2e:stop`. Prérequis : JDK 25, Maven, Node 26. La pile est lente en local : laisser la CI (`e2e.yml`) trancher. Ne pas lancer le build Angular pendant que la pile tourne sur une petite machine.

## Écrire un test
- Un fichier par parcours dans `e2e/tests/`, nom en français (`participations.spec.ts`). Titre de cas en français.
- Fonctions communes : `e2e/tests/helpers.ts` (`creerCompte`, `seConnecter`, `seDeconnecter`, `creerListe`, `ajouterEnvie`, `ouvrirEdition`, `partagerAvec`, `ouvrirFiltres`, `visible`, `unique`). Les ajouter là si deux fichiers en ont besoin.
- Comptes : `creerCompte(request, "Nom")` crée l'utilisateur dans l'émulateur Auth, sans passer par l'écran d'inscription. Données fictives uniquement.
- Isolation : tous les tests partagent la même base. Mettre `unique()` dans les titres et noms de liste.
- Règle de visibilité (le propriétaire ne voit pas qui offre quoi) : deux sessions avec deux `browser.newContext()`.
- Sélecteurs : `getByRole`, `getByLabel`, `getByPlaceholder` d'abord. `visible(page, texte)` quand un texte existe en double masqué. Les libellés ambigus (le champ « Mot de passe » et son bouton afficher/masquer) se ciblent par placeholder ou `{ exact: true }`.
- Attentes : sur la réponse réseau (`page.waitForResponse`) ou un état visible, jamais une pause fixe pour attendre une donnée. Attendre la réponse de l'API avant de recharger la page.
- Après une action qui enregistre (ajout d'envie, création de liste), attendre la réponse du POST avant de naviguer : une navigation annule la requête en cours. `ajouterEnvie` le fait déjà ; voir `partage-liste-avec-envies.spec.ts` (une envie ajoutée avant le partage reste après).
- Bug connu non corrigé : `test.fail()` plus un commentaire qui explique le bug. Il devient rouge à la correction, retirer alors `test.fail()`.

## Accessibilité (axe)
`e2e/tests/accessibilite.spec.ts` scanne les écrans (WCAG A et AA). Une violation critique fait échouer le test sauf si son id est dans `CONNUES`. Pour un nouvel écran : ajouter un `scanner(...)`. Ne jamais ajouter d'id à `CONNUES` pour une nouvelle feature, corriger le template (`aria-label` sur un bouton à icône, `alt` sur une image).

## Captures de référence
`e2e/tests/visuel.spec.ts` : horloge figée (`page.clock.setFixedTime`), contenus variables masqués, `maxDiffPixelRatio` 2 %. Les images `e2e/baselines/*-chromium-linux.png` se génèrent uniquement sur la CI Linux : créer `e2e/baselines/.generer`, pousser, récupérer l'artefact `visual-baselines` du run, copier les images, supprimer `.generer`, committer. Ne pas capturer un contenu animé (le diaporama de la page À propos) ni un élément de hauteur variable.

## CI et rapport
- `e2e.yml` sur chaque PR : rapport Playwright en artefact et sur `https://patou.github.io/liste-envies/pr-<numéro>/` (traces, captures, vidéo de chaque étape). Le démarrage de la pile est relancé jusqu'à 3 fois (erreur Maven transitoire).
- `e2e-zoneless.yml` : même suite sans zone.js, chaque nuit. Un échec ici et pas dans `e2e.yml` signale un composant qui ne se rafraîchit plus sans zone.js.
- Un nouveau commit annule le run e2e en cours de la même branche (groupe de concurrence).
- Lire les journaux du job (`DIAG`, erreurs Playwright) avant de relancer. Un rerun qui passe n'explique rien : chercher la cause (course entre une réponse réseau et un formulaire, texte masqué en double, attente manquante).

## Avant de finir
- [ ] Le parcours est testé de bout en bout, avec les règles métier.
- [ ] `e2e.yml` vert et `e2e-zoneless.yml` non cassé.
- [ ] Axe : pas de nouvelle violation critique.
- [ ] Documentation à jour si une convention change.
