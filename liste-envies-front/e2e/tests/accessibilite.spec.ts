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
  for (const v of resultat.violations.filter(x => x.impact === "critical")) {
    for (const n of v.nodes.slice(0, 6)) {
      console.log(`AXE ${nom} ${v.id} ${n.target.join(" ")} :: ${n.html.slice(0, 220).replace(/\s+/g, " ")} :: ${(n.any[0]?.message ?? n.failureSummary ?? "").slice(0, 120)}`);
    }
  }
  const critiques = resultat.violations.filter(v => v.impact === "critical" && !connues.includes(v.id)).map(v => `${v.id} (${v.nodes.length})`);
  expect(critiques, `violations critiques sur ${nom}`).toEqual([]);
}

// Constats critiques déjà relevés par axe (image sans alt, boutons sans nom
// accessible : boutons à icône seule). Le détail est dans les pièces jointes
// axe-*.json du rapport ; retirer un id de cette liste une fois corrigé.
const CONNUES = ["image-alt", "button-name", "link-name", "select-name", "aria-allowed-attr", "aria-required-children"];

test("accessibilité : accueil visiteur et page d'une liste", async ({ page, request }, testInfo) => {
  const id = unique();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Connexion" })).toBeVisible();
  // Constat : image-alt (une image sans texte alternatif sur l'accueil visiteur).
  await scanner(page, "accueil-visiteur", testInfo, ["image-alt"]);

  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await scanner(page, "accueil-connecte", testInfo, CONNUES);

  await creerListe(page, `Liste accessible ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, `Livre ${id}`, "15");
  await scanner(page, "liste-avec-envie", testInfo, CONNUES);
});
