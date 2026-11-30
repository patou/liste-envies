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

Flux (un seul geste de validation) :
1. Chaque commit sur `develop` cree ou met a jour la release en BROUILLON (draft) : `.github/workflows/release-draft.yml` (release-drafter, config `.github/release-drafter.yml`). Notes = PR mergees ; numero semver suivant calcule depuis les etiquettes des PR : `major`, `minor`, sinon patch.
2. GitHub > Releases > ouvrir le brouillon, relire, puis **Publish release** (pas une pre-release). C'est la validation : le tag est cree et `release.yml` demarre. Il n'y a pas d'autre approbation.
3. `release.yml` verifie le format du tag, que le commit est dans `develop` ou `master`, construit le frontend en `build-prod` (le footer affiche le tag), lance les tests, puis deploie (`promote=false`).
4. Nouvelle mineure/majeure : promouvoir la version quand elle est prete, dans la console App Engine (Versions > selectionner la version > Migrer le trafic) ou `gcloud app services set-traffic default --splits v8-2=1 --project <GCP_PROJECT_PROD>`. Un patch est deja servi si la version sert le trafic.
5. Retour arriere : mineure/majeure, repointer le trafic sur l'ancienne version (instantane). Patch : publier un nouveau patch, car la version est remplacee en place.
6. Supprimer de temps en temps les anciennes versions App Engine inutilisees.

Premiere release (v8.1.0) : aucune release n'existe encore, donc le numero calcule partirait de zero. Lancer une fois a la main Actions > "Release draft" > Run workflow avec `version` = `8.1.0` : cela cree le brouillon `v8.1.0`. Le relire puis le publier. Les commits suivants sur develop le mettent a jour.

Attention : le brouillon cible `develop`. A la publication, GitHub cree le tag sur la tete de `develop` a ce moment-la (comportement habituel de GitHub, a verifier a la premiere release), pas sur le commit de la derniere mise a jour du brouillon.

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

Google Cloud, par projet : compte `github-deploy` (roles App Engine Deployer, App Engine Service Admin, Cloud Build Editor, Storage Object Admin, Cloud Datastore Index Admin, Service Account User sur le compte App Engine par defaut), pool `github`, fournisseur OIDC `https://token.actions.githubusercontent.com` avec mappage `google.subject=assertion.sub` et `attribute.repository=assertion.repository`, et `roles/iam.workloadIdentityUser` pour le principalSet `attribute.repository/patou/liste-envies` sur `github-deploy`. Condition d'attribut TEST : `assertion.repository == "patou/liste-envies"`. Condition PROD : a adapter pour les releases (le deploiement par release n'a pas de ref de branche). Candidate, a prouver au premier deploiement (un echec a l'authentification est sans dommage) : `assertion.repository == "patou/liste-envies" && assertion.event_name == "release"`. Pendant la transition, garder l'ancienne condition en `||`. Ne pas elargir sans decision.
