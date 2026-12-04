import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, partagerAvec, ouvrirEdition, ouvrirFiltres, unique, visible } from "./helpers";

// Parcours 16 du plan : l'action d'un proche (ici l'ajout d'une envie par le
// propriétaire) crée une notification visible chez le participant.
test("une envie ajoutée crée une notification chez le participant", async ({ browser, request }) => {
  const id = unique();
  const envie = `Plaid ${id}`;
  const titre = `Liste notifications ${id}`;
  const proprio = await creerCompte(request, `Proprietaire ${id}`);
  const proche = await creerCompte(request, `Proche ${id}`);

  // Le proche se connecte une première fois : son compte existe dans l'application
  // (les notifications antérieures à sa première connexion ne lui sont pas montrées).
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await seConnecter(pageProche, proche);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  await partagerAvec(pageProprio, nom, proche.email);
  await ajouterEnvie(pageProprio, envie, "35");

  // Le proche recharge (ses notifications sont chargées à la connexion) et ouvre le panneau.
  await pageProche.reload();
  const cloche = pageProche.locator('button:has(mat-icon:text-is("notifications_active"))').first();
  await expect(cloche).toBeVisible({ timeout: 15000 });
  await expect(cloche.locator("[aria-hidden]").last()).toHaveText(/[1-9]/);
  await cloche.click();
  await expect(pageProche.getByText(/vous a été partagée par/).first()).toBeVisible();
  await expect(pageProche.getByText(/a ajouté une nouvelle envie/).first()).toBeVisible();
  await expect(pageProche.getByText(proprio.name).first()).toBeVisible();
  await pageProche.screenshot({ path: "e2e/.run/shots/notification-ajout-envie.png" });

  await ctxProprio.close();
  await ctxProche.close();
});
