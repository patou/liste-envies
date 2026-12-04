# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: partage-et-confidentialite.spec.ts >> renommer une liste ; la page d'édition est refusée au non-propriétaire
- Location: e2e/tests/partage-et-confidentialite.spec.ts:78:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Liste renommee mx8f6gv6sb2').and(locator(':visible')).first()
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Liste renommee mx8f6gv6sb2').and(locator(':visible')).first() with timeout 10000ms
  - waiting for getByText('Liste renommee mx8f6gv6sb2').and(locator(':visible')).first()

```

```yaml
- button "Toggle sidenav"
- link "Liste d'envies":
  - /url: /
- combobox "State"
- button "Toggle sidenav"
- button "Toggle sidenav"
- button "Toggle sidenav"
- button "Proprietaire E2E":
  - img "Proprietaire E2E"
- button "Liste a renommer mx8f6gv6sb2 de Proprietaire E2E Proprietaire E2E Menu action Menu action" [expanded]:
  - heading "Liste a renommer mx8f6gv6sb2" [level=1]:
    - text: Liste a renommer mx8f6gv6sb2
    - link:
      - /url: /liste_a_renommer_mx8f6gv6sb2/edit
  - paragraph:
    - text: de
    - img "Proprietaire E2E"
    - text: Proprietaire E2E
  - button "Menu action"
  - button "Menu action"
- region "Liste a renommer mx8f6gv6sb2 de Proprietaire E2E Proprietaire E2E Menu action Menu action":
  - paragraph
  - radiogroup:
    - radio "Tous"
    - radio "A offrir"
    - radio "Offert"
    - radio "Suggestions"
  - group:
    - button "Commentaires"
  - text: Recherche
  - textbox "Recherche":
    - /placeholder: Un mot clé à rechercher ...
  - text: Recherche dans les envies de la liste Trier
  - combobox "Trier": date - plus récent
  - text: Trier les envies par
  - navigation:
    - link "A offrir":
      - /url: /liste_a_renommer_mx8f6gv6sb2/toOffer
    - text: Rafraichir
- button
- contentinfo:
  - link "liste d'envies":
    - /url: https://liste-envies.desaintsteban.fr
  - link "github":
    - /url: https://github.com/patou/liste-envies
  - text: made with love by Patrice et Emmanuel DE SAINT STEBAN test/e2e-playwright-spike @ 1fff70b
