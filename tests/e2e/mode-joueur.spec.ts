import { expect, test } from "@playwright/test";
import { ADMIN, PLAYER, login, logout } from "./helpers";

/** Spec 026 — mode joueur depuis la fiche joueur de l'admin : aperçu en lecture seule, retour d'un clic. */
test("l'admin voit l'application comme un joueur, sans rien enregistrer, puis revient (critères 1 à 5)", async ({ page }, testInfo) => {
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/joueurs");
  await page.getByRole("link", { name: new RegExp(PLAYER.pseudo) }).first().click();
  await expect(page).toHaveURL(/\/admin\/joueurs\/[^/?]+$/);
  const sheet = page.url();

  // Critère 1 : accueil du joueur, navigation joueur, bandeau permanent.
  await page.getByRole("button", { name: "Voir en mode joueur" }).click();
  await expect(page).toHaveURL(/\/accueil$/);
  const banner = page.getByRole("region", { name: "Mode joueur" });
  await expect(banner).toContainText(`vous voyez l'application comme ${PLAYER.pseudo}`);
  await expect(page.getByRole("link", { name: `Mon compte : ${PLAYER.pseudo}` }).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("accueil-mode-joueur.png") });

  // Le bandeau suit sur toutes les pages du portail.
  await page.goto("/classement");
  await expect(banner).toBeVisible();

  // Critère 2 : l'administration est fermée, avec un retour proposé.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/acces-refuse$/);
  await expect(banner).toBeVisible();

  // Critère 3 : lecture seule.
  await page.goto("/compte");
  await page.getByRole("heading", { name: "Mon avatar" }).click();
  await page.locator("label.avatar-opt", { hasText: "Étoile" }).click();
  await page.getByRole("button", { name: "Enregistrer mon avatar" }).click();
  await expect(page.locator(".alert-ko .alert-title").first()).toContainText("Mode joueur : cette action est désactivée");
  const data = await page.request.get("/api/mes-donnees");
  expect(data.status()).toBe(403);

  // Critère 4 : retour sur la fiche, sans reconnexion.
  await banner.getByRole("button", { name: "Revenir à l'administration" }).click();
  await expect(page).toHaveURL(sheet);
  await expect(page.getByRole("region", { name: "Mode joueur" })).toHaveCount(0);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin$/);

  // Critère 5 : entrée et sortie au journal, sous le type « Mode joueur ».
  await page.goto("/admin/journal");
  await expect(page.getByText("Entrée en mode joueur").first()).toBeVisible();
  await expect(page.getByText("Sortie du mode joueur").first()).toBeVisible();
  await logout(page);
});

test("un joueur ne peut pas ouvrir le mode joueur (FR-2601)", async ({ page }) => {
  await login(page, PLAYER.pseudo, PLAYER.password);
  await page.goto("/admin/joueurs");
  await expect(page).toHaveURL(/\/acces-refuse$/);
  await expect(page.getByRole("region", { name: "Mode joueur" })).toHaveCount(0);
  await logout(page);
});
