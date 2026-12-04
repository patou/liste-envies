# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: edition-liste-bug.spec.ts >> bug connu : une envie survit au partage fait après son ajout
- Location: e2e/tests/edition-liste-bug.spec.ts:9:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  locator('app-wish-card')
Expected: 1
Received: 0
Timeout:  10000ms

Call log:
  - Expect "toHaveCount" locator('app-wish-card') with timeout 10000ms
  - waiting for locator('app-wish-card')
    23 × locator resolved to 0 elements
       - unexpected value "0"

```

# Page snapshot

```yaml
- generic [ref=f3e5]:
  - text: 
  - generic [ref=f3e8]:
    - generic [ref=f3e10]:
      - button "Toggle sidenav" [ref=f3e11] [cursor=pointer]:
        - img [aria-hidden] [ref=f3e12]: menu
      - link "Liste d'envies" [ref=f3e15] [cursor=pointer]:
        - /url: /
        - img [aria-hidden] [ref=f3e16]: 
        - text: Liste d'envies
      - generic [ref=f3e17]:
        - combobox "State" [ref=f3e22]
        - button "Toggle sidenav" [ref=f3e23] [cursor=pointer]:
          - img [aria-hidden] [ref=f3e24]:
            - text: notifications_active
            - generic [aria-hidden]: "1"
        - button "Toggle sidenav" [ref=f3e27] [cursor=pointer]:
          - img [aria-hidden] [ref=f3e28]:
            - text: shopping_cart
            - generic [aria-hidden]: "0"
        - button "Toggle sidenav" [ref=f3e31] [cursor=pointer]:
          - img [aria-hidden] [ref=f3e32]:
            - text: archive
            - generic [aria-hidden]: "0"
        - button [ref=f3e35] [cursor=pointer]:
          - img "Proprietaire E2E" [ref=f3e38]
    - generic [ref=f3e41]:
      - generic [ref=f3e45]:
        - generic [ref=f3e47]:
          - button "Liste edition mx8f2xzn9q3 de Proprietaire E2E Proprietaire E2E Menu action Menu action" [expanded] [ref=f3e48] [cursor=pointer]:
            - generic [ref=f3e49]:
              - generic [ref=f3e50]:
                - img [aria-hidden] [ref=f3e53]:
                  - img [aria-hidden] [ref=f3e54]: 
                - generic [ref=f3e56]:
                  - heading "Liste edition mx8f2xzn9q3" [level=1] [ref=f3e57]:
                    - text: Liste edition mx8f2xzn9q3
                    - link [ref=f3e58]:
                      - /url: /liste_edition_mx8f2xzn9q3/edit
                      - img [aria-hidden] [ref=f3e59]: edit
                  - paragraph [ref=f3e62]:
                    - text: de
                    - img "Proprietaire E2E" [ref=f3e65]
                    - generic "e2e-mx8f2xzzmax@example.test" [ref=f3e66]: Proprietaire E2E
              - button "Menu action" [ref=f3e67]:
                - img [aria-hidden] [ref=f3e68]: more_vert
              - button "Menu action" [ref=f3e71]:
                - img [aria-hidden] [ref=f3e72]: keyboard_arrow_up
          - region "Liste edition mx8f2xzn9q3 de Proprietaire E2E Proprietaire E2E Menu action Menu action" [ref=f3e76]:
            - generic [ref=f3e78]:
              - generic [ref=f3e80]:
                - paragraph
              - generic [ref=f3e83]:
                - generic [ref=f3e84]:
                  - radiogroup [ref=f3e85]:
                    - radio "Tous" [ref=f3e87] [cursor=pointer]
                    - radio "A offrir" [ref=f3e90] [cursor=pointer]
                    - radio "Offert" [ref=f3e93] [cursor=pointer]
                    - radio "Suggestions" [ref=f3e96] [cursor=pointer]
                  - group [ref=f3e98]:
                    - button "Commentaires" [ref=f3e100] [cursor=pointer]
                - generic [ref=f3e102]:
                  - generic [ref=f3e104]:
                    - generic [ref=f3e105]:
                      - generic [ref=f3e106]: Recherche
                      - textbox "Recherche" [ref=f3e107]:
                        - /placeholder: Un mot clé à rechercher ...
                    - img [aria-hidden] [ref=f3e109]: search
                  - generic [ref=f3e110]: Recherche dans les envies de la liste
                - generic [ref=f3e114]:
                  - generic [ref=f3e117] [cursor=pointer]:
                    - generic [ref=f3e118]: Trier
                    - combobox "Trier" [ref=f3e119]:
                      - generic [ref=f3e120]: date - plus récent
                  - generic [ref=f3e127]: Trier les envies par
              - navigation [ref=f3e131]:
                - generic [ref=f3e134]:
                  - link [ref=f3e135] [cursor=pointer]:
                    - /url: /liste_edition_mx8f2xzn9q3/toOffer
                    - generic [ref=f3e137]:
                      - img [aria-hidden] [ref=f3e138]: card_giftcard
                      - text: A offrir
                  - generic [ref=f3e141] [cursor=pointer]:
                    - img [aria-hidden] [ref=f3e142]: refresh
                    - text: Rafraichir
        - button [ref=f3e150] [cursor=pointer]:
          - img [aria-hidden] [ref=f3e151]: add
      - contentinfo [ref=f3e155]:
        - generic [ref=f3e156]:
          - link "liste d'envies" [ref=f3e157] [cursor=pointer]:
            - /url: https://liste-envies.desaintsteban.fr
          - link "github" [ref=f3e158] [cursor=pointer]:
            - /url: https://github.com/patou/liste-envies
        - generic [ref=f3e159]: made with love by Patrice et Emmanuel DE SAINT STEBAN
        - generic "1fff70bf03f90d7f0c9b18fe17396d7349a83a3c" [ref=f3e160]: test/e2e-playwright-spike @ 1fff70b
  - text: 
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import { ajouterEnvie, creerCompte, creerListe, partagerAvec, seConnecter, unique } from "./helpers";
  3  | 
  4  | // BUG CONNU (trouvé par ces tests, à confirmer côté application ou émulateur
  5  | // Datastore) : partager une liste qui contient déjà une envie (édition puis
  6  | // enregistrement) fait disparaître l'envie après rechargement.
  7  | // test.fail() garde la CI verte tant que le bug existe et la rend rouge dès qu'il
  8  | // est corrigé : il faudra alors retirer test.fail().
  9  | test("bug connu : une envie survit au partage fait après son ajout", async ({ page, request }) => {
  10 |   test.fail();
  11 |   const id = unique();
  12 |   const envie = `Diag ${id}`;
  13 |   const proche = await creerCompte(request, `Proche ${id}`);
  14 |   await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  15 |   const nom = await creerListe(page, `Liste edition ${id}`, "Ouvert / Connecté");
  16 |   await ajouterEnvie(page, envie, "12");
  17 |   await partagerAvec(page, nom, proche.email);
  18 |   await page.reload();
> 19 |   await expect(page.locator("app-wish-card")).toHaveCount(1);
     |                                               ^ Error: expect(locator).toHaveCount(expected) failed
  20 | });
  21 | 
```