```

# Test source

```ts
  1   | import { expect, Page, test } from "@playwright/test";
  2   | import { ajouterEnvie, creerCompte, creerListe, seConnecter, partagerAvec, ouvrirEdition, ouvrirFiltres, unique, visible } from "./helpers";
  3   | 
  4   | // Parcours 6 du plan : le propriétaire invite un proche par email ; le proche
  5   | // rejoint la liste par le lien et voit les envies.
  6   | test("le propriétaire partage sa liste privée à un proche", async ({ browser, request }) => {
  7   |   const id = unique();
  8   |   const envie = `Bougie ${id}`;
  9   |   const proprio = await creerCompte(request, "Proprietaire E2E");
  10  |   const proche = await creerCompte(request, `Proche ${id}`);
  11  | 
  12  |   const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  13  |   const pageProprio = await ctxProprio.newPage();
  14  |   await seConnecter(pageProprio, proprio);
  15  |   const nom = await creerListe(pageProprio, `Liste partagee ${id}`, "Limité / Privé");
  16  |   // Le partage est fait avant l'ajout de l'envie (voir edition-liste-bug.spec.ts :
  17  |   // enregistrer l'édition d'une liste qui a déjà des envies les fait disparaître).
  18  |   await partagerAvec(pageProprio, nom, proche.email);
  19  |   await ajouterEnvie(pageProprio, envie, "18");
  20  |   await pageProprio.screenshot({ path: "e2e/.run/shots/liste-partagee.png" });
  21  | 
  22  |   // Le proche ouvre le lien de la liste : il voit l'envie et peut l'offrir.
  23  |   const ctxProche = await browser.newContext({ locale: "fr-FR" });
  24  |   const pageProche = await ctxProche.newPage();
  25  |   await seConnecter(pageProche, proche);
  26  |   await pageProche.goto(`/${nom}/toOffer`);
  27  |   await expect(visible(pageProche, envie)).toBeVisible();
  28  |   await expect(pageProche.getByRole("button", { name: "je souhaite l'offrir" })).toBeVisible();
  29  | 
  30  |   await ctxProprio.close();
  31  |   await ctxProche.close();
  32  | });
  33  | 
  34  | // Modes de partage : une liste privée n'affiche rien aux non invités, et
  35  | // demande la connexion à un visiteur anonyme.
  36  | test("une liste privée reste invisible aux non invités", async ({ browser, request }) => {
  37  |   const id = unique();
  38  |   const envie = `Secret ${id}`;
  39  |   const titre = `Liste privee ${id}`;
  40  |   const proprio = await creerCompte(request, "Proprietaire E2E");
  41  |   const inconnu = await creerCompte(request, "Inconnu E2E");
  42  | 
  43  |   const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  44  |   const pageProprio = await ctxProprio.newPage();
  45  |   await seConnecter(pageProprio, proprio);
  46  |   const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  47  |   await ajouterEnvie(pageProprio, envie, "22");
  48  |   await ctxProprio.close();
  49  | 
  50  |   // Un utilisateur connecté mais non invité : aucune envie, aucune action.
  51  |   const ctxInconnu = await browser.newContext({ locale: "fr-FR" });
  52  |   const pageInconnu = await ctxInconnu.newPage();
  53  |   await seConnecter(pageInconnu, inconnu);
  54  |   await pageInconnu.goto(`/${nom}/toOffer`);
  55  |   await expect(pageInconnu.getByText(envie)).toHaveCount(0);
  56  |   await expect(
  57  |     pageInconnu.getByRole("button", { name: "je souhaite l'offrir" })
  58  |   ).toHaveCount(0);
  59  |   await pageInconnu.screenshot({ path: "e2e/.run/shots/liste-privee-non-invite.png" });
  60  |   await ctxInconnu.close();
  61  | 
  62  |   // Un visiteur anonyme : la connexion est demandée, puis renvoi si annulée.
  63  |   const ctxAnon = await browser.newContext({ locale: "fr-FR" });
  64  |   const pageAnon = await ctxAnon.newPage();
  65  |   await pageAnon.goto(`/${nom}/toOffer`);
  66  |   const dialog = pageAnon.getByRole("dialog");
  67  |   await expect(
  68  |     dialog.getByText("Vous devez être connecté pour avoir accès à cette page")
  69  |   ).toBeVisible();
  70  |   await expect(pageAnon.getByText(envie)).toHaveCount(0);
  71  |   await dialog.locator("button.close-btn").click();
  72  |   await expect(pageAnon).toHaveURL(/\/connect$/);
  73  |   await ctxAnon.close();
  74  | });
  75  | 
  76  | // Parcours 12 du plan : le propriétaire renomme sa liste ; un non-propriétaire
  77  | // est refusé sur la page de modification.
  78  | test("renommer une liste ; la page d'édition est refusée au non-propriétaire", async ({ browser, request }) => {
  79  |   const id = unique();
  80  |   const proprio = await creerCompte(request, "Proprietaire E2E");
  81  |   const proche = await creerCompte(request, "Proche E2E");
  82  | 
  83  |   const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  84  |   const pageProprio = await ctxProprio.newPage();
  85  |   await seConnecter(pageProprio, proprio);
  86  |   const nom = await creerListe(pageProprio, `Liste a renommer ${id}`, "Ouvert / Connecté");
  87  | 
  88  |   // Renommage depuis la page d'édition.
  89  |   const nouveauTitre = `Liste renommee ${id}`;
  90  |   await ouvrirEdition(pageProprio, nom);
  91  |   await pageProprio.getByLabel("Titre").fill(nouveauTitre);
  92  |   await pageProprio.getByRole("button", { name: "Suivant" }).click();
  93  |   const maj = pageProprio.waitForResponse(
  94  |     r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)
  95  |   );
  96  |   await pageProprio.getByRole("button", { name: "Mettre à jour la liste" }).click();
  97  |   expect((await maj).ok()).toBeTruthy();
  98  |   await expect(pageProprio).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  99  |   await pageProprio.reload();
> 100 |   await expect(visible(pageProprio, nouveauTitre)).toBeVisible();
      |                                                    ^ Error: expect(locator).toBeVisible() failed
  101 |   // Le nouveau titre est aussi sur l'accueil.
  102 |   await pageProprio.goto("/");
  103 |   await expect(visible(pageProprio, nouveauTitre)).toBeVisible();
  104 | 
  105 |   // Un proche connecté ne peut pas ouvrir la page d'édition.
  106 |   const ctxProche = await browser.newContext({ locale: "fr-FR" });
  107 |   const pageProche = await ctxProche.newPage();
  108 |   await seConnecter(pageProche, proche);
  109 |   await pageProche.goto(`/${nom}/edit`);
  110 |   await expect(pageProche).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  111 |   await expect(pageProche.getByRole("heading", { name: /Editer/ })).toHaveCount(0);
  112 | 
  113 |   await ctxProprio.close();
  114 |   await ctxProche.close();
  115 | });
  116 | 
  117 | // Parcours 18 du plan : une adresse de liste inconnue affiche un message
  118 | // clair, pas un écran blanc.
  119 | test("une adresse de liste inconnue affiche la page introuvable", async ({ page }) => {
  120 |   await page.goto(`/liste_inconnue_${unique()}/toOffer`);
  121 |   await expect(page).toHaveURL(/\/notExist/);
  122 |   await expect(page.getByRole("heading", { name: /n'existe pas/ })).toBeVisible();
  123 |   await page.screenshot({ path: "e2e/.run/shots/liste-inconnue.png" });
  124 | });
  125 | 
```