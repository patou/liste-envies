# Liste d'envies

Application web pour créer sa liste d'envies et la partager avec sa famille et ses amis. Ils voient la liste et indiquent quel cadeau ils offrent, sans que le propriétaire de la liste puisse le voir.

## Technologies

- Frontend : Angular, Angular Material, Sass (`liste-envies-front/`)
- Backend : Java 25, Jersey (API REST), Objectify (Datastore), Firebase Admin (authentification), sur Google App Engine (`liste-envies-war/`)
- Authentification : Firebase (compte email, Google)
- CI/CD : GitHub Actions

## Structure

| Dossier | Contenu |
| --- | --- |
| `liste-envies-front/` | Application Angular. Le build est écrit dans `dist/browser/`. |
| `liste-envies-war/` | Backend Java, packagé en WAR avec le frontend construit, déployé sur App Engine. |
| `.github/workflows/` | `ci.yml` (build, tests, déploiement test), `release.yml` (déploiement prod), `release-draft.yml` (brouillon de release), `delete.yml` (nettoyage des versions de test). |

## Prérequis pour développer

- Node.js 26 (voir `.nvmrc`) et Yarn
- JDK 25 et Maven
- Un fichier `liste-envies-war/src/main/resources/firebase.json` : clé privée JSON du compte de service Firebase Admin du projet utilisé. Il est ignoré par git, ne jamais le committer.

## Tests et contribution

Tous les tests (unitaires, e2e, CI, rapport) sont décrits dans `TESTING.md`. Toute nouvelle feature vient avec ses tests unitaires et e2e : voir `AGENTS.md` et `CONTRIBUTING.md`.

## Frontend

Dans `liste-envies-front/` :

```
yarn install
yarn start        # http://localhost:4200, API proxifiée vers un backend local sur localhost:8080
yarn run serve    # http://localhost:4242, API proxifiée vers le backend de test (proxy-config.dist.json)
yarn test         # tests unitaires (Vitest)
yarn lint
yarn run build-recette   # build pour le projet de test
yarn run build-prod      # build pour la prod
```

Les proxys sont définis dans `proxy-config.local.json` et `proxy-config.dist.json`. La configuration Firebase du frontend est dans `src/environments/` : `environment.ts` (dev et test), `environment.recette.ts`, `environment.prod.ts`.

Pied de page : il affiche `branche @ commit` pour une version de test, et le tag de la release (par exemple `v8.1.0`) en prod, via `src/environments/build-info.ts` réécrit au build par `scripts/write-build-info.mjs`. En local, il affiche `dev`.

## Backend

Dans `liste-envies-war/` :

```
mvn clean test       # tests
mvn package          # construit le WAR (le frontend doit être construit avant dans liste-envies-front/dist/browser/)
```

Le déploiement utilise le plugin `appengine-maven-plugin` (`appengine:deployAll`). Pour faire tourner le backend en local, il doit écouter sur `localhost:8080` (cible de `yarn start`).

## Environnements

| Environnement | Projet Google Cloud | Déploiement |
| --- | --- | --- |
| Test | `test-liste-envies` | Automatique pour chaque branche et chaque PR |
| Prod | `liste-envies` | Uniquement par publication d'une release GitHub |

### Test (branches et pull requests)

`ci.yml` construit le frontend (`build-recette`), lance les tests puis déploie sur le projet de test, pour toutes les branches sauf `master`. La version App Engine porte le nom de la branche et ne reçoit pas le trafic par défaut. À la fin du déploiement, le CI commente la PR avec l'URL de test (`https://<branche>-dot-test-liste-envies.appspot.com/`). La version est supprimée quand la PR est fermée (`delete.yml`).

`master` est construite et testée, sans déploiement.

### Prod : publier une release

