import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

// Règle centrale de l'application : un visiteur indique qu'il offre une envie,
// et le propriétaire de la liste ne le voit pas.
test("un visiteur offre une envie, le propriétaire ne voit pas qui", async ({ browser, request }) => {
  const id = unique();
  const titre = `Liste secrete ${id}`;
  const envie = `Livre ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const visiteur = await creerCompte(request, "Visiteur E2E");

  // Propriétaire : liste ouverte aux utilisateurs connectés, avec une envie.
  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Ouvert / Connecté");
  await ajouterEnvie(pageProprio, envie, "12");

  // Visiteur connecté (autre session) : voit l'envie et indique qu'il l'offre.
  const ctxVisiteur = await browser.newContext({ locale: "fr-FR" });
  const pageVisiteur = await ctxVisiteur.newPage();
  await seConnecter(pageVisiteur, visiteur);
  await pageVisiteur.goto(`/${nom}/toOffer`);
  await expect(visible(pageVisiteur, envie)).toBeVisible();
  const offrir = pageVisiteur.getByRole("button", { name: "je souhaite l'offrir" });
  const donner = pageVisiteur.waitForResponse(r => r.request().method() !== "GET" && r.url().includes("/api/wishes/"));
  await offrir.click();
  expect((await donner).ok()).toBeTruthy();
  await expect(pageVisiteur.getByRole("button", { name: "Annuler ma participation" })).toBeVisible();
  await pageVisiteur.reload();
  await expect(pageVisiteur.getByRole("button", { name: "Annuler ma participation" })).toBeVisible();
  await pageVisiteur.screenshot({ path: "e2e/.run/shots/visiteur-offre.png" });

  // Propriétaire : l'envie est toujours "à offrir", rien ne révèle le donateur.
  await pageProprio.reload();
  await expect(visible(pageProprio, envie)).toBeVisible();
  // L'application affiche le don mais masque l'identité : "Sera offert par anonyme".
  await expect(pageProprio.getByText("Sera offert par")).toBeVisible();
  await expect(pageProprio.getByText("anonyme").first()).toBeVisible();
  await expect(pageProprio.getByText(visiteur.name)).toHaveCount(0);
  await expect(pageProprio.getByText(visiteur.email)).toHaveCount(0);
  await pageProprio.screenshot({ path: "e2e/.run/shots/proprietaire-ne-voit-pas.png" });

  await ctxProprio.close();
  await ctxVisiteur.close();
});
