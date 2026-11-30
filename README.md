# Liste Envies [![Build Status](https://travis-ci.org/patou/liste-envies.svg?branch=master)](https://travis-ci.org/patou/liste-envies)

Application pour créer la liste de ces envies, et la partager avec notre famille. Elle peut alors la voir et dire quel cadeaux elle souhaite offrir sans que nous pouvons la voir.

The application use :

- Google App Engine
- Angular
- Angular Material
- Sass

# Deployement :

CI/CD avec GitHub Actions (`.github/workflows/ci.yml`). Aucune CI externe.

- `master`, `beta/**`, `preprod/**` : frontend en `build-prod`, deploiement sur le projet de PROD, version `MASTER_VERSION`, non promue (aucun trafic tant qu'on ne la promeut pas dans la console App Engine).
- Toutes les autres branches : frontend en `build-recette`, deploiement sur le projet de TEST, version = nom de la branche (non promue). La version est supprimee a la fusion de la PR (`delete.yml`).

Dans GitHub, Settings > Secrets and variables > Actions :

Secrets
- `FIREBASE_SERVICE_ACCOUNT_TEST` : cle JSON Firebase (admin) du projet de test
- `FIREBASE_SERVICE_ACCOUNT_PROD` : cle JSON Firebase (admin) du projet de prod
- `FIREBASE_SERVICE_TEST_ACCOUNT` : cle Firebase utilisee par les tests backend
- `SLACK_WEBHOOK` : optionnel

Variables
- `GCP_WIF_PROVIDER_TEST` / `GCP_WIF_PROVIDER_PROD` : nom complet du fournisseur Workload Identity (`projects/NUM/locations/global/workloadIdentityPools/POOL/providers/PROVIDER`), aucune cle GCP stockee
- `GCP_SERVICE_ACCOUNT_TEST` / `GCP_SERVICE_ACCOUNT_PROD` : email du compte de service `github-deploy` du projet (utilise aussi par `delete.yml` pour le test)
- `GCP_PROJECT_TEST` : id du projet App Engine de test
- `GCP_PROJECT_PROD` : id du projet App Engine de prod
- `MASTER_VERSION` : nom de la version deployee en prod (ex. `v8`)
