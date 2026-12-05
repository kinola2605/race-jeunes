import { expect, test, type Page } from "@playwright/test";
import { ADMIN, login } from "./helpers";

/** Spec 021 — couleurs des groupes (critères d'acceptation 1 à 6). */

const flash = (page: Page) => page.locator(".alert-title").first();

test("couleurs des groupes : automatique, choix, reprise, refus hors palette, affichage (spec 021)", async ({ page }) => {
  test.setTimeout(120_000);
  const slug = `couleurs-${Date.now().toString(36)}`;
  await login(page, ADMIN.pseudo, ADMIN.password);

  // FR-2103 : couleur choisie à la création de la saison, ou automatique (celle du nom).
  await page.goto("/admin/saisons/nouvelle");
  await page.getByLabel(/^Titre/).fill(`Saison en couleurs ${slug}`);
  await page.getByLabel(/^Identifiant/).fill(slug);
  await page.getByRole("button", { name: "Ajouter un groupe" }).click();
  await page.getByLabel("Nom du groupe 1").fill("Orange");
  await page.getByRole("button", { name: "Ajouter un groupe" }).click();
  await page.getByLabel("Nom du groupe 2").fill("Compétition");
  await page.getByLabel("Couleur du groupe Compétition").selectOption({ label: "Violet" });
  await page.getByRole("button", { name: "Créer en brouillon" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/saisons/${slug}`));

  const card = page.locator("#groupes");
  const pill = (name: string) => card.locator(".group-pill", { hasText: name }).first();
  await expect(pill("Orange")).toHaveAttribute("data-color", "orange");
  await expect(pill("Compétition")).toHaveAttribute("data-color", "violet");

  // Critère 1 : « Automatique » sans couleur dans le nom → première couleur libre (Jaune).
  await card.getByLabel("Nouveau groupe").fill("Loisir");
  await card.getByRole("button", { name: "Ajouter" }).click();
  await expect(flash(page)).toHaveText("Groupe « Loisir » créé.");
  await expect(pill("Loisir")).toHaveAttribute("data-color", "jaune");

  // Critère 2 : changement de couleur, tracé au journal.
  await card.getByLabel("Couleur du groupe Loisir").selectOption({ label: "Bleu" });
  await card.getByRole("button", { name: "Modifier le groupe Loisir" }).click();
  await expect(flash(page)).toHaveText("Couleur du groupe « Loisir » modifiée.");
  await expect(pill("Loisir")).toHaveAttribute("data-color", "bleu");
  await page.goto("/admin/journal");
  await expect(page.getByText("Couleur du groupe modifiée").first()).toBeVisible();

  // Critère 6 : une valeur hors palette est refusée par le serveur.
  await page.goto(`/admin/saisons/${slug}`);
  await card.getByLabel("Couleur du groupe Loisir").evaluate((el) => {
    const opt = document.createElement("option");
    opt.value = "#ff0000";
    el.appendChild(opt);
    (el as HTMLSelectElement).value = "#ff0000";
  });
  await card.getByRole("button", { name: "Modifier le groupe Loisir" }).click();
  await expect(flash(page)).toContainText("Couleur inconnue");
  await expect(pill("Loisir")).toHaveAttribute("data-color", "bleu");

  // Critère 4 : la reprise des groupes d'une saison reprend leurs couleurs.
  await page.goto("/admin/saisons/nouvelle");
  await page.getByLabel("Reprendre les groupes de").selectOption({ value: slug });
  await page.getByRole("button", { name: "Reprendre" }).click();
  await expect(page.getByLabel("Couleur du groupe Orange")).toHaveValue("orange");
  await expect(page.getByLabel("Couleur du groupe Compétition")).toHaveValue("violet");
  await expect(page.getByLabel("Couleur du groupe Loisir")).toHaveValue("bleu");

  // Critère 3 : pastilles au classement (puces, général, équipes) de la saison de démonstration.
  await page.goto("/classement?saison=race-jeunes-2025-26&groupe=general");
  const chips = page.getByRole("group", { name: "Choisir le groupe" });
  await expect(chips.locator(".group-dot[data-color]").first()).toBeVisible();
  await expect(page.locator(".rank-row .group-pill, .table .group-pill").first()).toBeVisible();
  await chips.getByRole("link", { name: "Équipes" }).click();
  await expect(page.getByRole("list", { name: /Classement (final )?des équipes/ }).locator(".group-pill[data-color]").first()).toBeVisible();
});
