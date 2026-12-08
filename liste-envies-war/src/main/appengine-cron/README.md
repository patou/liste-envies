# Récapitulatif par e-mail : configuration

Le récapitulatif est envoyé chaque jour à 8 h (Paris) par `cron.xml` vers `/admin/digest`, seulement aux
personnes qui ont du nouveau. L'envoi essaie d'abord le service Mail d'App Engine ; si cela échoue ou n'est pas disponible, il se replie sur
l'API transactionnelle de **Brevo** (`POST https://api.brevo.com/v3/smtp/email`), activée seulement si
`BREVO_API_KEY` est définie.

## Côté Brevo (gratuit : 300 e-mails par jour, un bandeau « Sent with Brevo » est ajouté)

1. Créer un compte Brevo (offre Free).
2. Expéditeur : *Expéditeurs, domaines et IP dédiées* > *Expéditeurs* > ajouter l'adresse d'envoi et la valider
   par le lien reçu. Mieux : authentifier un domaine (enregistrements DNS Brevo code, DKIM, DMARC), ce qui
   valide toutes ses adresses et évite le classement en spam.
3. Créer une clé API (*SMTP et API* > *Clés API*).

## Variables d'environnement (jamais dans le dépôt)

| Variable | Rôle |
| --- | --- |
| `DIGEST_MAIL_FROM` | adresse expéditrice App Engine (adresse de développeur du projet ou `xxx@<projet>.appspotmail.com`) |
| `BREVO_API_KEY` | clé API Brevo (repli) |
| `BREVO_MAIL_FROM` | adresse expéditrice validée dans Brevo (par défaut `DIGEST_MAIL_FROM`) |
| `DIGEST_MAIL_FROM_NAME` | nom affiché pour Brevo (facultatif, « Liste de mes envies ») |
| `DIGEST_SECRET` | secret long et aléatoire qui signe les liens de désinscription |
| `APP_BASE_URL` | URL publique de l'application (liens du mail) |
| `DIGEST_TEST_RECIPIENTS` | mode test (facultatif) : adresses autorisées, séparées par virgule, point-virgule ou espace. Si définie, seuls ces comptes reçoivent le récapitulatif ; les autres ne reçoivent rien et ne sont pas marqués comme servis. Absente ou vide : tout le monde (production). |

Il faut au moins `DIGEST_MAIL_FROM` ou `BREVO_API_KEY`, plus `DIGEST_SECRET` et `APP_BASE_URL`, sinon le servlet
n'envoie rien. Le service Mail d'App Engine sur java25 demande d'activer l'API groupée `mail` dans
`appengine-web.xml` (`<app-engine-bundled-services><api>mail</api></app-engine-bundled-services>`, forme documentée pour
les runtimes Java gen2) : c'est fait. Sans ce réglage, l'envoi App Engine échouerait et Brevo prendrait le relais.

## Tâche planifiée

`cron.xml` est volontairement hors de `WEB-INF` : le déployer avec l'application échoue tant que l'API
Cloud Scheduler n'est pas activée dans le projet. Une fois par projet :

1. Activer l'API Cloud Scheduler.
2. Déployer : `gcloud app deploy src/main/appengine-cron/cron.xml`.
