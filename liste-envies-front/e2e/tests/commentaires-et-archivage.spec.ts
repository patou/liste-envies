import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

/** Partage la liste à un email depuis la page d'édition. */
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

/** Ajoute un commentaire sur la première envie affichée. */
async function ajouterCommentaire(page: Page, texte: string) {
  await page.locator("mat-expansion-panel.comments").first().click();
  const envoi = page.waitForResponse(
    r => r.request().method() === "POST" && r.url().includes("/addComment")
  );
  await page.locator("mat-expansion-panel.comments .ql-editor").first().fill(texte);
  await page.locator("button.button-add-comment").first().click();
  expect((await envoi).ok()).toBeTruthy();
  await expect(page.locator(".comment_text").getByText(texte)).toBeVisible();
}

// Parcours 9 du plan : un proche commente une envie ; les autres participants
// voient le commentaire, le propriétaire de la liste ne le voit pas.
test("un commentaire est visible entre proches mais pas du propriétaire", async ({ browser, request }) => {
  const id = unique();
  const envie = `Echarpe ${id}`;
  const commentaire = `Taille unique, couleur bleue ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const procheA = await creerCompte(request, `Proche A ${id}`);
  const procheB = await creerCompte(request, `Proche B ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste commentaires ${id}`, "Limité / Privé");
  await ajouterEnvie(pageProprio, envie, "25");
  await partagerAvec(pageProprio, nom, procheA.email);
  await partagerAvec(pageProprio, nom, procheB.email);

  // Le proche A commente l'envie.
  const ctxA = await browser.newContext({ locale: "fr-FR" });
  const pageA = await ctxA.newPage();
  await seConnecter(pageA, procheA);
  await pageA.goto(`/${nom}/toOffer`);
  await ajouterCommentaire(pageA, commentaire);
  await pageA.reload();
  await expect(pageA.locator(".comment_text").getByText(commentaire)).toBeVisible();

  // Le proche B voit le commentaire et son auteur.
  const ctxB = await browser.newContext({ locale: "fr-FR" });
  const pageB = await ctxB.newPage();
  await seConnecter(pageB, procheB);
  await pageB.goto(`/${nom}/toOffer`);
  await expect(pageB.locator(".comment_text").getByText(commentaire)).toBeVisible();
  await expect(pageB.locator(".comment_meta").getByText(procheA.name)).toBeVisible();
  await pageB.screenshot({ path: "e2e/.run/shots/commentaire-entre-proches.png" });

  // Le propriétaire ne voit pas le commentaire (règle de la surprise).
  await pageProprio.goto(`/${nom}/toOffer`);
  await expect(pageProprio.getByText(commentaire)).toHaveCount(0);
  await pageProprio.screenshot({ path: "e2e/.run/shots/commentaire-cache-proprietaire.png" });

  await ctxProprio.close();
  await ctxA.close();
  await ctxB.close();
});

// Parcours 10 du plan : archiver une envie la retire de « À offrir » et la
// range dans la vue des archivées.
test("archiver une envie : elle quitte À offrir et rejoint les archivées", async ({ page, request }) => {
  const id = unique();
  const envie = `Horloge ${id}`;
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  const nom = await creerListe(page, `Liste archivage ${id}`);
  await ajouterEnvie(page, envie, "80");

  // Archivage via le menu de la carte.
  await page.locator("app-wish-card button:has(mat-icon:text-is(\"more_vert\"))").first().click();
  const archivage = page.waitForResponse(
    r => r.request().method() === "PUT" && r.url().includes("/archive/")
  );
  await page.getByRole("menuitem", { name: "Archiver" }).click();
  expect((await archivage).ok()).toBeTruthy();
  await expect(page.getByText(envie)).toHaveCount(0);

  // L'envie n'est plus dans « À offrir » après rechargement...
  await page.reload();
  await expect(page.getByText(envie)).toHaveCount(0);

  // ... mais elle est dans la vue des archivées, atteinte par l'onglet.
  await page.locator('button[mattooltip="Afficher / cacher les détails de la liste et les filtres"]').click();
  await page.getByRole("link", { name: /Archivé/ }).click();
  await expect(page).toHaveURL(new RegExp(`/${nom}/archived$`));
  await expect(visible(page, envie)).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/envie-archivee.png" });
});
