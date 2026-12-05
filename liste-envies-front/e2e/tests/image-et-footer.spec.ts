import { expect, test } from "@playwright/test";
import { creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

// Parcours 17 du plan : ajouter une image à une envie (par URL) et la
// retrouver sur la carte, même après rechargement.
test("une envie avec une image affiche l'image sur sa carte", async ({ page, request }) => {
  const id = unique();
  const envie = `Cadre photo ${id}`;
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await creerListe(page, `Liste images ${id}`);

  await page.locator("button[mat-fab]").click();
  const edition = page.getByRole("dialog");
  await edition.getByLabel("Titre").fill(envie);
  await edition.getByLabel("Prix").fill("15");
  await edition.getByLabel("Ajouter une image par Url").fill("/assets/images/undraw_gift_card_6ekc.png");
  await edition.getByRole("button", { name: "Ajouter l'image" }).click();
  const ajout = page.waitForResponse(
    r => r.request().method() === "POST" && r.url().includes("/api/wishes/")
  );
  await edition.getByRole("button", { name: "Ajouter", exact: true }).click();
  expect((await ajout).ok()).toBeTruthy();

  // L'image est sur la carte, et toujours après rechargement.
  const image = page.locator('app-wish-card img[src*="/assets/images/undraw_gift_card_6ekc.png"]');
  await expect(image.first()).toBeVisible();
  await page.reload();
  await expect(image.first()).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/envie-avec-image.png" });
});

// Parcours 22 du plan : en test, le pied de page affiche « branche @ commit »,
// ce qui prouve que le build testé est bien celui de la PR.
test("le pied de page affiche la branche et le commit testés", async ({ page }) => {
  const sha = process.env.GITHUB_SHA;
  const branche = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME;
  test.skip(!sha || !branche, "variables de CI absentes (hors GitHub Actions)");

  await page.goto("/");
  const info = page.locator("footer .build-info");
  await expect(info).toContainText(branche || "");
  await expect(info).toHaveAttribute("title", sha || "");
  await page.screenshot({ path: "e2e/.run/shots/pied-de-page.png" });
});
