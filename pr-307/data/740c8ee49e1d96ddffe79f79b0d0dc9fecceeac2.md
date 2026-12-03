# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: notifications.spec.ts >> une envie ajoutée crée une notification chez le participant
- Location: e2e/tests/notifications.spec.ts:6:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator:  getByText('Notifications').first()
Expected: visible
Received: hidden
Timeout:  10000ms

Call log:
  - Expect "toBeVisible" getByText('Notifications').first() with timeout 10000ms
  - waiting for getByText('Notifications').first()
    24 × locator resolved to <h4 class="wishlist-title" _ngcontent-ng-c1003741365="">Liste notifications mx86kmr8zsp</h4>
       - unexpected value "hidden"

```

```yaml
- button "Toggle sidenav"
- link "Liste d'envies":
  - /url: /
- combobox "State"
- button "Toggle sidenav"
- button "Toggle sidenav"
- button "Toggle sidenav"
- button "Proche mx86kmr8zsp":
  - img "Proche mx86kmr8zsp"
- heading "Bonjour Proche mx86kmr8zsp! Bienvenue sur vos listes d'envies" [level=1]
- button
- link "Liste notifications mx86kmr8zsp de Proprietaire mx86kmr8zsp Proprietaire mx86kmr8zsp":
  - /url: /liste_notifications_mx86kmr8zsp
  - heading "Liste notifications mx86kmr8zsp" [level=2]
  - text: de
  - img "Proprietaire mx86kmr8zsp"
  - text: Proprietaire mx86kmr8zsp
- contentinfo:
  - link "liste d'envies":
    - /url: https://liste-envies.desaintsteban.fr
  - link "github":
    - /url: https://github.com/patou/liste-envies
  - text: made with love by Patrice et Emmanuel DE SAINT STEBAN test/e2e-playwright-spike @ 659d9ee
- tablist:
  - tab [selected]
  - tab
  - tab
- tabpanel:
  - text: Notifications
  - button "Toggle sidenav"
  - navigation
```

# Test source

```ts
  1  | import { expect, Page, test } from "@playwright/test";
  2  | import { ajouterEnvie, creerCompte, creerListe, seConnecter, partagerAvec, ouvrirEdition, ouvrirFiltres, unique, visible } from "./helpers";
  3  | 
  4  | // Parcours 16 du plan : l'action d'un proche (ici l'ajout d'une envie par le
  5  | // propriétaire) crée une notification visible chez le participant.
  6  | test("une envie ajoutée crée une notification chez le participant", async ({ browser, request }) => {
  7  |   const id = unique();
  8  |   const envie = `Plaid ${id}`;
  9  |   const titre = `Liste notifications ${id}`;
  10 |   const proprio = await creerCompte(request, `Proprietaire ${id}`);
  11 |   const proche = await creerCompte(request, `Proche ${id}`);
  12 | 
  13 |   const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  14 |   const pageProprio = await ctxProprio.newPage();
  15 |   await seConnecter(pageProprio, proprio);
  16 |   const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  17 |   await partagerAvec(pageProprio, nom, proche.email);
  18 |   await ajouterEnvie(pageProprio, envie, "35");
  19 | 
  20 |   // Le proche se connecte (ses notifications sont chargées à la connexion) et
  21 |   // ouvre le panneau des notifications.
  22 |   const ctxProche = await browser.newContext({ locale: "fr-FR" });
  23 |   const pageProche = await ctxProche.newPage();
  24 |   await seConnecter(pageProche, proche);
  25 |   await pageProche.locator('button:has(mat-icon:text-matches("^notifications"))').first().click();
> 26 |   await expect(pageProche.getByText("Notifications").first()).toBeVisible();
     |                                                               ^ Error: expect(locator).toBeVisible() failed
  27 |   await expect(
  28 |     pageProche.getByText(/a ajouté une nouvelle envie/).first()
  29 |   ).toBeVisible();
  30 |   await expect(pageProche.getByText(proprio.name).first()).toBeVisible();
  31 |   await pageProche.screenshot({ path: "e2e/.run/shots/notification-ajout-envie.png" });
  32 | 
  33 |   await ctxProprio.close();
  34 |   await ctxProche.close();
  35 | });
  36 | 
```