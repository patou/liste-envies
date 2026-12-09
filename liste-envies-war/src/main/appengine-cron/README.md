# Récapitulatif par e-mail : configuration

Le récapitulatif est envoyé chaque jour à 8 h (Paris) par `cron.yaml` vers `/admin/digest`, seulement aux
personnes qui ont du nouveau. L'envoi passe par le service Mail d'App Engine (ancien projet : quotas
initiaux conservés, pas de repli externe).

## Variables d'environnement (jamais dans le dépôt)

Elles sont renseignées dans les environnements GitHub `production` (secret `DIGEST_SECRET`, variables
`APP_BASE_URL`, `DIGEST_MAIL_FROM`) et `test` (les mêmes, plus `DIGEST_TEST_RECIPIENTS`), puis injectées dans
`appengine-web.xml` au déploiement par `.github/scripts/inject-digest-env.sh` (release.yml et ci.yml).

| Variable | Rôle |
| --- | --- |
| `DIGEST_MAIL_FROM` | adresse expéditrice App Engine, une valeur par environnement (voir « Adresses expéditrices ») |
| `DIGEST_SECRET` | secret long et aléatoire qui signe les liens de désinscription |
| `APP_BASE_URL` | URL publique de l'application (liens du mail) |
| `DIGEST_TEST_RECIPIENTS` | mode test (facultatif) : adresses autorisées, séparées par virgule, point-virgule ou espace. Si définie, seuls ces comptes reçoivent le récapitulatif ; les autres ne reçoivent rien et ne sont pas marqués comme servis. Absente ou vide : tout le monde (production). |
| `VAPID_PUBLIC_KEY` | clé publique Web Push du projet Firebase (Paramètres du projet > Cloud Messaging > Certificats Web Push), une par environnement, en **variable** (pas un secret). Absente ou vide : les notifications push sont désactivées sur l'appareil, sans erreur ni échec du build. |

## Adresses expéditrices

`DIGEST_MAIL_FROM` se règle par environnement (variable du projet), pas dans le code :

| Environnement | `DIGEST_MAIL_FROM` |
| --- | --- |
| Production | `mail-liste-envies@desaintsteban.fr` |
| Test | `test-mail-liste-envies@desaintsteban.fr` |

`APP_BASE_URL` : `https://liste-envie.desaintsteban.fr` en production, `https://test-liste-envies.appspot.com` en test.

Les deux adresses doivent être déclarées dans **Email API Authorized Senders** de chaque projet (console App
Engine, Paramètres), prod comme test : sinon App Engine refuse l'envoi.

Il faut `DIGEST_MAIL_FROM`, `DIGEST_SECRET` et `APP_BASE_URL`, sinon le servlet n'envoie rien. Le service
Mail d'App Engine sur java25 demande d'activer l'API groupée `mail` dans `appengine-web.xml`
(`<app-engine-bundled-services><api>mail</api></app-engine-bundled-services>`, forme documentée pour les
runtimes Java gen2) : c'est fait.

## Tâche planifiée

`cron.yaml` est volontairement hors de `WEB-INF` : le déployer avec l'application échoue tant que l'API
Cloud Scheduler n'est pas activée dans le projet. Il est déployé par la CI à chaque déploiement
(`ci.yml` sur le projet de test, `release.yml` sur la production). Une fois par projet :

1. Activer l'API Cloud Scheduler.
2. Donner au compte de service de déploiement un rôle qui couvre les tâches planifiées : Owner, Editor
   ou Cloud Scheduler Admin (`roles/cloudscheduler.admin`) — App Engine Admin seul ne suffit pas.

Déploiement manuel si besoin : `gcloud app deploy src/main/appengine-cron/cron.yaml`.
