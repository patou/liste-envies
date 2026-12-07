import { expect, test } from "@playwright/test";
import { creerCompte, creerListe, seConnecter, unique } from "./helpers";

test("coller un lien remplit le formulaire, image et lien compris, sans doublon à l'ajout", async ({ page, request }) => {
  const id = unique();
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await creerListe(page, `Liste lien ${id}`);

  // Réponse d'aperçu simulée : le test ne dépend pas d'un site externe
  await page.route("**/api/url-preview", route =>
    route.fulfill({
      json: {
        url: `https://boutique.example.test/produit-${id}`,
        title: `Set de couverts ${id}`,
        description: "Set en bambou",
        price: "9.88",
        currency: "EUR",
        image: "/assets/images/undraw_gift_card_6ekc.png",
        siteName: "Boutique"
      }
    })
  );

  await page.locator("button[mat-fab]").click();
  const edition = page.getByRole("dialog");
  await edition.getByLabel("Lien du produit").fill(`https://boutique.example.test/produit-${id}`);
  await edition.getByRole("button", { name: "Remplir la fiche" }).click();

  // Avant validation : image et lien visibles dans leurs sections
  await expect(edition.getByLabel("Titre")).toHaveValue(`Set de couverts ${id}`);
  await expect(edition.locator('app-img-form img[src*="undraw_gift_card_6ekc"]')).toHaveCount(1);
  await expect(edition.locator("app-links-form").getByText("Boutique")).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/apercu-url-formulaire.png" });

  const enregistre = page.waitForResponse(r => r.request().method() === "POST" && /\/api\/wishes\//.test(r.url()));
  await edition.getByRole("button", { name: "Ajouter", exact: true }).click();
  const envie = (await enregistre).request().postDataJSON();
  expect(envie.pictures).toHaveLength(1);
  expect(envie.urls).toHaveLength(1);
});
