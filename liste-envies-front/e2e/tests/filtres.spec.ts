import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

test("la recherche filtre les envies de la liste", async ({ page, request }) => {
  const id = unique();
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await creerListe(page, `Liste filtres ${id}`);
  await ajouterEnvie(page, `Velo ${id}`, "300");
  await ajouterEnvie(page, `Roman ${id}`, "15");

  const recherche = page.getByPlaceholder("Un mot clé à rechercher ...");
  if (!(await recherche.isVisible())) {
    await page.locator('[mattooltip="Afficher / cacher les détails de la liste et les filtres"], button:has(mat-icon:text-is("tune"))').first().click().catch(() => {});
  }
  await recherche.fill("Velo");
  await recherche.blur();
  await expect(visible(page, `Velo ${id}`)).toBeVisible();
  await expect(page.getByText(`Roman ${id}`)).toHaveCount(0);
  await page.screenshot({ path: "e2e/.run/shots/filtre-recherche.png" });
});
