import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

// Parcours 21 du plan (partie clavier) : l'ouverture de la connexion et sa
// fermeture sont possibles au clavier seul.
test("clavier : atteindre la connexion avec Tab, l'ouvrir avec Entrée, la fermer avec Échap", async ({ page }) => {
  await page.goto("/");

  // Tab jusqu'au bouton Connexion (navigation clavier réelle).
  let atteint = false;
  for (let i = 0; i < 20 && !atteint; i++) {
    await page.keyboard.press("Tab");
    atteint = await page.evaluate(() => {
      const el = document.activeElement;
      return !!el && el.tagName === "BUTTON" && (el.textContent || "").includes("Connexion");
    });
  }
  expect(atteint).toBeTruthy();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.screenshot({ path: "e2e/.run/shots/clavier-connexion.png" });
});

// Parcours 19 du plan : le parcours de réservation secrète rejoué au format
// téléphone (390 px), navigation incluse.
test("mobile : offrir une envie en secret au format téléphone", async ({ browser, request }) => {
  const id = unique();
  const envie = `Montre mobile ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const visiteur = await creerCompte(request, "Visiteur E2E");

  const mobile = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR" } as const;

  const ctxProprio = await browser.newContext(mobile);
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste mobile don ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(pageProprio, envie, "49");

  const ctxVisiteur = await browser.newContext(mobile);
  const pageVisiteur = await ctxVisiteur.newPage();
  await seConnecter(pageVisiteur, visiteur);
  await pageVisiteur.goto(`/${nom}/toOffer`);
  await expect(visible(pageVisiteur, envie)).toBeVisible();
  const don = pageVisiteur.waitForResponse(
    r => r.request().method() !== "GET" && r.url().includes("/give/")
  );
  await pageVisiteur.getByRole("button", { name: "je souhaite l'offrir" }).click();
  expect((await don).ok()).toBeTruthy();
  await expect(pageVisiteur.getByRole("button", { name: "Annuler ma participation" })).toBeVisible();
  await pageVisiteur.screenshot({ path: "e2e/.run/shots/mobile-offre.png" });

  // Le propriétaire, sur mobile lui aussi, ne voit pas qui offre.
  await pageProprio.reload();
  await expect(pageProprio.getByText("anonyme").first()).toBeVisible();
  await expect(pageProprio.getByText(visiteur.name)).toHaveCount(0);

  await ctxProprio.close();
  await ctxVisiteur.close();
});
