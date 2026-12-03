# Tests e2e (Playwright)

Spike : un navigateur réel pilote le vrai front, le vrai backend Java et des émulateurs (Firebase Auth, Datastore). Aucun service Google réel, aucune clé réelle.

## Lancer

```
yarn install
npx playwright install chromium
yarn build-e2e      # build du front avec src/environments/environment.e2e.ts (émulateur Auth)
yarn e2e:stack      # Datastore (8081), Auth (9099), backend + front sur http://localhost:8090
yarn e2e            # tests Playwright (traces et captures dans playwright-report/)
yarn e2e:stop
```

Prérequis : JDK 25, Maven, Node 26. Ne pas lancer le build Angular pendant que la pile tourne sur une machine à 2 Go de RAM (le build est tué faute de mémoire).

## Comment ça marche

- `environment.e2e.ts` : `authEmulatorUrl` fait appeler `connectAuthEmulator` par `main.ts`. Les autres environnements ne l'ont pas défini (aucun effet).
- Le backend s'exécute dans Jetty (`support/Launcher.java`) avec un environnement App Engine factice, car `UserServiceFactory` exige un environnement de requête hors App Engine. Le code du backend n'est pas modifié.
- `AuthFilter` lit `src/main/resources/firebase.json` : `start-stack.sh` en génère un factice (ignoré par git) si absent. Avec `FIREBASE_AUTH_EMULATOR_HOST`, le SDK Admin accepte les jetons non signés de l'émulateur.
- Datastore : `LocalDatastoreHelper` (comme les tests Java), `DATASTORE_EMULATOR_HOST`.
- Le front construit est servi par le même Jetty (même origine, pas de proxy), avec le repli `HistoryApiFallbackFilter` de production.
