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

Premiere release : tant qu'aucune release `vX.Y.Z` (3 composantes) n'est publiee, `release-draft.yml` force la prochaine a `v8.1.0` (les anciennes `v3.0` a `v7.0` ne comptent pas) : le premier commit sur `develop` apres le merge prepare donc le brouillon `v8.1.0` sans action manuelle. Pour forcer un autre numero : Actions > "Release draft" > Run workflow > `version`.

Quel code est deploye : a chaque mise a jour, le brouillon cible le SHA exact du commit de `develop` qui l'a mis a jour (`commitish`). A la publication, GitHub cree le tag sur ce SHA (REST : `target_commitish` « determine ou le tag est cree », branche ou SHA ; inutilise si le tag existe deja). Le code deploye est donc exactement celui du dernier commit represente dans le brouillon. Reste a la marge : un commit pousse sur `develop` juste avant la publication, dont la mise a jour du brouillon n'a pas fini, n'est pas inclus (il ira dans la release suivante) ; verifier la date de mise a jour du brouillon dans la page des releases.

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

Google Cloud, par projet : compte `github-deploy` (roles App Engine Deployer, App Engine Service Admin, Cloud Build Editor, Storage Object Admin, Cloud Datastore Index Admin, Service Account User sur le compte App Engine par defaut), pool `github`, fournisseur OIDC `https://token.actions.githubusercontent.com` avec mappage `google.subject=assertion.sub` et `attribute.repository=assertion.repository`, et `roles/iam.workloadIdentityUser` pour le principalSet `attribute.repository/patou/liste-envies` sur `github-deploy`. Condition d'attribut TEST : `assertion.repository == "patou/liste-envies"`. Condition PROD (a appliquer avant la premiere release, apres le merge de la procedure) : `assertion.repository == "patou/liste-envies" && assertion.ref.startsWith("refs/tags/v")`. Elle remplace l'ancienne (branches master/beta/preprod), qui n'est plus necessaire puisque plus aucun push ne deploie en prod ; pas d'elargissement transitoire. Pour une release, GitHub fixe `GITHUB_REF` a `refs/tags/<tag>` (doc « Events that trigger workflows », evenement `release`) et le claim `ref` du jeton OIDC est ce ref.

Environnement GitHub `production` (Settings > Environments > New environment) : SANS reviewers (pas d'approbation supplementaire), avec « Deployment branches and tags » > Selected branches and tags > ajouter une regle de TAG `v*`. Ainsi seuls les runs dont le ref est un tag `v*` peuvent referencer l'environnement (regle comparee au `GITHUB_REF`, disponible pour les depots publics). Le job `deploy-prod` reference cet environnement.
