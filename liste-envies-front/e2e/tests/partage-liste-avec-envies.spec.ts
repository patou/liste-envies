import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, partagerAvec, seConnecter, unique } from "./helpers";

// Régression : partager une liste qui contient déjà une envie ne doit pas la faire
// disparaître. (Ce test avait d'abord été noté comme bug connu : en réalité l'envie
// n'avait jamais été enregistrée, l'aide `ajouterEnvie` rendait la main avant la fin
// de l'enregistrement et la navigation vers l'édition annulait la requête.)
test("une envie ajoutée avant le partage reste dans la liste après le partage", async ({ page, request }) => {
  const id = unique();
  const envie = `Envie ${id}`;
  const proche = await creerCompte(request, `Proche ${id}`);
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  const nom = await creerListe(page, `Liste partagee ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, envie, "12");
  await partagerAvec(page, nom, proche.email);
  await page.reload();
  await expect(page.locator("app-wish-card")).toHaveCount(1);
  await expect(page.locator("app-wish-card").first()).toContainText(envie);
});
