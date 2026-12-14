import { expect, test } from "@playwright/test";
import { creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

// Parcours 4 (détail) : titre, prix, lien, description riche. Parcours 5 : modifier titre et prix.
test("ajouter une envie avec prix, lien et description riche, puis la modifier", async ({ page, request }) => {
  const id = unique();
  const compte = await creerCompte(request, "Proprietaire E2E");
  await seConnecter(page, compte);
  await creerListe(page, `Liste detail ${id}`);

  const titre = `Casque ${id}`;
  await page.locator("button[mat-fab]").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Titre").fill(titre);
  await expect(dialog.getByLabel("Titre")).toHaveValue(titre);
  await dialog.getByLabel("Prix").fill("49.99");
  await expect(dialog.getByLabel("Prix")).toHaveValue("49.99");

  // Description riche : du texte puis une partie en gras (Ctrl+B)
  const editeur = dialog.locator(".ql-editor").first();
  await editeur.click();
  await page.keyboard.type("Modele ferme ");
  await page.keyboard.press("Control+b");
  await page.keyboard.type("noir mat");
  await page.keyboard.press("Control+b");

  // Lien : url + nom, validés par le bouton +
  await dialog.getByPlaceholder("Url du lien").fill("https://example.com/casque");
  await dialog.getByPlaceholder("Nom du lien").fill("Boutique E2E");
  await dialog.getByRole("button", { name: "Ajouter le lien" }).click();
  await expect(dialog.getByRole("link", { name: "Boutique E2E" })).toBeVisible();

  const creation = page.waitForResponse(r => r.request().method() !== "GET" && r.url().includes("/api/wishes/"));
  await dialog.getByRole("button", { name: "Ajouter", exact: true }).click();
  expect((await creation).ok()).toBeTruthy();

  const verifierCarte = async (titreAttendu: string, prix: string) => {
    const carte = page.locator("app-wish-card").filter({ hasText: titreAttendu }).first();
    await expect(carte).toBeVisible();
    await expect(carte.locator(".wish-price")).toContainText(prix);
    await expect(carte.getByText("Modele ferme")).toBeVisible();
    await expect(carte.locator("strong", { hasText: "noir mat" })).toBeVisible();
    const lien = carte.getByRole("link", { name: /Boutique E2E/ });
    await expect(lien).toHaveAttribute("href", "https://example.com/casque");
    await expect(lien).toHaveAttribute("target", "_blank");
  };
  await verifierCarte(titre, "49.99");
  await page.reload();
  await verifierCarte(titre, "49.99");

  // Modification du titre et du prix
  const nouveau = `Casque audio ${id}`;
  await page.getByRole("button", { name: "Modifier" }).first().click();
  const edition = page.getByRole("dialog");
  await expect(edition.getByLabel("Titre")).toHaveValue(titre);
  await edition.getByLabel("Titre").fill(nouveau);
  await expect(edition.getByLabel("Titre")).toHaveValue(nouveau);
  await edition.getByLabel("Prix").fill("59");
  await expect(edition.getByLabel("Prix")).toHaveValue("59");
  const maj = page.waitForResponse(r => r.request().method() !== "GET" && r.url().includes("/api/wishes/"));
  await edition.getByRole("button", { name: "Modifier", exact: true }).click();
  expect((await maj).ok()).toBeTruthy();
  await expect(visible(page, nouveau)).toBeVisible();
  await page.reload();
  await verifierCarte(nouveau, "59");
  await expect(page.getByText("49.99")).toHaveCount(0);
});
