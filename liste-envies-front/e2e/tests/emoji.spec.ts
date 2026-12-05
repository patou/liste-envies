import { expect, Page, test } from "@playwright/test";
import { creerCompte, creerListe, seConnecter, unique } from "./helpers";

/** Ouvre le dialogue d'ajout et saisit un titre. */
async function ouvrirAjout(page: Page, titre: string) {
  await page.locator("button[mat-fab]").click();
  const edition = page.getByRole("dialog");
  await edition.getByLabel("Titre").fill(titre);
  return edition;
}

async function enregistrer(page: Page) {
  const enregistre = page.waitForResponse(
    r => r.request().method() === "POST" && /\/api\/wishes\//.test(r.url())
  );
  await page.getByRole("dialog").getByRole("button", { name: "Ajouter", exact: true }).click();
  expect((await enregistre).ok()).toBeTruthy();
}

const carte = (page: Page, titre: string) => page.locator("app-wish-card").filter({ hasText: titre }).first();

test("l'emoji est au début du titre de la carte, avec ou sans photo", async ({ page, request }) => {
  const id = unique();
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await creerListe(page, `Liste emoji ${id}`);

  // Sans photo : emoji dans le titre et tuile
  await ouvrirAjout(page, `Raquette de tennis ${id}`);
  await enregistrer(page);
  const sansPhoto = carte(page, `Raquette de tennis ${id}`);
  await expect(sansPhoto.getByTestId("titre-emoji")).toHaveText("🎾");
  await expect(sansPhoto.locator(".emoji-tile")).toContainText("🎾");

  // Avec photo : emoji dans le titre, pas de tuile
  const edition = await ouvrirAjout(page, `Guitare électrique ${id}`);
  await edition.getByLabel("Ajouter une image par Url").fill("/assets/images/undraw_gift_card_6ekc.png");
  await edition.getByRole("button", { name: "Ajouter l'image" }).click();
  await enregistrer(page);
  const avecPhoto = carte(page, `Guitare électrique ${id}`);
  await expect(avecPhoto.getByTestId("titre-emoji")).toHaveText("🎸");
  await expect(avecPhoto.locator(".emoji-tile")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.run/shots/emoji-titre.png" });
});

test("sélecteur complet : recherche avec et sans accents, choix sélectionné tout de suite et enregistré", async ({ page, request }) => {
  const id = unique();
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await creerListe(page, `Liste selecteur ${id}`);
  const titre = `Plein de carburant ${id}`;
  const edition = await ouvrirAjout(page, titre);

  // Le premier emoji proposé est sélectionné d'office, sans libellé « Automatique »
  const liste = edition.getByRole("group", { name: "Emojis proposés" });
  await expect(liste.getByRole("button").first()).toHaveAttribute("aria-pressed", "true");
  await expect(liste).not.toContainText("Automatique");

  await edition.getByRole("button", { name: "Choisir un autre emoji" }).click();
  const selecteur = page.locator("app-emoji-picker-dialog");
  const recherche = selecteur.getByRole("searchbox", { name: "Rechercher un emoji" });
  await expect(recherche).toBeFocused();

  // Avec et sans accents : même résultat
  await recherche.fill("école");
  await expect(selecteur.getByRole("button", { name: "école" }).first()).toBeVisible();
  const avecAccent = await selecteur.locator(".ep-emoji").allTextContents();
  await recherche.fill("ecole");
  await expect(selecteur.locator(".ep-emoji")).toHaveText(avecAccent.map(t => t.trim()));
  await recherche.fill("ÉCOLE");
  await expect(selecteur.locator(".ep-emoji")).toHaveText(avecAccent.map(t => t.trim()));
  await page.screenshot({ path: "e2e/.run/shots/selecteur-recherche-accents.png" });

  // Mot-clé peu évident : « gazole » trouve la pompe à essence
  await recherche.fill("gazole");
  await selecteur.getByRole("button", { name: "pompe à essence" }).click();
  await expect(selecteur).toBeHidden();

  // L'emoji choisi apparaît tout de suite dans la liste, sélectionné
  await expect(liste.getByRole("button", { name: "⛽" })).toHaveAttribute("aria-pressed", "true");
  await expect(liste.getByRole("button").first()).toHaveAttribute("aria-pressed", "false");

  // Enregistré : dans le titre et la tuile, et toujours après rechargement
  await enregistrer(page);
  await expect(carte(page, titre).getByTestId("titre-emoji")).toHaveText("⛽");
  await page.reload();
  await expect(carte(page, titre).getByTestId("titre-emoji")).toHaveText("⛽");
  await expect(carte(page, titre).locator(".emoji-tile")).toContainText("⛽");
});

test("une image qui ne charge pas est retirée et l'emoji prend sa place", async ({ page, request }) => {
  const id = unique();
  await seConnecter(page, await creerCompte(request, "Proprietaire E2E"));
  await creerListe(page, `Liste image cassee ${id}`);
  const titre = `Billet de concert ${id}`;
  const edition = await ouvrirAjout(page, titre);
  await edition.getByLabel("Ajouter une image par Url").fill("/assets/images/inexistante-" + id + ".png");
  await edition.getByRole("button", { name: "Ajouter l'image" }).click();
  await enregistrer(page);

  const c = carte(page, titre);
  await expect(c.locator(".emoji-tile")).toBeVisible();
  await expect(c.locator("img.border, img.fixed")).toHaveCount(0);
  await expect(c.getByTestId("titre-emoji")).toHaveText("🎟️");
  await page.screenshot({ path: "e2e/.run/shots/image-cassee-emoji.png" });
});
