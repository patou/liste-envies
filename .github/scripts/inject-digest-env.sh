#!/usr/bin/env bash
# Injecte les variables du récapitulatif e-mail (digest) et la clé publique Web Push (VAPID_PUBLIC_KEY, sans
# secret : le navigateur la lit via l'API) dans appengine-web.xml avant le déploiement.
# Aucune valeur dans le dépôt : elles viennent des secrets et variables de l'environnement GitHub
# (« production » pour release.yml, « test » pour ci.yml). Seules les variables non vides sont écrites ;
# sans elles, le récapitulatif reste désactivé (DigestServlet n'envoie rien si la config est absente).
set -euo pipefail

FILE="${1:?chemin de appengine-web.xml}"
VARS="DIGEST_SECRET APP_BASE_URL DIGEST_MAIL_FROM DIGEST_TEST_RECIPIENTS VAPID_PUBLIC_KEY"

python3 - "$FILE" $VARS <<'PY'
import os
import re
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    xml = f.read()

def esc(value):
    return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")

written = []
for name in sys.argv[2:]:
    value = os.environ.get(name, "").strip()
    if value:
        written.append('        <env-var name="%s" value="%s" />' % (name, esc(value)))

# Remplace un bloc existant (re-déploiement) puis insère avant la balise de fin.
xml = re.sub(r"\s*<env-variables>.*?</env-variables>", "", xml, flags=re.S)
if written:
    block = "    <env-variables>\n" + "\n".join(written) + "\n    </env-variables>\n"
    xml = xml.replace("</appengine-web-app>", block + "</appengine-web-app>")
    print("env-variables injectées : " + ", ".join(sys.argv[1 + i] for i in range(len(sys.argv) - 1) if os.environ.get(sys.argv[1 + i], "").strip()))
else:
    print("aucune variable digest définie : le récapitulatif restera désactivé")

with open(path, "w", encoding="utf-8") as f:
    f.write(xml)
PY
