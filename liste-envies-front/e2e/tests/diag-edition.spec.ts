import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, ouvrirEdition, seConnecter, unique } from "./helpers";

// DIAGNOSTIC temporaire : une envie survit-elle à l'enregistrement de la page d'édition ?
test("diag: envie après enregistrement de l'édition", async ({ page, request }) => {
  const id = unique();
  const envie = `Diag ${id}`;
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  const nom = await creerListe(page, `Liste diag ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(page, envie, "12");
  const trace: string[] = [];
  page.on("response", async r => {
    if (r.request().method() === "GET" && r.url().includes(`/api/wishes/${nom}`)) {
      trace.push(`GET ${r.url().split("/api")[1]} ${r.status()} ${(await r.text().catch(() => "?")).slice(0, 120)}`);
    }
    if (r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)) {
      trace.push(`POST list ${r.status()} ${(await r.text().catch(() => "?")).slice(0, 400)}`);
    }
  });
  await ouvrirEdition(page, nom);
  await page.getByRole("button", { name: "Suivant" }).click();
  const maj = page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`));
  await page.getByRole("button", { name: "Mettre à jour la liste" }).click();
  await maj;
  await page.waitForLoadState("networkidle");
  const avant = await page.getByText(envie).count();
  await page.reload();
  await page.waitForLoadState("networkidle");
  const apres = await page.getByText(envie).count();
  expect(`avant=${avant} apres=${apres} trace=${trace.join(" | ")}`).toContain("apres=1");
});
