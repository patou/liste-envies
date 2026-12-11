import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, ouvrirEdition, seConnecter, unique } from "./helpers";

test("le visiteur peut consulter les démos sans modifier leurs envies", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('a.wish-list-item[href^="/demo-"]').first()).toBeVisible();
  await expect(page.locator('a.wish-list-item[href^="/demo-"]')).toHaveCount(10);
  await page.getByRole("link", { name: /Noël au coin du feu/ }).click();
  await expect(page.getByRole("heading", { name: /Noël au coin du feu/ })).toBeVisible();
  await expect(page.getByText("Plaid en laine")).toBeVisible();
  await expect(page.getByTestId("wish-grid").locator("app-wish-card")).toHaveCount(8);
  const photo = page.getByRole("img", { name: "Plaid en laine", exact: true }).first();
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("Déjà offert", { exact: true }).first()).toBeVisible();
  await page.getByTestId("wish-grid").getByRole("button", { name: "Commentaires" }).click();
  await expect(page.getByText("Je peux prendre le plaid en vert forêt ?", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter une nouvelle envie" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Répondre" })).toHaveCount(0);
});

test("les démos disparaissent après création et l'aperçu n'affiche jamais les envies réelles", async ({ page, request }) => {
  await seConnecter(page, await creerCompte(request, "Alain Terrieur"));
  await expect(page.getByRole("link", { name: /Noël au coin du feu/ })).toBeVisible();
  const titre = `Liste du test ${unique()}`;
  const nom = await creerListe(page, titre);
  const envie = `Envie réelle ${unique()}`;
  await ajouterEnvie(page, envie, "20");
  await page.goto("/");
  await expect(page.getByRole("link", { name: new RegExp(titre) })).toBeVisible();
  await expect(page.locator('a.wish-list-item[href^="/demo-"]')).toHaveCount(0);
  await ouvrirEdition(page, nom);
  const apercu = page.locator(".browser-container");
  await expect(apercu.getByRole("heading", { name: titre })).toBeVisible();
  await expect(apercu.getByText("Trousse de crayons")).toBeVisible();
  await expect(apercu.getByText(envie)).toHaveCount(0);
  await page.getByLabel("Voir comme").selectOption("PUBLIC");
  await expect(apercu.getByText("Les envies ne sont pas visibles pour ce profil.")).toBeVisible();
  await expect(apercu.locator("app-wish-card")).toHaveCount(0);
  await page.getByLabel("Voir comme").selectOption("REGISTRER");
  await expect(apercu.getByText("Suggestion d’un proche")).toBeVisible();
  const illustration = apercu.getByRole("img", { name: "Trousse de crayons", exact: true }).first();
  await illustration.scrollIntoViewIfNeeded();
  await expect.poll(() => illustration.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(apercu.getByRole("heading", { name: titre })).toBeVisible();
});
