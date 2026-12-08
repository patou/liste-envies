# Récapitulatif par e-mail : configuration

Le récapitulatif est envoyé chaque jour à 8 h (Paris) par `cron.xml` vers `/admin/digest`, seulement aux
personnes qui ont du nouveau. L'envoi passe par le service Mail d'App Engine (ancien projet : quotas
initiaux conservés, pas de repli externe).

## Variables d'environnement (jamais dans le dépôt)

| Variable | Rôle |
| --- | --- |
| `DIGEST_MAIL_FROM` | adresse expéditrice App Engine : adresse d'un développeur du projet (rôle Propriétaire, Éditeur ou Administrateur App Engine) ou `xxx@<projet>.appspotmail.com` |
| `DIGEST_SECRET` | secret long et aléatoire qui signe les liens de désinscription |
| `APP_BASE_URL` | URL publique de l'application (liens du mail) |
| `DIGEST_TEST_RECIPIENTS` | mode test (facultatif) : adresses autorisées, séparées par virgule, point-virgule ou espace. Si définie, seuls ces comptes reçoivent le récapitulatif ; les autres ne reçoivent rien et ne sont pas marqués comme servis. Absente ou vide : tout le monde (production). |

Il faut `DIGEST_MAIL_FROM`, `DIGEST_SECRET` et `APP_BASE_URL`, sinon le servlet n'envoie rien. Le service
Mail d'App Engine sur java25 demande d'activer l'API groupée `mail` dans `appengine-web.xml`
(`<app-engine-bundled-services><api>mail</api></app-engine-bundled-services>`, forme documentée pour les
runtimes Java gen2) : c'est fait.

## Tâche planifiée

`cron.xml` est volontairement hors de `WEB-INF` : le déployer avec l'application échoue tant que l'API
Cloud Scheduler n'est pas activée dans le projet. Une fois par projet :

1. Activer l'API Cloud Scheduler.
2. Déployer : `gcloud app deploy src/main/appengine-cron/cron.xml`.
