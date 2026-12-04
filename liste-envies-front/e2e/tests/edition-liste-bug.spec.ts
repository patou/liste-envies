import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, partagerAvec, seConnecter, unique } from "./helpers";

// BUG CONNU (trouvé par ces tests, à confirmer côté application ou émulateur
// Datastore) : partager une liste qui contient déjà une envie (édition puis
// enregistrement) fait disparaître l'envie après rechargement.
// test.fail() garde la CI verte tant que le bug existe et la rend rouge dès qu'il
// est corrigé : il faudra alors retirer test.fail().
test("bug connu : une envie survit au partage fait après son ajout", async ({ page, request }) => {
  test.fail();
  const id = unique();
  const envie = `Diag ${id}`;
  page.on("request", r => {
    if (r.method() !== "GET" || r.url().includes("/api/wishes")) console.log(`DIAGBUG req ${r.method()} ${r.url()} ${(r.postData() ?? "").slice(0, 400)}`);
  });
  page.on("requestfailed", r => console.log(`DIAGBUG failed ${r.method()} ${r.url()} ${r.failure()?.errorText}`));
  page.on("response", r => {
    if (r.url().includes("/api/wishes")) console.log(`DIAGBUG res ${r.request().method()} ${r.url()} ${r.status()}`);
  });
  const proche = await creerCompte(request, `Proche ${id}`);
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  const nom = await creerListe(page, `Liste edition ${id}`, "Ouvert / Connecté");
  console.log(`DIAGBUG avant ajouterEnvie url=${page.url()}`);
  await ajouterEnvie(page, envie, "12");
  console.log(`DIAGBUG apres ajouterEnvie url=${page.url()} cartes=${await page.locator("app-wish-card").count()}`);
  await partagerAvec(page, nom, proche.email);
  await page.reload();
  await expect(page.locator("app-wish-card")).toHaveCount(1);
});
