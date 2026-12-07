# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: liste-cycle-de-vie.spec.ts >> archiver une liste : elle disparaît de l'accueil de tous
- Location: e2e/tests/liste-cycle-de-vie.spec.ts:24:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByText('Liste a archiver mxde0b2oj9z')
Expected: 0
Received: 1
Timeout:  10000ms

Call log:
  - Expect "toHaveCount" getByText('Liste a archiver mxde0b2oj9z') with timeout 10000ms
  - waiting for getByText('Liste a archiver mxde0b2oj9z')
    24 × locator resolved to 1 element
       - unexpected value "1"

```

# Page snapshot

```yaml
- generic [ref=f2e5]:
  - text: 
  - generic [ref=f2e8]:
    - generic [ref=f2e10]:
      - button "Toggle sidenav" [ref=f2e11] [cursor=pointer]:
        - img [aria-hidden] [ref=f2e12]: menu
      - link "Liste d'envies" [ref=f2e15] [cursor=pointer]:
        - /url: /
        - img [aria-hidden] [ref=f2e16]: 
        - text: Liste d'envies
      - generic [ref=f2e17]:
        - combobox "State" [ref=f2e22]
        - button "Toggle sidenav" [ref=f2e23] [cursor=pointer]:
          - img [aria-hidden] [ref=f2e24]: notifications_active
        - button "Toggle sidenav" [ref=f2e27] [cursor=pointer]:
          - img [aria-hidden] [ref=f2e28]:
            - text: shopping_cart
            - generic [aria-hidden]: "0"
        - button "Toggle sidenav" [ref=f2e31] [cursor=pointer]:
          - img [aria-hidden] [ref=f2e32]:
            - text: archive
            - generic [aria-hidden]: "0"
        - button [ref=f2e35] [cursor=pointer]:
          - img "Proprietaire E2E" [ref=f2e38]
    - generic [ref=f2e41]:
      - generic [ref=f2e45]:
        - generic [ref=f2e47]:
          - button "Liste mise en page mxddxiteiqp de Proprietaire E2E Proprietaire E2E Menu action Menu action" [expanded] [ref=f2e48] [cursor=pointer]:
            - generic [ref=f2e49]:
              - generic [ref=f2e50]:
                - img [aria-hidden] [ref=f2e53]:
                  - img [aria-hidden] [ref=f2e54]: 
                - generic [ref=f2e56]:
                  - heading "Liste mise en page mxddxiteiqp" [level=1] [ref=f2e57]:
                    - text: Liste mise en page mxddxiteiqp
                    - link [ref=f2e58]:
                      - /url: /liste_mise_en_page_mxddxiteiqp/edit
                      - img [aria-hidden] [ref=f2e59]: edit
                  - paragraph [ref=f2e62]:
                    - text: de
                    - img "Proprietaire E2E" [ref=f2e65]
                    - generic "e2e-mxddxite2ok@example.test" [ref=f2e66]: Proprietaire E2E
              - button "Menu action" [ref=f2e67]:
                - img [aria-hidden] [ref=f2e68]: more_vert
              - button "Menu action" [ref=f2e71]:
                - img [aria-hidden] [ref=f2e72]: keyboard_arrow_up
          - region "Liste mise en page mxddxiteiqp de Proprietaire E2E Proprietaire E2E Menu action Menu action" [ref=f2e76]:
            - generic [ref=f2e78]:
              - generic [ref=f2e80]:
                - paragraph
              - generic [ref=f2e83]:
                - generic [ref=f2e84]:
                  - radiogroup [ref=f2e85]:
                    - radio "Tous" [ref=f2e87] [cursor=pointer]
                    - radio "A offrir" [ref=f2e90] [cursor=pointer]
                    - radio "Offert" [ref=f2e93] [cursor=pointer]
                    - radio "Suggestions" [ref=f2e96] [cursor=pointer]
                  - group [ref=f2e98]:
                    - button "Commentaires" [ref=f2e100] [cursor=pointer]
                - generic [ref=f2e102]:
                  - generic [ref=f2e104]:
                    - generic [ref=f2e105]:
                      - generic [ref=f2e106]: Recherche
                      - textbox "Recherche" [ref=f2e107]:
                        - /placeholder: Un mot clé à rechercher ...
                    - img [aria-hidden] [ref=f2e109]: search
                  - generic [ref=f2e110]: Recherche dans les envies de la liste
                - generic [ref=f2e114]:
                  - generic [ref=f2e117] [cursor=pointer]:
                    - generic [ref=f2e118]: Trier
                    - combobox "Trier" [ref=f2e119]:
                      - generic [ref=f2e120]: date - plus récent
                  - generic [ref=f2e127]: Trier les envies par
              - navigation [ref=f2e131]:
                - generic [ref=f2e134]:
                  - link [ref=f2e135] [cursor=pointer]:
                    - /url: /liste_mise_en_page_mxddxiteiqp/toOffer
                    - generic [ref=f2e137]:
                      - img [aria-hidden] [ref=f2e138]: card_giftcard
                      - text: A offrir
                  - generic [ref=f2e141] [cursor=pointer]:
                    - img [aria-hidden] [ref=f2e142]: refresh
                    - text: Rafraichir
        - generic [ref=f2e147]:
          - generic [ref=f2e148]:
            - generic [ref=f2e149]:
              - generic [ref=f2e150]: 🧣Echarpe mxddxiteiqp
              - button "Actions sur l'envie" [ref=f2e152] [cursor=pointer]:
                - img [aria-hidden] [ref=f2e153]: more_vert
            - generic [ref=f2e156]:
              - generic [ref=f2e157]:
                - img [aria-hidden] [ref=f2e158]: date_range
                - text: 2 minutes ago
              - generic [ref=f2e159]:
                - img "Proprietaire E2E" [ref=f2e162]
                - generic [ref=f2e163]: Proprietaire E2E
            - separator [ref=f2e164]
          - 'img "Illustration : 🧣" [ref=f2e165]':
            - generic [aria-hidden] [ref=f2e166]: 🧣
          - generic [ref=f2e167]:
            - listbox [ref=f2e169]:
              - generic [ref=f2e170]:
                - option "25" [selected] [ref=f2e171] [cursor=pointer]
                - button "euro_symbol" [ref=f2e174] [cursor=pointer]
            - generic [ref=f2e176]:
              - paragraph
            - button [ref=f2e178] [cursor=pointer]:
              - generic [ref=f2e180]:
                - img [aria-hidden] [ref=f2e181]:
                  - text: comment
                  - generic [aria-hidden]: "0"
                - text: Commentaire
          - button "Modifier" [ref=f2e184]
        - button "Ajouter une nouvelle envie" [active] [ref=f2e189] [cursor=pointer]:
          - img [aria-hidden] [ref=f2e190]: add
      - contentinfo [ref=f2e194]:
        - generic [ref=f2e195]:
          - link "liste d'envies" [ref=f2e196] [cursor=pointer]:
            - /url: https://liste-envies.desaintsteban.fr
          - link "github" [ref=f2e197] [cursor=pointer]:
            - /url: https://github.com/patou/liste-envies
        - generic [ref=f2e198]: made with love by Patrice et Emmanuel DE SAINT STEBAN
        - generic "00914894899f3ce45f6be7b11bca234abe3a7b9b" [ref=f2e199]: feat/notifications-recap-mail @ 0091489
  - text: 
