import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

/** Ouvre la page d'édition, passe à l'étape du partage et ajoute un email. */
async function partagerAvec(page: Page, nom: string, email: string) {
  await page.goto(`/${nom}/edit`);
  await expect(page.getByRole("heading", { name: /Editer/ })).toBeVisible();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByLabel("Emails").fill(email);
  await page
    .locator('app-user-share button:has(mat-icon:text-is("person_add"))')
    .click();
  await expect(page.getByText(email).first()).toBeVisible();
  const maj = page.waitForResponse(
    r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)
  );
  await page.getByRole("button", { name: "Mettre à jour la liste" }).click();
  expect((await maj).ok()).toBeTruthy();
  await expect(page).toHaveURL(new RegExp(`/${nom}/toOffer$`));
}

// Parcours 6 du plan : le propriétaire invite un proche par email ; le proche
// rejoint la liste par le lien et voit les envies.
test("le propriétaire partage sa liste privée à un proche", async ({ browser, request }) => {
  const id = unique();
  const envie = `Bougie ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const proche = await creerCompte(request, `Proche ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste partagee ${id}`, "Limité / Privé");
  await ajouterEnvie(pageProprio, envie, "18");

  await partagerAvec(pageProprio, nom, proche.email);
  await pageProprio.screenshot({ path: "e2e/.run/shots/liste-partagee.png" });

  // Le proche ouvre le lien de la liste : il voit l'envie et peut l'offrir.
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await seConnecter(pageProche, proche);
  await pageProche.goto(`/${nom}/toOffer`);
  await expect(visible(pageProche, envie)).toBeVisible();
  await expect(pageProche.getByRole("button", { name: "je souhaite l'offrir" })).toBeVisible();

  await ctxProprio.close();
  await ctxProche.close();
});

// Modes de partage : une liste privée n'affiche rien aux non invités, et
// demande la connexion à un visiteur anonyme.
test("une liste privée reste invisible aux non invités", async ({ browser, request }) => {
  const id = unique();
  const envie = `Secret ${id}`;
  const titre = `Liste privee ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const inconnu = await creerCompte(request, "Inconnu E2E");

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, titre, "Limité / Privé");
  await ajouterEnvie(pageProprio, envie, "22");
  await ctxProprio.close();

  // Un utilisateur connecté mais non invité : aucune envie, aucune action.
  const ctxInconnu = await browser.newContext({ locale: "fr-FR" });
  const pageInconnu = await ctxInconnu.newPage();
  await seConnecter(pageInconnu, inconnu);
  await pageInconnu.goto(`/${nom}/toOffer`);
  await expect(pageInconnu.getByText(envie)).toHaveCount(0);
  await expect(
    pageInconnu.getByRole("button", { name: "je souhaite l'offrir" })
  ).toHaveCount(0);
  await pageInconnu.screenshot({ path: "e2e/.run/shots/liste-privee-non-invite.png" });
  await ctxInconnu.close();

  // Un visiteur anonyme : la connexion est demandée, puis renvoi si annulée.
  const ctxAnon = await browser.newContext({ locale: "fr-FR" });
  const pageAnon = await ctxAnon.newPage();
  await pageAnon.goto(`/${nom}/toOffer`);
  const dialog = pageAnon.getByRole("dialog");
  await expect(
    dialog.getByText("Vous devez être connecté pour avoir accès à cette page")
  ).toBeVisible();
  await expect(pageAnon.getByText(envie)).toHaveCount(0);
  await dialog.locator("button.close-btn").click();
  await expect(pageAnon).toHaveURL(/\/connect$/);
  await ctxAnon.close();
});

// Parcours 12 du plan : le propriétaire renomme sa liste ; un non-propriétaire
// est refusé sur la page de modification.
test("renommer une liste ; la page d'édition est refusée au non-propriétaire", async ({ browser, request }) => {
  const id = unique();
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const proche = await creerCompte(request, "Proche E2E");

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste a renommer ${id}`, "Ouvert / Connecté");

  // Renommage depuis la page d'édition.
  const nouveauTitre = `Liste renommee ${id}`;
  await pageProprio.goto(`/${nom}/edit`);
  await pageProprio.getByLabel("Titre").fill(nouveauTitre);
  await pageProprio.getByRole("button", { name: "Suivant" }).click();
  const maj = pageProprio.waitForResponse(
    r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)
  );
  await pageProprio.getByRole("button", { name: "Mettre à jour la liste" }).click();
  expect((await maj).ok()).toBeTruthy();
  await expect(pageProprio).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  await expect(visible(pageProprio, nouveauTitre)).toBeVisible();
  // Le nouveau titre est aussi sur l'accueil.
  await pageProprio.goto("/");
  await expect(visible(pageProprio, nouveauTitre)).toBeVisible();

  // Un proche connecté ne peut pas ouvrir la page d'édition.
  const ctxProche = await browser.newContext({ locale: "fr-FR" });
  const pageProche = await ctxProche.newPage();
  await seConnecter(pageProche, proche);
  await pageProche.goto(`/${nom}/edit`);
  await expect(pageProche).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  await expect(pageProche.getByRole("heading", { name: /Editer/ })).toHaveCount(0);

  await ctxProprio.close();
  await ctxProche.close();
});

// Parcours 18 du plan : une adresse de liste inconnue affiche un message
// clair, pas un écran blanc.
test("une adresse de liste inconnue affiche la page introuvable", async ({ page }) => {
  await page.goto(`/liste_inconnue_${unique()}/toOffer`);
  await expect(page).toHaveURL(/\/notExist/);
  await expect(page.getByRole("heading", { name: /n'existe pas/ })).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/liste-inconnue.png" });
});
