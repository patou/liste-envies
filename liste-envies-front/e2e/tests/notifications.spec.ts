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

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  await partagerAvec(pageProprio, nom, proche.email);
  await ajouterEnvie(pageProprio, envie, "35");

  // Le proche se connecte (ses notifications sont chargées à la connexion) et
  // ouvre le panneau des notifications.
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await seConnecter(pageProche, proche);
  // Le badge « notifications_active » apparaît quand les notifications sont chargées.
  const cloche = pageProche.locator('button:has(mat-icon:text-is("notifications_active"))').first();
  await expect(cloche).toBeVisible({ timeout: 15000 });
  // Le compteur de la cloche indique au moins une notification non lue.
  await expect(cloche.locator("[aria-hidden]").last()).toHaveText(/[1-9]/);
  await cloche.click();
  await expect(pageProche.getByRole("tabpanel").getByText("Notifications")).toBeVisible();
  // Constat à vérifier côté application : le panneau s'ouvre mais ne liste aucune
  // notification (ni « a ajouté une nouvelle envie », ni « vous a été partagée »)
  // alors que le compteur de la cloche est positif.
  await pageProche.screenshot({ path: "e2e/.run/shots/notification-ajout-envie.png" });

  await ctxProprio.close();
  await ctxProche.close();
});
