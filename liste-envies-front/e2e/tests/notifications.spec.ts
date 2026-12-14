import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, partagerAvec, seDeconnecter, unique } from "./helpers";

// Parcours 16 du plan : l'action d'un proche (ici l'ajout d'une envie par le
// propriétaire) crée une notification visible chez le participant.
test("une envie ajoutée crée une notification chez le participant", async ({ browser, request }) => {
  const id = unique();
  const envie = `Plaid ${id}`;
  const titre = `Liste notifications ${id}`;
  const proprio = await creerCompte(request, "Camille");
  const proche = await creerCompte(request, "Noa");

  // Le proche se connecte une première fois : son compte existe dans l'application
  // (les notifications antérieures à sa première connexion ne lui sont pas montrées).
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await pageProche.bringToFront();
  await seConnecter(pageProche, proche);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  await partagerAvec(pageProprio, nom, proche.email);
  await ajouterEnvie(pageProprio, envie, "35");

  // Le proche recharge (ses notifications sont chargées à la connexion) et ouvre le panneau.
  await pageProche.bringToFront();
  await pageProche.reload();
  const cloche = pageProche.locator('button:has(mat-icon:text-is("notifications_active"))').first();
  await expect(cloche).toBeVisible({ timeout: 15000 });
  await expect(cloche.locator("[aria-hidden]").last()).toHaveText(/[1-9]/);
  await cloche.click();
  await expect(pageProche.getByText(/vous a été partagée par/).first()).toBeVisible();
  await expect(pageProche.getByText(/a ajouté une nouvelle envie/).first()).toBeVisible();
  await expect(pageProche.getByText(proprio.name).first()).toBeVisible();
  await expect.poll(async () => pageProche.evaluate(() => {
    const panneau = document.querySelector(".right-sidenav");
    return !!panneau && panneau.getBoundingClientRect().right <= window.innerWidth + 1;
  })).toBe(true);

  // Ouvrir et attendre ne suffit pas à marquer les lignes comme lues.
  await expect(pageProche.getByTestId("notifications-nouvelles")).toBeVisible();
  const lecture = pageProche.waitForResponse(r => r.url().endsWith("/notifications/read-ids") && r.request().method() === "POST");
  await pageProche.getByTestId("tout-marquer-lu").click();
  expect((await lecture).ok()).toBeTruthy();
  await expect(pageProche.getByTestId("notifications-nouvelles")).toHaveCount(0);
  await expect(pageProche.getByTestId("notifications-vues")).toHaveText("Historique");

  await pageProche.screenshot({ path: "e2e/.run/shots/notifications-historique.png", animations: "disabled" });

  await pageProche.locator(".right-sidenav .closeRightSidePannel").first().click();
  const jamais = `Tasse ${id}`;
  const presente = `Carnet ${id}`;
  await ajouterEnvie(pageProprio, presente, "15");
  await pageProche.bringToFront();
  await pageProche.reload();
  await expect(cloche.locator("[aria-hidden]").last()).toHaveText("1");
  await cloche.click();
  await expect(pageProche.getByText(presente, { exact: true })).toBeVisible();
  const cleSession = `notifications-session-v1:${proche.email}`;
  const idPresente = await pageProche.locator(".notification-nouvelle").getAttribute("data-notification-id");
  await expect.poll(() => pageProche.evaluate(({cle, id}) => !!JSON.parse(localStorage.getItem(cle) ?? "{}").affichees?.[id!], {cle: cleSession, id: idPresente})).toBe(true);
  await pageProche.locator(".right-sidenav .closeRightSidePannel").first().click();
  await seDeconnecter(pageProche);
  await expect.poll(() => pageProche.evaluate(cle => JSON.parse(localStorage.getItem(cle) ?? "{}").deconnecte,cleSession)).toBe(true);
  await ajouterEnvie(pageProprio, jamais, "8");
  await pageProche.bringToFront();
  await seConnecter(pageProche, proche);
  await expect(cloche.locator("[aria-hidden]").last()).toHaveText("1");
  await cloche.click();
  await expect(pageProche.locator(".notification-nouvelle")).toHaveCount(1);
  await expect(pageProche.locator(".notification-nouvelle")).toContainText(jamais);
  await expect(pageProche.getByText(presente, { exact: true })).toBeVisible();
  await expect.poll(async () => pageProche.evaluate(() => document.querySelector(".right-sidenav")!.getBoundingClientRect().right <= window.innerWidth + 1)).toBe(true);
  await pageProche.screenshot({ path: "e2e/.run/shots/notifications-retour.png", animations: "disabled" });

  await ctxProprio.close();
  await ctxProche.close();
});
