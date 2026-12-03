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

// Parcours 16 du plan : l'action d'un proche (ici l'ajout d'une envie par le
// propriétaire) crée une notification visible chez le participant.
test("une envie ajoutée crée une notification chez le participant", async ({ browser, request }) => {
  const id = unique();
  const envie = `Plaid ${id}`;
  const titre = `Liste notifications ${id}`;
  const proprio = await creerCompte(request, `Proprietaire ${id}`);
  const proche = await creerCompte(request, `Proche ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  await partagerAvec(pageProprio, nom, proche.email);
  await ajouterEnvie(pageProprio, envie, "35");

  // Le proche se connecte (ses notifications sont chargées à la connexion) et
  // ouvre le panneau des notifications.
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await seConnecter(pageProche, proche);
  await pageProche.locator('button[aria-label="Toggle sidenav"]').first().click();
  await expect(pageProche.getByText("Notifications").first()).toBeVisible();
  await expect(
    pageProche.getByText(/a ajouté une nouvelle envie/).first()
  ).toBeVisible();
  await expect(pageProche.getByText(proprio.name).first()).toBeVisible();
  await pageProche.screenshot({ path: "e2e/.run/shots/notification-ajout-envie.png" });

  await ctxProprio.close();
  await ctxProche.close();
});
