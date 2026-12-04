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
  page.on("response", async r => {
    const u = r.url();
    if (u.includes("/api/list") || u.includes("/api/wishes")) {
      console.log(`DIAGBUG ${r.request().method()} ${u} ${r.status()} req=${(r.request().postData() ?? "").slice(0, 500)} res=${(await r.text().catch(() => "")).slice(0, 300)}`);
    }
  });
  const proche = await creerCompte(request, `Proche ${id}`);
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  const nom = await creerListe(page, `Liste edition ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, envie, "12");
  await partagerAvec(page, nom, proche.email);
  await page.reload();
  await expect(page.locator("app-wish-card")).toHaveCount(1);
});
