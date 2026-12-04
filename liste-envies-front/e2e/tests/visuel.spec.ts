import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter } from "./helpers";

// Étape 4 du plan : captures de référence. Horloge figée (page.clock), contenus variables masqués
// (dates relatives, avatars), tolérance maxDiffPixelRatio (playwright.config.ts).
// Les bases e2e/baselines/*-linux.png sont générées par la CI (artefact "visual-baselines"),
// jamais en local. Voir e2e/README.md.
const HORLOGE = new Date("2026-06-15T10:00:00Z");

async function stable(page: Page) {
  await page.clock.setFixedTime(HORLOGE);
}
const pret = (page: Page) => page.evaluate(() => document.fonts.ready.then(() => true));

test.describe("captures de référence", () => {
  test("accueil visiteur", async ({ page }) => {
    await stable(page);
    await page.goto("/");
    await expect(page.getByText("La liste de toutes vos envies de cadeaux")).toBeVisible();
    await pret(page);
    await expect(page).toHaveScreenshot("accueil-visiteur.png");
  });

  test("page à propos", async ({ page }) => {
    await stable(page);
    await page.goto("/about");
    await expect(page.getByText(/liste d'envie/).first()).toBeVisible();
    await pret(page);
    await expect(page).toHaveScreenshot("a-propos.png");
  });

  test("boîte de connexion", async ({ page }) => {
    await stable(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Connexion" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await pret(page);
    await expect(dialog).toHaveScreenshot("connexion.png");
  });

  test("accueil visiteur sur mobile", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR" });
    const page = await ctx.newPage();
    await stable(page);
    await page.goto("/");
    await expect(page.getByText("La liste de toutes vos envies de cadeaux")).toBeVisible();
    await pret(page);
    await expect(page).toHaveScreenshot("accueil-mobile.png");
    await ctx.close();
  });

  test("carte d'envie", async ({ page, request }) => {
    await stable(page);
    const compte = await creerCompte(request, "Visuel E2E");
    await seConnecter(page, compte);
    await creerListe(page, "Liste visuelle " + Date.now().toString(36));
    await ajouterEnvie(page, "Casque visuel", "49.99");
    const carte = page.locator("app-wish-card").filter({ hasText: "Casque visuel" }).first();
    await expect(carte).toBeVisible();
    await pret(page);
    const mat = carte.locator("mat-card").first();
    await expect(mat).toBeVisible();
    await page.waitForTimeout(800); // fin de l'animation d'apparition de la carte
    await expect(mat).toHaveScreenshot("carte-envie.png", {
      mask: [mat.locator(".wish-subtitle")]
    });
  });
});
