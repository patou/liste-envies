import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

test("modifier puis supprimer une envie", async ({ page, request }) => {
  const id = unique();
  const compte = await creerCompte(request, "Proprietaire E2E");
  await seConnecter(page, compte);
  await creerListe(page, `Liste gestion ${id}`);
  const envie = `Lampe ${id}`;
  await ajouterEnvie(page, envie, "20");

  // Modification du titre
  const nouveau = `Lampe de bureau ${id}`;
  await page.getByRole("button", { name: "Modifier" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Titre").fill(nouveau);
  const maj = page.waitForResponse(r => r.request().method() !== "GET" && r.url().includes("/api/wishes/"));
  await dialog.getByRole("button", { name: "Modifier", exact: true }).click();
  const reponse = await maj;
  await expect(visible(page, nouveau)).toBeVisible();
  await page.reload();
  await expect(visible(page, nouveau)).toBeVisible();

  // Suppression via le menu de la carte
  await page.locator("app-wish-card button:has(mat-icon:text-is(\"more_vert\"))").first().click();
  await page.getByRole("menuitem", { name: /Supprimer/ }).click();
  const confirmer = page.getByRole("button", { name: /Supprimer|Confirmer|Oui/ });
  if (await confirmer.first().isVisible().catch(() => false)) await confirmer.first().click();
  await expect(page.getByText(nouveau)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(nouveau)).toHaveCount(0);
});

test("mobile : connexion et ajout d'une envie", async ({ browser, request }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR" });
  const page = await ctx.newPage();
  const compte = await creerCompte(request, "Mobile E2E");
  await seConnecter(page, compte);
  await creerListe(page, `Liste mobile ${unique()}`);
  const envie = `Sac ${unique()}`;
  await ajouterEnvie(page, envie, "30");
  await page.screenshot({ path: "e2e/.run/shots/mobile-envie.png" });
  await ctx.close();
});
