import { expect, Page, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, partagerAvec, ouvrirEdition, ouvrirFiltres, unique, visible } from "./helpers";

/** Déplie les commentaires de la première envie (ils sont repliés au chargement). */
async function deplierCommentaires(page: Page) {
  await page.locator("mat-expansion-panel.comments mat-expansion-panel-header").first().click();
}

/** Ajoute un commentaire sur la première envie affichée. */
async function ajouterCommentaire(page: Page, texte: string, visibleBeneficiaires = false) {
  await page.locator("mat-expansion-panel.comments").first().click();
  if (visibleBeneficiaires) {
    await page.locator("mat-expansion-panel.comments mat-select[data-testid=audience-select]").first().click();
    await page.getByRole("option", { name: /Les membres et les bénéficiaires/ }).click();
  }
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
  // Partages avant l'envie (voir edition-liste-bug.spec.ts).
  await partagerAvec(pageProprio, nom, procheA.email);
  await partagerAvec(pageProprio, nom, procheB.email);
  await ajouterEnvie(pageProprio, envie, "25");

  // Le proche A commente l'envie.
  const ctxA = await browser.newContext({ locale: "fr-FR" });
  const pageA = await ctxA.newPage();
  await seConnecter(pageA, procheA);
  await pageA.goto(`/${nom}/toOffer`);
  await ajouterCommentaire(pageA, commentaire);
  await pageA.reload();
  await deplierCommentaires(pageA);
  await expect(pageA.locator(".comment_text").getByText(commentaire)).toBeVisible();

  // Le proche B voit le commentaire et son auteur.
  const ctxB = await browser.newContext({ locale: "fr-FR" });
  const pageB = await ctxB.newPage();
  await seConnecter(pageB, procheB);
  await pageB.goto(`/${nom}/toOffer`);
  await deplierCommentaires(pageB);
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

// Un commentaire peut être rendu visible des bénéficiaires, qui peuvent alors répondre ;
// la réponse est visible des bénéficiaires et des membres.
test("un commentaire visible des bénéficiaires reçoit une réponse vue par les membres", async ({ browser, request }) => {
  const id = unique();
  const envie = `Lampe ${id}`;
  const question = `Quelle taille de lampe ? ${id}`;
  const reponse = `Plutôt petite ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const procheA = await creerCompte(request, `Proche A ${id}`);
  const procheB = await creerCompte(request, `Proche B ${id}`);

  const ctxProprio = await browser.newContext({ locale: "fr-FR" });
  const pageProprio = await ctxProprio.newPage();
  await seConnecter(pageProprio, proprio);
  const nom = await creerListe(pageProprio, `Liste reponses ${id}`, "Limité / Privé");
  await partagerAvec(pageProprio, nom, procheA.email);
  await partagerAvec(pageProprio, nom, procheB.email);
  await ajouterEnvie(pageProprio, envie, "30");

  // Le bénéficiaire peut commenter spontanément : le proche A le voit.
  const spontane = `Merci de votre aide ${id}`;
  await ajouterCommentaire(pageProprio, spontane);

  // Le proche A voit ce commentaire, puis pose une question visible des bénéficiaires.
  const ctxA = await browser.newContext({ locale: "fr-FR" });
  const pageA = await ctxA.newPage();
  await seConnecter(pageA, procheA);
  await pageA.goto(`/${nom}/toOffer`);
  await deplierCommentaires(pageA);
  await expect(pageA.locator(".comment_text").getByText(spontane)).toBeVisible();
  await ajouterCommentaire(pageA, question, true);

  // Le propriétaire la voit et répond.
  await pageProprio.goto(`/${nom}/toOffer`);
  await deplierCommentaires(pageProprio);
  await expect(pageProprio.locator(".comment_text").getByText(question)).toBeVisible();
  await ajouterCommentaire(pageProprio, reponse);

  // Le proche B voit la question et la réponse.
  const ctxB = await browser.newContext({ locale: "fr-FR" });
  const pageB = await ctxB.newPage();
  await seConnecter(pageB, procheB);
  await pageB.goto(`/${nom}/toOffer`);
  await deplierCommentaires(pageB);
  await expect(pageB.locator(".comment_text").getByText(question)).toBeVisible();
  await expect(pageB.locator(".comment_text").getByText(reponse)).toBeVisible();
  await pageB.screenshot({ path: "e2e/.run/shots/commentaire-reponse-beneficiaire.png" });

  await ctxProprio.close();
  await ctxA.close();
  await ctxB.close();
});

// Mise en page : la case « Visible par les bénéficiaires » est sous le champ de saisie, sur toute la
// largeur, sans déborder, au format mobile comme au format ordinateur.
for (const [nomFormat, largeur, hauteur] of [["mobile", 390, 800], ["ordinateur", 1280, 900]] as const) {
  test(`la case « visible par les bénéficiaires » s'affiche sous le champ de commentaire (${nomFormat})`, async ({ browser, request }, testInfo) => {
    const id = unique();
    const proprio = await creerCompte(request, "Proprietaire E2E");
    const proche = await creerCompte(request, `Proche ${id}`);
    const ctxProprio = await browser.newContext({ locale: "fr-FR" });
    const pageProprio = await ctxProprio.newPage();
    await seConnecter(pageProprio, proprio);
    const nom = await creerListe(pageProprio, `Liste mise en page ${id}`, "Limité / Privé");
    await partagerAvec(pageProprio, nom, proche.email);
    await ajouterEnvie(pageProprio, `Echarpe ${id}`, "25");

    const ctx = await browser.newContext({ locale: "fr-FR", viewport: { width: largeur, height: hauteur } });
    const page = await ctx.newPage();
    await seConnecter(page, proche);
    await page.goto(`/${nom}/toOffer`);
    await page.locator("mat-expansion-panel.comments").first().click();
    const champ = page.locator("mat-expansion-panel.comments mat-form-field").first();
    const case_ = page.locator("mat-expansion-panel.comments .comment-audience").first();
    await expect(case_).toBeVisible();
    const boiteChamp = (await champ.boundingBox())!;
    const boiteCase = (await case_.boundingBox())!;
    const boiteCarte = (await page.locator("mat-expansion-panel.comments").first().boundingBox())!;
    // Sous le champ, et dans la largeur de la carte.
    expect(boiteCase.y).toBeGreaterThanOrEqual(boiteChamp.y + boiteChamp.height - 1);
    expect(boiteCase.x).toBeGreaterThanOrEqual(boiteCarte.x - 1);
    expect(boiteCase.x + boiteCase.width).toBeLessThanOrEqual(boiteCarte.x + boiteCarte.width + 1);
    // Le champ garde une largeur utilisable.
    expect(boiteChamp.width).toBeGreaterThan(Math.min(250, boiteCarte.width * 0.6));
    const capture = await page.locator("mat-expansion-panel.comments").first().screenshot();
    await testInfo.attach(`commentaire-${nomFormat}`, { body: capture, contentType: "image/png" });
  });
}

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
  await ouvrirFiltres(page);
  await page.getByRole("link", { name: /Archivé/ }).click();
  await expect(page).toHaveURL(new RegExp(`/${nom}/archived$`));
  await expect(visible(page, envie)).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/envie-archivee.png" });
});