```

# Test source

```ts
  1   | import { expect, Page, test } from "@playwright/test";
  2   | import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";
  3   | 
  4   | /** Partage la liste à un email depuis la page d'édition. */
  5   | async function partagerAvec(page: Page, nom: string, email: string) {
  6   |   await page.goto(`/${nom}/edit`);
  7   |   await expect(page.getByRole("heading", { name: /Editer/ })).toBeVisible();
  8   |   await page.getByRole("button", { name: "Suivant" }).click();
  9   |   await page.getByLabel("Emails").fill(email);
  10  |   await page
  11  |     .locator('app-user-share button:has(mat-icon:text-is("person_add"))')
  12  |     .click();
  13  |   await expect(page.getByText(email).first()).toBeVisible();
  14  |   const maj = page.waitForResponse(
  15  |     r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)
  16  |   );
  17  |   await page.getByRole("button", { name: "Mettre à jour la liste" }).click();
  18  |   expect((await maj).ok()).toBeTruthy();
  19  |   await expect(page).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  20  | }
  21  | 
  22  | // Parcours 13 du plan : archiver une liste la retire de l'accueil du
  23  | // propriétaire et de celui des invités.
  24  | test("archiver une liste : elle disparaît de l'accueil de tous", async ({ browser, request }) => {
  25  |   const id = unique();
  26  |   const titre = `Liste a archiver ${id}`;
  27  |   const proprio = await creerCompte(request, "Proprietaire E2E");
  28  |   const proche = await creerCompte(request, `Proche ${id}`);
  29  | 
  30  |   const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  31  |   const pageProprio = await ctxProprio.newPage();
  32  |   await seConnecter(pageProprio, proprio);
  33  |   const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  34  |   await ajouterEnvie(pageProprio, `Montre ${id}`, "99");
  35  |   await partagerAvec(pageProprio, nom, proche.email);
  36  | 
  37  |   // Le proche voit la liste sur son accueil.
  38  |   const ctxProche = await browser.newContext({ locale: "fr-FR" });
  39  |   const pageProche = await ctxProche.newPage();
  40  |   await seConnecter(pageProche, proche);
  41  |   await expect(visible(pageProche, titre)).toBeVisible();
  42  | 
  43  |   // Le propriétaire archive la liste depuis le menu d'administration.
  44  |   await pageProprio.goto(`/${nom}/toOffer`);
  45  |   await pageProprio.locator("button.menu-admin-list-button").click();
  46  |   const archivage = pageProprio.waitForResponse(
  47  |     r => r.request().method() === "PUT" && r.url().includes(`/api/list/${nom}/archive`)
  48  |   );
  49  |   await pageProprio.getByRole("menuitem", { name: /Archiver la liste/ }).click();
  50  |   expect((await archivage).ok()).toBeTruthy();
  51  |   await expect(pageProprio).toHaveURL(/\/$/);
  52  | 
  53  |   // La liste n'apparaît plus sur l'accueil, ni pour le propriétaire ni pour l'invité.
> 54  |   await expect(pageProprio.getByText(titre)).toHaveCount(0);
      |                                              ^ Error: expect(locator).toHaveCount(expected) failed
  55  |   await pageProche.reload();
  56  |   await expect(pageProche.getByText(titre)).toHaveCount(0);
  57  |   await pageProprio.screenshot({ path: "e2e/.run/shots/liste-archivee-accueil.png" });
  58  | 
  59  |   await ctxProprio.close();
  60  |   await ctxProche.close();
  61  | });
  62  | 
  63  | // Parcours 14 du plan : la page Reçus montre les cadeaux reçus (envies
  64  | // archivées de mes listes), le panier montre ce que j'ai réservé chez les
  65  | // autres.
  66  | test("page Reçus et panier des cadeaux offerts", async ({ browser, request }) => {
  67  |   const id = unique();
  68  |   const envie = `Velo pliant ${id}`;
  69  |   const proprio = await creerCompte(request, "Proprietaire E2E");
  70  |   const visiteur = await creerCompte(request, `Visiteur ${id}`);
  71  | 
  72  |   const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  73  |   const pageProprio = await ctxProprio.newPage();
  74  |   await seConnecter(pageProprio, proprio);
  75  |   const nom = await creerListe(pageProprio, `Liste recus ${id}`, "Ouvert / Connecté");
  76  |   await ajouterEnvie(pageProprio, envie, "150");
  77  | 
  78  |   // Le visiteur réserve l'envie.
  79  |   const ctxVisiteur = await browser.newContext({ locale: "fr-FR" });
  80  |   const pageVisiteur = await ctxVisiteur.newPage();
  81  |   await seConnecter(pageVisiteur, visiteur);
  82  |   await pageVisiteur.goto(`/${nom}/toOffer`);
  83  |   const don = pageVisiteur.waitForResponse(
  84  |     r => r.request().method() !== "GET" && r.url().includes("/give/")
  85  |   );
  86  |   await pageVisiteur.getByRole("button", { name: "je souhaite l'offrir" }).click();
  87  |   expect((await don).ok()).toBeTruthy();
  88  |   await expect(pageVisiteur.getByRole("button", { name: "Annuler ma participation" })).toBeVisible();
  89  | 
  90  |   // Le propriétaire archive l'envie : cadeau reçu.
  91  |   await pageProprio.goto(`/${nom}/toOffer`);
  92  |   await pageProprio.locator('app-wish-card button:has(mat-icon:text-is("more_vert"))').first().click();
  93  |   const archivage = pageProprio.waitForResponse(
  94  |     r => r.request().method() === "PUT" && r.url().includes("/archive/")
  95  |   );
  96  |   await pageProprio.getByRole("menuitem", { name: "Archiver" }).click();
  97  |   expect((await archivage).ok()).toBeTruthy();
  98  | 
  99  |   // La page Reçus du propriétaire montre l'envie.
  100 |   await pageProprio.goto("/received");
  101 |   await expect(pageProprio.getByRole("heading", { name: /Mes cadeaux reçus/ })).toBeVisible();
  102 |   await expect(visible(pageProprio, envie)).toBeVisible();
  103 |   await pageProprio.screenshot({ path: "e2e/.run/shots/cadeaux-recus.png" });
  104 | 
  105 |   // Le panier du visiteur montre ce qu'il a réservé (chargé à la connexion).
  106 |   await pageVisiteur.goto("/");
  107 |   await pageVisiteur.reload();
  108 |   await pageVisiteur.waitForTimeout(2500); // chargement différé du panier après connexion
  109 |   await pageVisiteur.locator('button:has(mat-icon:text-is("shopping_cart"))').first().click();
  110 |   await expect(visible(pageVisiteur, envie)).toBeVisible();
  111 |   await pageVisiteur.screenshot({ path: "e2e/.run/shots/panier-cadeaux-offerts.png" });
  112 | 
  113 |   await ctxProprio.close();
  114 |   await ctxVisiteur.close();
  115 | });
  116 | 
```