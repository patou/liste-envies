import { APIRequestContext, expect, Page } from "@playwright/test";

const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts";

export const unique = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export const visible = (page: Page, text: string) =>
  page.getByText(text).and(page.locator(":visible")).first();

/** Compte créé directement dans l'émulateur Firebase Auth. */
export async function creerCompte(request: APIRequestContext, nom: string) {
  const compte = { email: `e2e-${unique()}@example.test`, password: "Passw0rd!e2e", name: nom };
  const res = await request.post(`${AUTH}:signUp?key=fake`, {
    data: { ...compte, displayName: nom, returnSecureToken: true }
  });
  expect(res.ok()).toBeTruthy();
  return compte;
}

export async function seDeconnecter(page: Page) {
  await page.locator("button.avatar-menu-button").click();
  await page.getByRole("menuitem", { name: "Déconnexion" }).click();
  await expect(page.getByRole("button", { name: "Connexion" })).toBeVisible();
}

export async function seConnecter(page: Page, compte: { email: string; password: string }) {
  await page.goto("/");
  await page.getByRole("button", { name: "Connexion" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(compte.email);
  await dialog.getByLabel("Mot de passe").first().fill(compte.password);
  await dialog.getByRole("button", { name: "Se connecter" }).click();
  await expect(dialog).toBeHidden();
}

/** Crée une liste via l'assistant ; `partage` = libellé du mode de partage (défaut : Limité / Privé). */
export async function creerListe(page: Page, titre: string, partage?: string) {
  const nom = titre.toLowerCase().replace(/ /g, "_");
  await page.goto("/addList");
  await page.getByLabel("Titre").fill(titre);
  await page.getByRole("button", { name: "Suivant" }).click();
  // Attendre la fin de la transition d'étape avant la suite : sur runner lent,
  // le clic « Suivant » suivant peut ne jamais devenir « stable » (actionability).
  await expect(page.getByRole("tab", { name: "Partager la liste à :" })).toHaveAttribute("aria-selected", "true");
  if (partage) {
    await page.getByRole("radio", { name: partage }).check();
  }
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByRole("tab", { name: "Options de la liste" })).toHaveAttribute("aria-selected", "true");
  const creation = page.waitForResponse(
    r => r.request().method() === "POST" && r.url().endsWith("/api/list/" + nom)
  );
  await page.getByRole("button", { name: "Créer la liste" }).click();
  expect((await creation).status()).toBe(200);
  await expect(page).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  return nom;
}

export async function ajouterEnvie(page: Page, titre: string, prix: string) {
  await page.locator("button[mat-fab]").click();
  const edition = page.getByRole("dialog");
  await edition.getByLabel("Titre").fill(titre);
  // Sur runner lent, le focus peut être volé juste après l'ouverture du dialogue :
  // la saisie arrive alors dans un autre champ. Vérifier la valeur avant d'enregistrer.
  await expect(edition.getByLabel("Titre")).toHaveValue(titre);
  await edition.getByLabel("Prix").fill(prix);
  await expect(edition.getByLabel("Prix")).toHaveValue(prix);
  const enregistre = page.waitForResponse(
    r => r.request().method() === "POST" && /\/api\/wishes\//.test(r.url())
  );
  await edition.getByRole("button", { name: "Ajouter", exact: true }).click();
  // Le titre du dialogue reprend le texte saisi : il faut attendre l'enregistrement
  // puis la carte, sinon une navigation immédiate annule la requête.
  expect((await enregistre).ok()).toBe(true);
  await expect(page.locator("app-wish-card").filter({ hasText: titre }).first()).toBeVisible();
}

/** Ouvre la page d'édition et attend que le formulaire soit chargé depuis le serveur. */
export async function ouvrirEdition(page: Page, nom: string) {
  await page.goto(`/${nom}/edit`);
  await expect(page.getByRole("heading", { name: /Editer/ })).toBeVisible();
  await expect(page.getByLabel("Titre")).not.toHaveValue("");
  await page.waitForLoadState("networkidle");
}

/** Partage la liste à un email depuis la page d'édition. */
export async function partagerAvec(page: Page, nom: string, email: string) {
  await ouvrirEdition(page, nom);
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

/** Ouvre le panneau des filtres s'il n'est pas déjà ouvert (il l'est par défaut). */
export async function ouvrirFiltres(page: Page) {
  const groupe = page.getByRole("radiogroup").first();
  try {
    await groupe.waitFor({ state: "visible", timeout: 5000 });
  } catch {
    await page.locator('button:has(mat-icon:text-is("keyboard_arrow_down"))').first().click();
  }
  await expect(groupe).toBeVisible();
}
