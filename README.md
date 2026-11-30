# Liste Envies [![Build Status](https://travis-ci.org/patou/liste-envies.svg?branch=master)](https://travis-ci.org/patou/liste-envies)

Application pour créer la liste de ces envies, et la partager avec notre famille. Elle peut alors la voir et dire quel cadeaux elle souhaite offrir sans que nous pouvons la voir.

The application use :

- Google App Engine
- Angular
- Angular Material
- Sass

# Deployement :

CI/CD avec GitHub Actions. Aucune CI externe.

## Test (branches et PR)

`.github/workflows/ci.yml` : build, tests, puis deploiement sur le projet de TEST pour toutes les branches sauf `master` (frontend en `build-recette`, version App Engine = nom de la branche, non promue). La version est supprimee a la fusion de la PR (`delete.yml`). Le job `deploy-test` commente la PR avec l'URL en derniere etape, apres un deploiement reussi. Le footer de l'application affiche `branche @ commit`.

## Prod : uniquement par release GitHub

`.github/workflows/release.yml`. Aucun push (master, beta/**, preprod/**) ne deploie en prod.

Numerotation semver `vMAJEUR.MINEUR.PATCH` (ex. `v8.1.0`) :
- version App Engine = `v<majeur>-<mineur>` (ex. `v8-1`, les points sont interdits dans un ID de version) ;
- un patch (`v8.1.1`) redeploie la meme version `v8-1` : elle est remplacee en place, donc si elle sert deja le trafic, le nouveau code est servi tout de suite ;
- une nouvelle mineure ou majeure (`v8.2.0`) cree une nouvelle version SANS trafic : l'ancienne continue de servir tant qu'on ne promeut pas.

Procedure :
1. Merger dans `master` ce qui doit partir en prod.
2. GitHub > Releases > Draft a new release : creer le tag `vX.Y.Z` sur le commit de `master`, titre et notes, puis Publish (pas une pre-release).
3. Le workflow verifie le format du tag, que le commit est dans `master`, construit le frontend en `build-prod` (le footer affiche le tag), lance les tests, puis le job `deploy-prod` deploie (environnement GitHub `production`, approbation manuelle possible).
4. Nouvelle mineure/majeure : promouvoir la version quand elle est prete, dans la console App Engine (Versions > selectionner la version > Migrer le trafic) ou `gcloud app services set-traffic default --splits v8-2=1 --project <GCP_PROJECT_PROD>`.
5. Retour arriere : mineure/majeure, repointer le trafic sur l'ancienne version (instantane). Patch : publier un nouveau patch (ou une release d'un ancien tag, selon le cas), car la version est remplacee en place.
6. Supprimer de temps en temps les anciennes versions App Engine inutilisees.

Prerequis cote Google Cloud : la condition d'attribut du fournisseur Workload Identity de PROD doit accepter ce workflow (voir ci-dessous). Premiere release prevue : `v8.1.0` (version `v8-1`, la `v8` actuelle n'est pas touchee).

## Configuration GitHub

Settings > Secrets and variables > Actions :

Secrets
- `FIREBASE_SERVICE_ACCOUNT_TEST` : cle JSON Firebase (admin) du projet de test
- `FIREBASE_SERVICE_ACCOUNT_PROD` : cle JSON Firebase (admin) du projet de prod
- `FIREBASE_SERVICE_TEST_ACCOUNT` : cle Firebase utilisee par les tests backend (facultatif aujourd'hui)

Variables
- `GCP_WIF_PROVIDER_TEST` / `GCP_WIF_PROVIDER_PROD` : nom complet du fournisseur Workload Identity (`projects/NUM/locations/global/workloadIdentityPools/POOL/providers/PROVIDER`), aucune cle GCP stockee
- `GCP_SERVICE_ACCOUNT_TEST` / `GCP_SERVICE_ACCOUNT_PROD` : email du compte de service `github-deploy` du projet (utilise aussi par `delete.yml` pour le test)
- `GCP_PROJECT_TEST` : id du projet App Engine de test
- `GCP_PROJECT_PROD` : id du projet App Engine de prod

`MASTER_VERSION` n'est plus utilisee (la version vient du tag).

Environnement GitHub `production` (Settings > Environments) : y ajouter des reviewers requis et limiter les tags/branches autorises si disponible pour le depot.

Google Cloud, par projet : compte `github-deploy` (roles App Engine Deployer, App Engine Service Admin, Cloud Build Editor, Storage Object Admin, Cloud Datastore Index Admin, Service Account User sur le compte App Engine par defaut), pool `github`, fournisseur OIDC `https://token.actions.githubusercontent.com` avec mappage `google.subject=assertion.sub` et `attribute.repository=assertion.repository`, et `roles/iam.workloadIdentityUser` pour le principalSet `attribute.repository/patou/liste-envies` sur `github-deploy`. Condition d'attribut TEST : `assertion.repository == "patou/liste-envies"`. Condition PROD : a adapter pour les releases (voir la PR de cette procedure : le deploiement par release n'a pas de ref de branche).
