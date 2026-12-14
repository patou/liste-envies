import { expect, test } from "@playwright/test";

const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts";
const suffix = Date.now().toString(36);
const user = { email: `e2e-${suffix}@example.test`, password: "Passw0rd!e2e", name: "Testeur E2E" };

test.beforeAll(async ({ request }) => {
  // Compte créé directement dans l'émulateur Auth (aucun service réel).
  const res = await request.post(`${AUTH}:signUp?key=fake`, {
    data: { email: user.email, password: user.password, displayName: user.name, returnSecureToken: true }
  });
  expect(res.ok()).toBeTruthy();
});

test("connexion via l'émulateur puis création d'une liste", async ({ page }) => {
  const titre = `Anniversaire ${suffix}`;

  // 1. Connexion : l'application appelle l'émulateur Firebase Auth, puis le backend avec le jeton.
  await page.goto("/");
  await page.getByRole("button", { name: "Connexion" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(user.email);
  await dialog.getByLabel("Mot de passe").first().fill(user.password);
  await dialog.getByRole("button", { name: "Se connecter" }).click();
  await expect(dialog).toBeHidden();

  // 2. Création d'une liste (assistant en 3 étapes), enregistrée dans l'émulateur Datastore.
  await page.goto("/addList");
  await expect(page.getByRole("heading", { name: "Créer une nouvelle liste" })).toBeVisible();
  await page.getByLabel("Titre").fill(titre);
  await expect(page.getByLabel("Titre")).toHaveValue(titre);
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByRole("tab", { name: "Partager la liste à :" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByRole("tab", { name: "Options de la liste" })).toHaveAttribute("aria-selected", "true");
  const creation = page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith("/api/list/" + titre.toLowerCase().replace(/ /g, "_")));
  await page.getByRole("button", { name: "Créer la liste" }).click();
  expect((await creation).status()).toBe(200);

  // 3. La liste existe : redirection vers sa page, titre affiché, et toujours là après rechargement.
  const nom = titre.toLowerCase().replace(/ /g, "_");
  await expect(page).toHaveURL(new RegExp(`/${nom}/toOffer$`));
  await expect(page.getByText(titre).and(page.locator(":visible")).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(titre).and(page.locator(":visible")).first()).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/liste-creee.png" });

  // 4. Ajout d'une envie (API /api/wishes), visible dans la liste puis après rechargement.
  const envie = `Casque audio ${suffix}`;
  await page.locator("button[mat-fab]").click();
  const edition = page.getByRole("dialog");
  await edition.getByLabel("Titre").fill(envie);
  await expect(edition.getByLabel("Titre")).toHaveValue(envie);
  await edition.getByLabel("Prix").fill("59");
  await expect(edition.getByLabel("Prix")).toHaveValue("59");
  // On attend la réponse de l'API avant tout rechargement : l'envie s'affiche avant d'être enregistrée.
  const ajout = page.waitForResponse(r => r.request().method() !== "GET" && r.url().includes("/api/wishes/"));
  await edition.getByRole("button", { name: "Ajouter", exact: true }).click();
  expect((await ajout).ok()).toBeTruthy();
  await expect(page.getByText(envie).and(page.locator(":visible")).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(envie).and(page.locator(":visible")).first()).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/envie-ajoutee.png" });
});
