import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique } from "./helpers";

// Parcours 21 du plan (partie accessibilité) : contrôle automatique axe sur les
// écrans principaux. Seules les violations « critical » font échouer le test ;
// les autres (serious, moderate, minor) sont jointes au rapport pour suivi.
// `connues` : violations critiques déjà constatées, à corriger côté application
// (retirer l'id de la liste une fois corrigé).
async function scanner(page: Page, nom: string, testInfo: import("@playwright/test").TestInfo, connues: string[] = []) {
  const resultat = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  await testInfo.attach(`axe-${nom}.json`, {
    body: JSON.stringify(
      resultat.violations.map(v => ({ id: v.id, impact: v.impact, noeuds: v.nodes.length, aide: v.help })),
      null,
      2
    ),
    contentType: "application/json"
  });
  const critiques = resultat.violations.filter(v => v.impact === "critical" && !connues.includes(v.id)).map(v => `${v.id} (${v.nodes.length})`);
  expect(critiques, `violations critiques sur ${nom}`).toEqual([]);
}

// Constats critiques restants : ils viennent du composant mat-chip-listbox
// d'Angular Material (panneau des filtres), pas des gabarits du projet. Le détail
// est dans les pièces jointes axe-*.json du rapport ; retirer un id une fois corrigé.
const CONNUES = ["aria-allowed-attr", "aria-required-children"];

test("accessibilité : accueil visiteur et page d'une liste", async ({ page, request }, testInfo) => {
  const id = unique();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Connexion" })).toBeVisible();
  // Constat : image-alt (une image sans texte alternatif sur l'accueil visiteur).
  await scanner(page, "accueil-visiteur", testInfo, []);

  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await scanner(page, "accueil-connecte", testInfo, CONNUES);
  await page.locator('button:has(mat-icon:text-is("notifications_active"))').first().click();
  await expect(page.locator("app-notifications")).toBeVisible();
  await scanner(page, "panneau-notifications", testInfo, CONNUES);

  await creerListe(page, `Liste accessible ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, `Livre ${id}`, "15");
  await scanner(page, "liste-avec-envie", testInfo, CONNUES);
});

test("accessibilité : carte de démo et sélecteur de profil de l'aperçu", async ({ page, request }, testInfo) => {
  await page.goto("/demo-noel/toOffer");
  await expect(page.getByText("Plaid en laine")).toBeVisible();
  await scanner(page, "demo-noel", testInfo, CONNUES);
  await page.goto("/demo-voyage/toOffer");
  await expect(page.getByRole("heading", { name: /Un week-end sur la côte/ })).toBeVisible();
  await scanner(page, "demo-voyage", testInfo, CONNUES);
  await seConnecter(page, await creerCompte(request, "Lou Trec"));
  await page.goto("/addList");
  await expect(page.getByLabel("Voir comme")).toBeVisible();
  await scanner(page, "profil-apercu", testInfo, CONNUES);
});
