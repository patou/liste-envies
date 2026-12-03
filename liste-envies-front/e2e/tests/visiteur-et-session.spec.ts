import { expect, test } from "@playwright/test";
import { creerCompte, seConnecter, seDeconnecter } from "./helpers";

// Parcours 1 du plan : un visiteur sans compte peut voir l'accueil et la page
// À propos ; les routes protégées renvoient vers la connexion ; la page
// introuvable s'affiche proprement.
test("visiteur non connecté : accueil, à propos, routes protégées, page introuvable", async ({ page }) => {
  // Accueil : présentation de l'application et bouton de connexion.
  await page.goto("/");
  await expect(page.getByText("La liste de toutes vos envies de cadeaux")).toBeVisible();
  await expect(page.getByRole("button", { name: "Connexion" })).toBeVisible();

  // Page À propos, accessible sans compte.
  await page.goto("/about");
  await expect(page.getByText(/liste d'envie/).first()).toBeVisible();

  // Routes protégées : renvoi vers la page de connexion.
  await page.goto("/addList");
  await expect(page).toHaveURL(/\/connect$/);
  await page.goto("/received");
  await expect(page).toHaveURL(/\/connect$/);

  // Adresse de liste inconnue : page introuvable, pas d'écran blanc.
  await page.goto("/notExist");
  await expect(page.getByRole("heading", { name: /n'existe pas/ })).toBeVisible();
  await page.screenshot({ path: "e2e/.run/shots/visiteur-accueil.png" });
});

// Parcours 2 et 20 du plan : la session tient au rechargement, la déconnexion
// ramène à l'état de visiteur, la page de connexion est refusée à un
// utilisateur déjà connecté.
test("session : rechargement connecté, déconnexion, page de connexion refusée", async ({ page, request }) => {
  const compte = await creerCompte(request, "Session E2E");
  await seConnecter(page, compte);
  await expect(page.getByRole("button", { name: "Connexion" })).toHaveCount(0);

  // La page de connexion renvoie un utilisateur déjà connecté vers l'accueil.
  await page.goto("/connect");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  await expect(page.getByRole("button", { name: "Connexion" })).toHaveCount(0);

  // Rechargement : la session tient, toujours connecté.
  await page.reload();
  await expect(page.locator("button.avatar-menu-button")).toBeVisible();

  // Déconnexion via le menu avatar : retour à l'état de visiteur.
  await seDeconnecter(page);
  await expect(page.getByRole("button", { name: "Connexion" })).toBeVisible();

  // Une route protégée renvoie de nouveau vers la connexion.
  await page.goto("/received");
  await expect(page).toHaveURL(/\/connect$/);
  await page.screenshot({ path: "e2e/.run/shots/apres-deconnexion.png" });
});
