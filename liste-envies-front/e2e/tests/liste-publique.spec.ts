import { expect, test } from "@playwright/test";
import { ajouterEnvie, creerCompte, creerListe, seConnecter, unique, visible } from "./helpers";

test("un visiteur anonyme voit une liste publique", async ({ browser, request }) => {
  const id = unique();
  const envie = `Plante ${id}`;
  const proprio = await creerCompte(request, "Proprietaire E2E");
  const ctx = await browser.newContext({ locale: "fr-FR" });
  const page = await ctx.newPage();
  await seConnecter(page, proprio);
  const nom = await creerListe(page, `Liste publique ${id}`, "Libre / Publique");
  await ajouterEnvie(page, envie, "9");

  const anon = await browser.newContext({ locale: "fr-FR" });
  const pageAnon = await anon.newPage();
  await pageAnon.goto(`/${nom}/toOffer`);
  await expect(visible(pageAnon, envie)).toBeVisible();
  await expect(pageAnon.getByRole("button", { name: "Modifier" })).toHaveCount(0);
  await pageAnon.screenshot({ path: "e2e/.run/shots/liste-publique-anonyme.png" });
  await ctx.close();
  await anon.close();
});
