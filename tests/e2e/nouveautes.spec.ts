import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { PLAYER, login } from "./helpers";

const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

test("page « Nouveautés » : version installée dépliée, sans mention technique (spec 018)", async ({ page }) => {
  await login(page, PLAYER.pseudo, PLAYER.password);
  await page.goto("/compte");
  await page.getByRole("link", { name: /Nouveautés/ }).first().click();
  await expect(page).toHaveURL(/\/nouveautes$/);
  await expect(page.getByRole("heading", { level: 1, name: `Version ${version}` })).toBeVisible();
  const current = page.getByRole("region", { name: `Contenu de la version ${version}` });
  await expect(current.getByRole("heading", { level: 2 }).first()).toBeVisible();
  for (const hidden of ["spec 018", "Aucune migration", "Technique"]) await expect(current).not.toContainText(hidden);

  // historique replié ; la 1.14.1 contient la correction du bouton « Terminer »
  const older = page.locator("details").filter({ hasText: "Version 1.14.1" });
  await expect(older).not.toHaveAttribute("open", "");
  await older.locator("summary").click();
  await expect(older).toContainText("Terminer");
});

test("repère de nouveauté : affiché après une mise à jour, retiré à l'ouverture de la page (FR-1826)", async ({ page }) => {
  await login(page, PLAYER.pseudo, PLAYER.password);
  // premier passage sur l'appareil : pas de repère
  await page.goto("/compte");
  await expect(page.locator(".news-dot")).toHaveCount(0);
  // une version plus ancienne a été vue : le repère apparaît
  await page.evaluate(() => localStorage.setItem("race:nouveautes-vue", "1.0.0"));
  await page.reload();
  await expect(page.locator(".news-dot").first()).toBeAttached();
  await page.goto("/nouveautes");
  await page.goto("/compte");
  await expect(page.locator(".news-dot")).toHaveCount(0);
});

test("sans session, /nouveautes renvoie vers la connexion", async ({ page }) => {
  await page.goto("/nouveautes");
  await expect(page).toHaveURL(/\/connexion$/);
});
