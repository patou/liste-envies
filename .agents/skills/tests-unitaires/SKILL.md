---
name: tests-unitaires
description: Écrire, lancer et corriger les tests unitaires du projet liste d'envies (Vitest pour le front Angular, JUnit pour le back Java). À utiliser pour ajouter ou modifier du code, corriger un bug ou comprendre un test unitaire qui échoue.
---

# Tests unitaires

Référence complète : `TESTING.md` (vue d'ensemble) et `liste-envies-front/TESTS.md` (matrice de couverture, limites, contournements).

## Front (Vitest via `ng test`, jsdom)

Lancer, depuis `liste-envies-front/` :

```bash
yarn test --watch=false
yarn ng test --watch=false --include='src/app/chemin/*.spec.ts'   # un fichier ou un dossier
```

Où écrire : à côté du code, `truc.component.ts` donne `truc.component.spec.ts`. Un rendu complet d'un composant s'appelle `truc.render.spec.ts`. Le dossier `src/app/testing/` contient les aides (`dom-polyfills.ts`, `fake-firebase.ts`). Importer `../../testing/dom-polyfills` en premier dans un test qui rend un composant.

Règles du projet :
- Ne pas modifier le code applicatif seulement pour le tester. `vi.mock` et `vi.hoisted` ne marchent pas avec le builder Angular : injecter des doublures par les fournisseurs (`providers`).
- Réseau : `provideHttpClient()` et `provideHttpClientTesting()`, puis `HttpTestingController` (`expectOne`, `flush`, `verify`). Aucun appel réel.
- Firebase : le faux serveur de `fake-firebase.ts`. Stores Akita réels, `akitaConfig({ resettable: true })`.
- Entrées de composants : `fixture.componentRef.setInput(...)`, jamais de remplacement par une fonction.
- Après une action : `fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();`.
- Données fictives (Camille, Lucas, Alice), jamais de vraies adresses.

Modèles à copier : `src/app/component/list-of-wish/list-of-wish.component.spec.ts` (rendu avec store réel), `src/app/page/add-list/add-update-list.edit.render.spec.ts` (formulaire et appels HTTP), `src/app/state/wishes/wish-price-sort.spec.ts` (fonction pure).

Pour un bug : écrire d'abord le test, le voir échouer, corriger, le voir passer. Vérifier ensuite qu'il échoue bien si on retire le correctif.

Mettre à jour `liste-envies-front/TESTS.md` (matrice) si une fonction nouvelle est couverte.

## Back (JUnit, émulateur Datastore local)

```bash
cd liste-envies-war && mvn clean test
```

Tests dans `src/test/java/fr/desaintsteban/liste/envies/`. Les tests de service héritent de `BaseDatastoreTest`. Règles métier de visibilité : `util/WishRulesTest.java`.

## Avant de finir
- [ ] `yarn test --watch=false` passe en entier, `yarn lint` propre.
- [ ] Le test d'un bug échoue sans le correctif.
- [ ] La CI (`ci.yml`) est verte.
