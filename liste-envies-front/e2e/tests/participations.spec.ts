import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

const BOUTON_OFFRIR = "je souhaite l'offrir";
const BOUTON_PARTICIPER = "Je souhaite participer";
const BOUTON_ANNULER = "Annuler ma participation";

async function offrir(page: Page) {
  const reponse = page.waitForResponse(
    r => r.request().method() !== "GET" && r.url().includes("/api/wishes/")
  );
  await page.getByRole("button", { name: BOUTON_OFFRIR }).click();
  expect((await reponse).ok()).toBeTruthy();
  await expect(page.getByRole("button", { name: BOUTON_ANNULER })).toBeVisible();
}

// Parcours 8 du plan : le proche annule sa réservation, l'envie redevient
// disponible pour les autres.
test("annuler une réservation : l'envie redevient disponible", async ({ browser, request }) => {
  const id = unique();
  const envie = `Puzzle ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const visiteurA = await creerCompte(request, "Visiteur A E2E");
  const visiteurB = await creerCompte(request, "Visiteur B E2E");

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste annulation ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(pageProprio, envie, "45");

  // Le visiteur A offre l'envie, puis annule sa participation.
  const ctxA = await browser.newContext({ locale: "fr-FR" });
  const pageA = await ctxA.newPage();
  await seConnecter(pageA, visiteurA);
  await pageA.goto(`/${nom}/toOffer`);
  await offrir(pageA);
  const annulation = pageA.waitForResponse(
    r => r.request().method() === "DELETE" && r.url().includes("/give/")
  );
  await pageA.getByRole("button", { name: BOUTON_ANNULER }).click();
  expect((await annulation).ok()).toBeTruthy();
  await expect(pageA.getByRole("button", { name: BOUTON_OFFRIR })).toBeVisible();
  await pageA.reload();
  await expect(pageA.getByRole("button", { name: BOUTON_OFFRIR })).toBeVisible();

  // L'envie est de nouveau disponible pour un autre proche, qui peut l'offrir.
  const ctxB = await browser.newContext({ locale: "fr-FR" });
  const pageB = await ctxB.newPage();
  await seConnecter(pageB, visiteurB);
  await pageB.goto(`/${nom}/toOffer`);
  await expect(visible(pageB, envie)).toBeVisible();
  await offrir(pageB);
  await pageB.screenshot({ path: "e2e/.run/shots/annulation-puis-autre-don.png" });

  await ctxProprio.close();
  await ctxA.close();
  await ctxB.close();
});

// Participation à plusieurs : une envie déjà réservée accepte d'autres
// participants, et les participants se voient entre eux (mais pas le
// propriétaire).
test("plusieurs proches participent à la même envie", async ({ browser, request }) => {
  const id = unique();
  const envie = `Telescope ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const visiteurA = await creerCompte(request, `Participant A ${id}`);
  const visiteurB = await creerCompte(request, `Participant B ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste collective ${id}`, "Ouvert / Connecté");
  await ajouterEnvie(pageProprio, envie, "120");

  // A offre l'envie.
  const ctxA = await browser.newContext({ locale: "fr-FR" });
  const pageA = await ctxA.newPage();
  await seConnecter(pageA, visiteurA);
  await pageA.goto(`/${nom}/toOffer`);
  await offrir(pageA);

  // B voit que l'envie est déjà réservée et joint sa participation.
  const ctxB = await browser.newContext({ locale: "fr-FR" });
  const pageB = await ctxB.newPage();
  await seConnecter(pageB, visiteurB);
  await pageB.goto(`/${nom}/toOffer`);
  await expect(pageB.getByRole("button", { name: BOUTON_PARTICIPER })).toBeVisible();
  const participation = pageB.waitForResponse(
    r => r.request().method() !== "GET" && r.url().includes("/give/")
  );
  await pageB.getByRole("button", { name: BOUTON_PARTICIPER }).click();
  expect((await participation).ok()).toBeTruthy();
  await expect(pageB.getByRole("button", { name: BOUTON_ANNULER })).toBeVisible();

  // Après rechargement, B (désormais participant de la liste) voit les deux noms.
  await pageB.reload();
  await expect(pageB.getByText("Sera offert par")).toBeVisible();
  await expect(visible(pageB, visiteurA.name)).toBeVisible();
  await expect(visible(pageB, visiteurB.name)).toBeVisible();
  await pageB.screenshot({ path: "e2e/.run/shots/participation-multiple.png" });

  // Le propriétaire, lui, ne voit toujours qu'un don anonyme.
  await pageProprio.reload();
  await expect(pageProprio.getByText("anonyme").first()).toBeVisible();
  await expect(pageProprio.getByText(visiteurA.name)).toHaveCount(0);
  await expect(pageProprio.getByText(visiteurB.name)).toHaveCount(0);

  await ctxProprio.close();
  await ctxA.close();
  await ctxB.close();
});

// Don en visiteur anonyme sur une liste publique : l'application demande de se
// connecter, le visiteur crée un compte en saisissant son nom, et sa
// participation est enregistrée.
test("un visiteur anonyme crée un compte pour offrir sur une liste publique", async ({ browser, request }) => {
  const id = unique();
  const envie = `Globe ${id}`;
  const donateur = `Donateur ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste publique don ${id}`, "Libre / Publique");
  await ajouterEnvie(pageProprio, envie, "30");

  // Visiteur anonyme : il voit l'envie et indique qu'il l'offre.
  const ctxAnon = await browser.newContext({ locale: "fr-FR" });
  const pageAnon = await ctxAnon.newPage();
  await pageAnon.goto(`/${nom}/toOffer`);
  await expect(visible(pageAnon, envie)).toBeVisible();
  await pageAnon.getByRole("button", { name: BOUTON_OFFRIR }).click();

  // La connexion est exigée : le visiteur crée un compte en saisissant son nom.
  const dialog = pageAnon.getByRole("dialog");
  await expect(dialog.getByText(/Vous devez vous connecter ou créer un compte/)).toBeVisible();
  await dialog.getByRole("tab", { name: "Créer un compte" }).click();
  const panneau = dialog
    .locator('[role="tabpanel"]')
    .filter({ has: pageAnon.getByLabel("Nom") });
  await panneau.getByLabel("Nom").fill(donateur);
  await panneau.getByLabel("Email").fill(`e2e-${unique()}@example.test`);
  await panneau.getByPlaceholder("Mot de passe").fill("Passw0rd!e2e");
  const don = pageAnon.waitForResponse(
    r => r.request().method() !== "GET" && r.url().includes("/give/")
  );
  await panneau.getByRole("button", { name: "Créer" }).click();
  await expect(dialog).toBeHidden();

  // La participation est enregistrée au nom saisi, et tient au rechargement.
  expect((await don).ok()).toBeTruthy();
  await expect(pageAnon.getByRole("button", { name: BOUTON_ANNULER })).toBeVisible();
  await pageAnon.reload();
  await expect(pageAnon.getByRole("button", { name: BOUTON_ANNULER })).toBeVisible();
  await expect(pageAnon.getByRole("button", { name: donateur })).toBeVisible();
  await pageAnon.screenshot({ path: "e2e/.run/shots/don-avec-creation-compte.png" });

  await ctxProprio.close();
  await ctxAnon.close();
});
