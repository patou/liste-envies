# Akita beta.3 dans Liste d’envies : migration avec alias

## Point de départ

Le 14 décembre 2026, j’ai repris `develop` au commit `36985516b910e3b653f5ce2dbedcad9b07aa1105`. La [PR beta.2 #337](https://github.com/patou/liste-envies/pull/337) n’a servi qu’à la comparaison : aucun commit repris, aucun changement sur sa branche. Le cœur `9.0.0-beta.3` est installé depuis le registre public npm, sans paquet local ni alias TypeScript. Les trois compagnons du fork sont publiés en beta.3, mais cette application ne les utilise pas.

## Ce que fait la CLI

Depuis `liste-envies-front/` dans un clone propre, avec Node 26.15.0 et Yarn Classic 1.22.22 :

```sh
npm exec --yes --registry=https://registry.npmjs.org \
  --package=@akita-to-ngrx-signals/core@9.0.0-beta.3 -- \
  akita-to-ngrx-signals-migrate . --alias --dry-run
npm exec --yes --registry=https://registry.npmjs.org \
  --package=@akita-to-ngrx-signals/core@9.0.0-beta.3 -- \
  akita-to-ngrx-signals-migrate . --alias
```

Le dry-run annonce un seul fichier et ne touche à rien. La vraie commande détecte Yarn grâce à `yarn.lock`, transforme la dépendance `@datorama/akita` en `npm:@akita-to-ngrx-signals/core@^9.0.0-beta.3` et écrit la même valeur dans `resolutions["**/@datorama/akita"]`. Aucun import TypeScript n’est réécrit, ni celui de l’application, ni celui du plugin. Un deuxième lancement avec les mêmes paramètres sur la sortie brute a annoncé zéro fichier modifié.

Sur un deuxième clone propre, j’ai aussi lancé `yarn ng add @akita-to-ngrx-signals/core@9.0.0-beta.3 --alias --skip-confirmation`. L’installation réussit, la commande choisit NgRx `^22.0.0` pour Angular 22 et ajoute **aussi** une dépendance au nom canonique `@akita-to-ngrx-signals/core`, alors que l’appli et son plugin n’utilisent que le nom historique. Cet essai est distinct du diff retenu. Avec le nom canonique et l’alias, deux copies sont présentes sur disque ; cela ne prouve pas que deux copies sont embarquées dans le navigateur.

## Adaptations retenues

1. Ajouter `@ngrx/signals@22.0.1` : le binaire autonome ne configure pas ce peer. Le premier `yarn install` réussit avec un avertissement, puis 28 fichiers Vitest échouent dès le chargement sur `@ngrx/signals/entities`. La version 22.0.1 correspond au major d’Angular 22.3.0. Les décorateurs sont déjà activés, aucun DevTools à retirer.
2. Épingler les deux valeurs de l’alias à `npm:@akita-to-ngrx-signals/core@9.0.0-beta.3` et mettre à jour `yarn.lock` depuis le registre. Le SHA-512 du lockfile correspond à celui des métadonnées npm. Retirer les deux dépendances historiques non utilisées `@datorama/akita-ng-forms-manager` et `akita-schematics`. Le plugin tiers reste à `7.0.2`.
3. Laisser la configuration Vitest en place : les motifs du nom historique et du plugin sont déjà traités par Vitest pour les imports ESM sans extension. Ajuster le montage d’un test de redirection : injecter `UserStore` après le reset du `TestBed`, dans le même contexte que le vrai `UserQuery` du composant. Sans cet ajustement, 419/420 passent et la redirection testée ne se déclenche pas. L’assertion et le code applicatif restent inchangés. Le faux compte correspond désormais à `UserInfo`.
4. Garder Yarn Classic dans cette application. Sur un témoin minimal avec npm 10.9.9 strict, l’alias **sans override** échoue avec `ERESOLVE` : le peer `@datorama/akita >=8.0.0` de `akita-filters-plugin@7.0.2` ne couvre pas la préversion. Sur un second témoin neuf, le binaire beta.3 avec `--alias --package-manager npm` ajoute `"overrides": { "@datorama/akita": "$@datorama/akita" }`. `npm install` normal réussit avec cet override, sans `--force` ni `--legacy-peer-deps` ; `npm ls` et la résolution du plugin confirment une seule copie beta.3. Ce résultat qualifie l’installation npm du témoin, pas l’application entière sous npm.

## Contrôles de la migration

| Contrôle | Résultat local |
| --- | --- |
| `develop` intact, `yarn test --watch=false` | 420/420, 46 fichiers |
| Alias corrigé, `yarn test --watch=false` | 420/420, 46 fichiers |
| Backend Java, JDK 25, Maven 3.9.12, `mvn clean test` | 140/140, 0 ignoré ; aucun changement back |
| `yarn build-recette`, `yarn build-e2e`, `yarn test:deps` | Réussis |
| `yarn install --frozen-lockfile` après résolution | Réussi ; lockfile inchangé |
| `yarn lint` | Pas de cible `lint` Angular sur ce projet |
| Playwright local ciblé, vrai front + Java + Firebase Auth/Datastore émulés | 2/2 : recherche, filtre Offert/À offrir/Tous, tris titre/prix ascendants et descendants, retrait du filtre |

Résolution contrôlée depuis l’application et depuis `akita-filters-plugin` : le même `node_modules/@datorama/akita/src/index.js`, dont le manifeste est `@akita-to-ngrx-signals/core@9.0.0-beta.3`. Le graphe esbuild E2E confirme le chemin exact importé par le plugin et une seule entrée pour le cœur ; aucune seconde copie au nom canonique ni ancien Akita chargé.

Cette branche garde le catalogue fictif de `develop` côté serveur. Aucun jeu de données, workflow ou artefact local n’est ajouté. Le rapport du runner est généré par la CI de la PR ; les résultats locaux ciblés ne valent pas validation des 44 cas actuels. Ni fusion ni publication en production.

## Comparaison avec beta.2

| | PR #337, beta.2 | Cette branche, beta.3 |
| --- | --- | --- |
| Départ | `develop` à `3f1d95b` | `develop` à `3698551` |
| Migration | `ng add` en mode renommage ; 31 fichiers sources touchés en plus du manifeste par le schéma | Binaire en mode alias ; aucun import réécrit |
| Filtres | `LocalFilters` remplace le plugin tiers dans la PR | Le vrai `akita-filters-plugin@7.0.2` reste en place et utilise le même cœur que l’app |
| Vitest | Motif du nouveau nom à ajouter ; adaptation du montage de connexion | Motifs ESM préexistants conservés ; adaptation du montage de connexion |
| Tests | 422 Vitest et 40/40 Playwright sur le runner de #337 | 420 Vitest, 140 Maven ; 44 scénarios Playwright inventoriés sur un `develop` différent |

Les nombres reflètent des bases différentes. Le [run de référence de #337](https://github.com/patou/liste-envies/actions/runs/48855703665) ne qualifie pas la beta.3. Le gain validé ici est la conservation du plugin et des imports. Pour l’installation externe, le point à améliorer est l’ajout automatique du peer NgRx par le binaire autonome. Pour npm, documenter que le simple alias ne suffit pas : garder l’override généré par la CLI.
