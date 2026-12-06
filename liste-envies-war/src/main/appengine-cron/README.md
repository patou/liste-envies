# Tâche planifiée du récapitulatif par e-mail

`cron.xml` est volontairement hors de `WEB-INF` : le déployer avec l'application échoue tant que l'API
Cloud Scheduler n'est pas activée dans le projet. Pour l'activer, une fois par projet :

1. Activer l'API Cloud Scheduler du projet.
2. Définir les variables d'environnement `DIGEST_MAIL_FROM`, `DIGEST_SECRET`, `APP_BASE_URL`.
3. Déployer : `gcloud app deploy src/main/appengine-cron/cron.xml`.
