#!/usr/bin/env bash
# Démarre la pile locale des tests e2e : émulateur Datastore (8081), émulateur Firebase Auth (9099),
# backend Java + front construit (8090, même origine, comme en production).
# Prérequis : JDK 25, Maven, Node, `yarn build-e2e` déjà exécuté, `firebase-tools` (npx).
# Aucun service Google réel n'est utilisé : le firebase.json du backend est un compte de service factice.
set -euo pipefail
cd "$(dirname "$0")"
FRONT="$(cd .. && pwd)"
WAR="$FRONT/../liste-envies-war"
RUN="$FRONT/e2e/.run"
mkdir -p "$RUN/webapp/WEB-INF" "$RUN/launcher"

export GOOGLE_CLOUD_PROJECT=demo-liste-envies DATASTORE_PROJECT_ID=demo-liste-envies GCLOUD_PROJECT=demo-liste-envies
export DATASTORE_EMULATOR_HOST=localhost:8081 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099

# 1. Compte de service factice (ignoré par git) : l'émulateur Auth accepte des jetons non signés.
FJ="$WAR/src/main/resources/firebase.json"
if [ ! -f "$FJ" ]; then
  openssl genrsa 2048 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -out "$RUN/key.pem"
  python3 - "$RUN/key.pem" "$FJ" <<'PY'
import json, sys
json.dump({"type": "service_account", "project_id": "demo-liste-envies", "private_key_id": "e2e",
           "private_key": open(sys.argv[1]).read(),
           "client_email": "e2e@demo-liste-envies.iam.gserviceaccount.com", "client_id": "1",
           "token_uri": "https://oauth2.googleapis.com/token"}, open(sys.argv[2], "w"))
PY
fi

# 2. Compilation du backend et classpaths.
(cd "$WAR" && mvn -B -q -DskipTests compile dependency:build-classpath -Dmdep.outputFile="$RUN/app-cp.txt" -Dmdep.includeScope=test)
(cd "$FRONT/e2e/support" && mvn -B -q dependency:build-classpath -Dmdep.outputFile="$RUN/jetty-cp.txt")
APPCP="$(tr ':' '\n' < "$RUN/app-cp.txt" | grep -v -E 'servlet-api|/jetty|junit|mockito|assertj|byte-buddy|objenesis' | paste -sd:)"
FULLCP="$(cat "$RUN/jetty-cp.txt"):$APPCP"
mkdir -p "$RUN/classes" && javac -d "$RUN/classes" -cp "$FULLCP" support/Launcher.java support/DatastoreEmulator.java

# 3. Application web : web.xml + classes du backend + front construit.
cp "$WAR/src/main/webapp/WEB-INF/web.xml" "$RUN/webapp/WEB-INF/web.xml"
ln -sfn "$WAR/target/liste-envies/WEB-INF/classes" "$RUN/webapp/WEB-INF/classes"
cp -r "$FRONT/dist/browser/." "$RUN/webapp/"

# 4. Services (journaux dans e2e/.run/*.log).
java -cp "$RUN/classes:$FULLCP" DatastoreEmulator > "$RUN/datastore.log" 2>&1 &
echo $! > "$RUN/datastore.pid"
(cd "$FRONT/e2e" && npx --yes firebase-tools@latest emulators:start --only auth --project demo-liste-envies --config firebase.json > "$RUN/auth.log" 2>&1 & echo $! > "$RUN/auth.pid")
until grep -q 'DATASTORE READY' "$RUN/datastore.log"; do sleep 1; done
java -cp "$RUN/classes:$FULLCP" Launcher "$RUN/webapp" 8090 > "$RUN/backend.log" 2>&1 &
echo $! > "$RUN/backend.pid"
until curl -s -o /dev/null http://localhost:8090/api/list; do sleep 1; done
until curl -s -o /dev/null http://127.0.0.1:9099/; do sleep 1; done
echo "Pile e2e prête : http://localhost:8090 (Auth 9099, Datastore 8081)"