1. Chaque commit sur `develop` crée ou met à jour une release en brouillon (`release-draft.yml`, configuration `.github/release-drafter.yml`). Les notes listent les PR fusionnées. Le numéro suivant se déduit des étiquettes des PR : `major`, `minor`, sinon patch. Tant qu'aucune release `vX.Y.Z` n'est publiée, le brouillon est `v8.1.0`. Pour forcer un numéro : Actions > Release draft > Run workflow > `version`.
2. Le brouillon cible le dernier commit de `develop` qui l'a mis à jour. Avant de publier, vérifier dans Releases que sa date de mise à jour est postérieure au dernier commit fusionné.
3. Releases > ouvrir le brouillon > relire > **Publish release** (pas une pré-release). C'est la seule validation. Le tag est créé sur le commit du brouillon et `release.yml` démarre.
4. `release.yml` vérifie le format du tag (`vMAJEUR.MINEUR.PATCH`) et que le commit appartient à `develop` ou `master`, construit le frontend en `build-prod`, lance les tests, puis déploie sur le projet de prod sans migrer le trafic.

Version App Engine : `v<majeur>-<mineur>` (`v8.1.0` donne `v8-1`, les points sont interdits dans un ID de version).
- Un patch (`v8.1.1`) remplace la version `v8-1` sur place. Si elle sert déjà le trafic, le nouveau code est servi immédiatement.
- Une nouvelle mineure ou majeure (`v8.2.0`) crée une version sans trafic. Elle sert quand on la promeut : console App Engine (Versions > sélectionner > Migrer le trafic) ou `gcloud app services set-traffic default --splits v8-2=1 --project <GCP_PROJECT_PROD>`.

Retour arrière : pour une mineure ou majeure, repointer le trafic vers l'ancienne version. Pour un patch, publier un nouveau patch. Supprimer de temps en temps les anciennes versions App Engine inutilisées.

## Configuration GitHub

Settings > Secrets and variables > Actions.

Secrets
- `FIREBASE_SERVICE_ACCOUNT_TEST` : clé JSON Firebase Admin du projet de test
- `FIREBASE_SERVICE_ACCOUNT_PROD` : clé JSON Firebase Admin du projet de prod
- `FIREBASE_SERVICE_TEST_ACCOUNT` : clé utilisée par les tests backend (facultative, les tests passent sans)

Variables
- `GCP_WIF_PROVIDER_TEST`, `GCP_WIF_PROVIDER_PROD` : nom complet du fournisseur Workload Identity (`projects/NUM/locations/global/workloadIdentityPools/POOL/providers/PROVIDER`)
- `GCP_SERVICE_ACCOUNT_TEST`, `GCP_SERVICE_ACCOUNT_PROD` : email du compte de service `github-deploy` du projet
- `GCP_PROJECT_TEST`, `GCP_PROJECT_PROD` : identifiants des projets App Engine

Aucune clé Google Cloud n'est stockée : l'authentification passe par Workload Identity Federation.

Environnement GitHub `production` (Settings > Environments) : sans reviewers, avec « Deployment branches and tags » limité à la règle de tag `v*`. Le job `deploy-prod` de `release.yml` le référence.

## Configuration Google Cloud

Pour chaque projet (test et prod) :
- compte de service `github-deploy` avec les rôles App Engine Deployer, App Engine Service Admin, Cloud Build Editor, Storage Object Admin, Cloud Datastore Index Admin, et Service Account User sur le compte App Engine par défaut ;
- pool Workload Identity `github` et fournisseur OIDC `https://token.actions.githubusercontent.com` (fournisseur `github-liste-envies`), avec les mappages `google.subject=assertion.sub` et `attribute.repository=assertion.repository` ;
- rôle `roles/iam.workloadIdentityUser` accordé sur `github-deploy` au principalSet `attribute.repository/patou/liste-envies`.

Condition d'attribut du fournisseur :
- test : `assertion.repository == "patou/liste-envies"`
- prod : `assertion.repository == "patou/liste-envies" && assertion.ref.startsWith("refs/tags/v")`. Pour un événement `release`, `GITHUB_REF` vaut `refs/tags/<tag>` (documentation GitHub, « Events that trigger workflows »).
