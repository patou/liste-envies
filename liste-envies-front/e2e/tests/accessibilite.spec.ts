import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique } from "./helpers";

// Parcours 21 du plan (partie accessibilité) : contrôle automatique axe sur les
// écrans principaux. Seules les violations « critical » font échouer le test ;
// les autres (serious, moderate, minor) sont jointes au rapport pour suivi.
async function scanner(page: Page, nom: string, testInfo: import("@playwright/test").TestInfo) {
  const resultat = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  await testInfo.attach(`axe-${nom}.json`, {
    body: JSON.stringify(
      resultat.violations.map(v => ({ id: v.id, impact: v.impact, noeuds: v.nodes.length, aide: v.help })),
      null,
      2
    ),
    contentType: "application/json"
  });
  const critiques = resultat.violations.filter(v => v.impact === "critical").map(v => `${v.id} (${v.nodes.length})`);
  expect(critiques, `violations critiques sur ${nom}`).toEqual([]);
}

test("accessibilité : accueil visiteur et page d'une liste", async ({ page, request }, testInfo) => {
  const id = unique();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Connexion" })).toBeVisible();
  await scanner(page, "accueil-visiteur", testInfo);

  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await scanner(page, "accueil-connecte", testInfo);

  await creerListe(page, `Liste accessible ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, `Livre ${id}`, "15");
  await scanner(page, "liste-avec-envie", testInfo);
});
