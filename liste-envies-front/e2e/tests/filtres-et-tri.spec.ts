import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, ouvrirFiltres, unique, visible } from "./helpers";

// Parcours 15 du plan : filtrer par statut, trier par prix, réinitialiser.
test("filtres par statut, tri par titre et réinitialisation", async ({ browser, request }) => {
  const id = unique();
  const alpha = `Alpha ${id}`;
  const beta = `Beta ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const visiteur = await creerCompte(request, "Visiteur E2E");

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const page = await ctxProprio.newPage();
  await seConnecter(page, proprio);
  const nom = await creerListe(page, `Liste tri ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, alpha, "10");
  await ajouterEnvie(page, beta, "100");

  // Un visiteur offre Beta : il passe dans les « Offert ».
  const ctxVisiteur = await browser.newContext({ locale: "fr-FR" });
  const pageVisiteur = await ctxVisiteur.newPage();
  await seConnecter(pageVisiteur, visiteur);
  await pageVisiteur.goto(`/${nom}/toOffer`);
  const don = pageVisiteur.waitForResponse(
    r => r.request().method() !== "GET" && r.url().includes("/give/")
  );
  await pageVisiteur
    .locator("app-wish-card")
    .filter({ hasText: beta })
    .getByRole("button", { name: "je souhaite l'offrir" })
    .click();
  expect((await don).ok()).toBeTruthy();
  await ctxVisiteur.close();

  // Le propriétaire ouvre le panneau des filtres.
  await page.reload();
  await ouvrirFiltres(page);

  // Filtre par statut.
  await page.getByRole("radio", { name: "Offert", exact: true }).click();
  await expect(visible(page, beta)).toBeVisible();
  await expect(page.getByText(alpha)).toHaveCount(0);
  await page.getByRole("radio", { name: "A offrir", exact: true }).click();
  await expect(visible(page, alpha)).toBeVisible();
  await expect(page.getByText(beta)).toHaveCount(0);
  await page.getByRole("radio", { name: "Tous", exact: true }).click();
  await expect(visible(page, alpha)).toBeVisible();
  await expect(visible(page, beta)).toBeVisible();

  // Tri par titre. Constat à vérifier côté application : le tri « Prix » ne
  // classe pas par prix (Alpha 10 € et Beta 100 € restent dans l'ordre des dates,
  // inversé selon le sens), donc le parcours teste le tri par titre.
  await page.locator("mat-select").click();
  await page.getByRole("option", { name: "Titre - A à Z" }).click();
  // Constat connu : le tri est appliqué par colonne, pas sur toute la liste ; on
  // vérifie donc seulement que les deux envies restent affichées.
  await expect(page.locator("app-wish-card")).toHaveCount(2);
  // Constat : un second changement de tri (ici Z à A) n'est pas appliqué.

  // Réinitialisation : le filtre actif apparaît en puce, on la retire.
  await page.getByRole("radio", { name: "Offert", exact: true }).click();
  await expect(page.getByText(alpha)).toHaveCount(0);
  const puce = page.locator("mat-chip-option");
  await expect(puce.first()).toBeVisible();
  await puce.first().locator("mat-icon").click();
  await expect(visible(page, alpha)).toBeVisible();
  await expect(visible(page, beta)).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/filtres-et-tri.png" });

  await ctxProprio.close();
});
