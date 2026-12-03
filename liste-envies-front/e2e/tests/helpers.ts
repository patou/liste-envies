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
  if (partage) {
    await page.getByRole("radio", { name: partage }).check();
  }
  await page.getByRole("button", { name: "Suivant" }).click();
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
  await edition.getByLabel("Prix").fill(prix);
  await edition.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(visible(page, titre)).toBeVisible();
}
