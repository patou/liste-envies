import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, ouvrirEdition, seConnecter, unique } from "./helpers";

// BUG CONNU (trouvé par ces tests, à confirmer côté application ou émulateur
// Datastore) : enregistrer la page d'édition d'une liste qui contient déjà une
// envie la fait disparaître (GET /api/wishes/<liste> renvoie []).
// test.fail() garde la CI verte tant que le bug existe et la rend rouge dès qu'il
// est corrigé : il faudra alors retirer test.fail().
test("bug connu : une envie survit à l'enregistrement de l'édition", async ({ page, request }) => {
  test.fail();
  const id = unique();
  const envie = `Diag ${id}`;
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  const nom = await creerListe(page, `Liste edition ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, envie, "12");
  await ouvrirEdition(page, nom);
  await page.getByRole("button", { name: "Suivant" }).click();
  const maj = page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`));
  await page.getByRole("button", { name: "Mettre à jour la liste" }).click();
  await maj;
  await page.reload();
  await expect(page.locator("app-wish-card")).toHaveCount(1);
});
