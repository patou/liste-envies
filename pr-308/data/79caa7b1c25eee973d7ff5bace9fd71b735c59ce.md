# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: image-et-footer.spec.ts >> une envie avec une image affiche l'image sur sa carte
- Location: e2e/tests/image-et-footer.spec.ts:6:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('app-wish-card img[src*="/assets/images/undraw_gift_card_6ekc.png"]').first()
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('app-wish-card img[src*="/assets/images/undraw_gift_card_6ekc.png"]').first() with timeout 10000ms
  - waiting for locator('app-wish-card img[src*="/assets/images/undraw_gift_card_6ekc.png"]').first()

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
- button "Liste images mx8x9rnvigh de Proprietaire E2E Proprietaire E2E Menu action Menu action" [expanded]:
  - heading "Liste images mx8x9rnvigh" [level=1]:
    - text: Liste images mx8x9rnvigh
    - link:
      - /url: /liste_images_mx8x9rnvigh/edit
  - paragraph:
    - text: de
    - img "Proprietaire E2E"
    - text: Proprietaire E2E
  - button "Menu action"
  - button "Menu action"
- region "Liste images mx8x9rnvigh de Proprietaire E2E Proprietaire E2E Menu action Menu action":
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
      - /url: /liste_images_mx8x9rnvigh/toOffer
    - text: Rafraichir
- text: Cadre photo mx8x9rnvigh/assets/images/undraw_gift_card_6ekc.png
- button
- text: a few seconds ago
- img "Proprietaire E2E"
- text: Proprietaire E2E
- separator
- listbox:
  - option "15" [selected]
  - button "euro_symbol"
- paragraph
- button "Modifier"
- button "Ajouter une nouvelle envie"
- contentinfo:
  - link "liste d'envies":
    - /url: https://liste-envies.desaintsteban.fr
  - link "github":
    - /url: https://github.com/patou/liste-envies
  - text: made with love by Patrice et Emmanuel DE SAINT STEBAN fix/e2e-findings @ 20503e9
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import { creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";
  3  | 
  4  | // Parcours 17 du plan : ajouter une image à une envie (par URL) et la
  5  | // retrouver sur la carte, même après rechargement.
  6  | test("une envie avec une image affiche l'image sur sa carte", async ({ page, request }) => {
  7  |   const id = unique();
  8  |   const envie = `Cadre photo ${id}`;
  9  |   await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  10 |   await creerListe(page, `Liste images ${id}`);
  11 | 
  12 |   await page.locator("button[mat-fab]").click();
  13 |   const edition = page.getByRole("dialog");
  14 |   await edition.getByLabel("Titre").fill(envie);
  15 |   await edition.getByLabel("Prix").fill("15");
  16 |   await edition.getByLabel("Ajouter une image par Url").fill("/assets/images/undraw_gift_card_6ekc.png");
  17 |   await edition.getByRole("button", { name: "Ajouter l'image" }).click();
  18 |   const ajout = page.waitForResponse(
  19 |     r => r.request().method() === "POST" && r.url().includes("/api/wishes/")
  20 |   );
  21 |   await edition.getByRole("button", { name: "Ajouter", exact: true }).click();
  22 |   expect((await ajout).ok()).toBeTruthy();
  23 | 
  24 |   // L'image est sur la carte, et toujours après rechargement.
  25 |   const image = page.locator('app-wish-card img[src*="/assets/images/undraw_gift_card_6ekc.png"]');
> 26 |   await expect(image.first()).toBeVisible();
     |                               ^ Error: expect(locator).toBeVisible() failed
  27 |   await page.reload();
  28 |   await expect(image.first()).toBeVisible();
  29 |   await page.screenshot({ path: "e2e/.run/shots/envie-avec-image.png" });
  30 | });
  31 | 
  32 | // Parcours 22 du plan : en test, le pied de page affiche « branche @ commit »,
  33 | // ce qui prouve que le build testé est bien celui de la PR.
  34 | test("le pied de page affiche la branche et le commit testés", async ({ page }) => {
  35 |   const sha = process.env.GITHUB_SHA;
  36 |   const branche = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME;
  37 |   test.skip(!sha || !branche, "variables de CI absentes (hors GitHub Actions)");
  38 | 
  39 |   await page.goto("/");
  40 |   const info = page.locator("footer .build-info");
  41 |   await expect(info).toContainText(branche || "");
  42 |   await expect(info).toHaveAttribute("title", sha || "");
  43 |   await page.screenshot({ path: "e2e/.run/shots/pied-de-page.png" });
  44 | });
  45 | 
```