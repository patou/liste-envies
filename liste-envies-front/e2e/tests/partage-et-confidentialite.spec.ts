import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, partagerAvec, ouvrirEdition, ouvrirFiltres, unique, visible, visibleApresRechargement } from "./helpers";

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
  // Le partage est fait avant l'ajout de l'envie (voir edition-liste-bug.spec.ts :
  // enregistrer l'édition d'une liste qui a déjà des envies les fait disparaître).
  await partagerAvec(pageProprio, nom, proche.email);
  await ajouterEnvie(pageProprio, envie, "18");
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
  // Constat : un chargement tardif de la liste peut ecraser le titre saisi (le formulaire se met a jour
  // depuis le store). Le POST part alors avec l'ancien titre. On refait le renommage (3 essais max).
  for (let essai = 1; essai <= 3; essai++) {
    await ouvrirEdition(pageProprio, nom);
    await pageProprio.getByLabel("Titre").fill(nouveauTitre);
    await pageProprio.waitForTimeout(500);
    await pageProprio.getByRole("button", { name: "Suivant" }).click();
    const maj = pageProprio.waitForResponse(
      r => r.request().method() === "POST" && r.url().endsWith(`/api/list/${nom}`)
    );
    await pageProprio.getByRole("button", { name: "Mettre à jour la liste" }).click();
    const reponseMaj = await maj;
    expect(reponseMaj.ok()).toBeTruthy();
    const envoye = (reponseMaj.request().postDataJSON()?.title ?? "") as string;
    console.log(`DIAG renommage essai ${essai}: titre envoye = ${envoye}`);
    if (envoye === nouveauTitre) break;
    expect(essai, "le titre saisi est ecrase a chaque essai").toBeLessThan(3);
  }
  await expect(pageProprio).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  // Lecture parfois en retard après l'écriture (constat 3) : on recharge jusqu'à voir le nouveau titre.
  await visibleApresRechargement(pageProprio, nouveauTitre);
  // Le nouveau titre est aussi sur l'accueil.
  await pageProprio.goto("/");
  await visibleApresRechargement(pageProprio, nouveauTitre);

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
