import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

/** Partage la liste à un email depuis la page d'édition. */
async function partagerAvec(page: Page, nom: string, email: string) {
  await page.goto(`/${nom}/edit`);
  await expect(page.getByRole("heading", { name: /Editer/ })).toBeVisible();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByLabel("Emails").fill(email);
  await page
    .locator('app-user-share button:has(mat-icon:text-is("person_add"))')
    .click();
  await expect(page.getByText(email).first()).toBeVisible();
  const maj = page.waitForResponse(
    r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)
  );
  await page.getByRole("button", { name: "Mettre à jour la liste" }).click();
  expect((await maj).ok()).toBeTruthy();
  await expect(page).toHaveURL(new RegExp(`/${nom}/toOffer$`));
}

// Parcours 13 du plan : archiver une liste la retire de l'accueil du
// propriétaire et de celui des invités.
test("archiver une liste : elle disparaît de l'accueil de tous", async ({ browser, request }) => {
  const id = unique();
  const titre = `Liste a archiver ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const proche = await creerCompte(request, `Proche ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  await ajouterEnvie(pageProprio, `Montre ${id}`, "99");
  await partagerAvec(pageProprio, nom, proche.email);

  // Le proche voit la liste sur son accueil.
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await seConnecter(pageProche, proche);
  await expect(visible(pageProche, titre)).toBeVisible();

  // Le propriétaire archive la liste depuis le menu d'administration.
  await pageProprio.goto(`/${nom}/toOffer`);
  await pageProprio.locator("button.menu-admin-list-button").click();
  const archivage = pageProprio.waitForResponse(
    r => r.request().method() === "PUT" && r.url().includes(`/api/list/${nom}/archive`)
  );
  await pageProprio.getByRole("menuitem", { name: /Archiver la liste/ }).click();
  expect((await archivage).ok()).toBeTruthy();
  await expect(pageProprio).toHaveURL(/\/$/);

  // La liste n'apparaît plus sur l'accueil, ni pour le propriétaire ni pour l'invité.
  await expect(pageProprio.getByText(titre)).toHaveCount(0);
  await pageProche.reload();
  await expect(pageProche.getByText(titre)).toHaveCount(0);
  await pageProprio.screenshot({ path: "e2e/.run/shots/liste-archivee-accueil.png" });

  await ctxProprio.close();
  await ctxProche.close();
});

// Parcours 14 du plan : la page Reçus montre les cadeaux reçus (envies
// archivées de mes listes), le panier montre ce que j'ai réservé chez les
// autres.
test("page Reçus et panier des cadeaux offerts", async ({ browser, request }) => {
  const id = unique();
  const envie = `Velo pliant ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const visiteur = await creerCompte(request, `Visiteur ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste recus ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(pageProprio, envie, "150");

  // Le visiteur réserve l'envie.
  const ctxVisiteur = await browser.newContext({ locale: "fr-FR" });
  const pageVisiteur = await ctxVisiteur.newPage();
  await seConnecter(pageVisiteur, visiteur);
  await pageVisiteur.goto(`/${nom}/toOffer`);
  const don = pageVisiteur.waitForResponse(
    r => r.request().method() !== "GET" && r.url().includes("/give/")
  );
  await pageVisiteur.getByRole("button", { name: "je souhaite l'offrir" }).click();
  expect((await don).ok()).toBeTruthy();
  await expect(pageVisiteur.getByRole("button", { name: "Annuler ma participation" })).toBeVisible();

  // Le propriétaire archive l'envie : cadeau reçu.
  await pageProprio.goto(`/${nom}/toOffer`);
  await pageProprio.locator('app-wish-card button:has(mat-icon:text-is("more_vert"))').first().click();
  const archivage = pageProprio.waitForResponse(
    r => r.request().method() === "PUT" && r.url().includes("/archive/")
  );
  await pageProprio.getByRole("menuitem", { name: "Archiver" }).click();
  expect((await archivage).ok()).toBeTruthy();

  // La page Reçus du propriétaire montre l'envie.
  await pageProprio.goto("/received");
  await expect(pageProprio.getByRole("heading", { name: /Mes cadeaux reçus/ })).toBeVisible();
  await expect(visible(pageProprio, envie)).toBeVisible();
  await pageProprio.screenshot({ path: "e2e/.run/shots/cadeaux-recus.png" });

  // Le panier du visiteur montre ce qu'il a réservé (chargé à la connexion).
  await pageVisiteur.goto("/");
  await pageVisiteur.reload();
  await pageVisiteur.waitForTimeout(2500); // chargement différé du panier après connexion
  await pageVisiteur.locator('button:has(mat-icon:text-is("shopping_cart"))').first().click();
  await expect(visible(pageVisiteur, envie)).toBeVisible();
  await pageVisiteur.screenshot({ path: "e2e/.run/shots/panier-cadeaux-offerts.png" });

  await ctxProprio.close();
  await ctxVisiteur.close();
});
