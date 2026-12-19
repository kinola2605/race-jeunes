import { expect, test, type Page } from "@playwright/test";
import { ADMIN, PLAYER, login, logout } from "./helpers";

/** Spec 023 — classement par catégorie (critères d'acceptation 1 à 4, cas limites du modèle). */

const flash = (page: Page) => page.locator(".alert-title").first();

test("catégories : modèle à la création, libellé « Catégorie », classement, accueil, export (spec 023)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const slug = `categories-${Date.now().toString(36)}`;
  await login(page, ADMIN.pseudo, ADMIN.password);

  // Critère 1 et cas limite : le modèle s'ajoute aux lignes saisies, sans doublon, et reste modifiable.
  await page.goto("/admin/saisons/nouvelle");
  await page.getByLabel(/^Titre/).fill(`Saison par catégories ${slug}`);
  await page.getByLabel(/^Identifiant/).fill(slug);
  await page.getByRole("button", { name: "Ajouter un groupe" }).click();
  await page.getByLabel("Nom du groupe 1").fill("u12");
  await page.getByRole("button", { name: "Modèle « Catégories jeunes »" }).click();
  const rows = page.getByRole("list", { name: "Groupes de la saison" }).getByRole("textbox");
  await expect(rows).toHaveCount(6);
  expect(await rows.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toEqual([
    "u12",
    "U8",
    "U10",
    "U14",
    "U16",
    "U18",
  ]);
  await expect(page.getByLabel("Catégorie", { exact: true })).toBeChecked();
  await page.getByLabel("Nom du groupe 1").fill("U12");
  await page.getByRole("button", { name: "Retirer le groupe U18" }).click();
  await page.getByRole("button", { name: "Créer en brouillon" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/saisons/${slug}`));

  // La carte s'intitule « Catégories » ; le modèle complète la saison existante avec ce qui manque (U18).
  const card = page.locator("#groupes");
  await expect(card.getByRole("heading", { name: "Catégories" })).toBeVisible();
  await card.getByRole("button", { name: "Ajouter les catégories jeunes" }).click();
  await expect(flash(page)).toHaveText("Catégories ajoutées : U18.");
  await expect(card.getByRole("button", { name: "Ajouter les catégories jeunes" })).toHaveCount(0);

  // Engagement direct en U12 (étiquette « Groupe B », dont le joueur de démonstration), puis ouverture.
  await page.goto(`/admin/saisons/${slug}/engagements?tag=Groupe%20B`);
  await page.getByLabel("Catégorie des joueurs engagés").selectOption({ label: "U12" });
  await page.getByRole("button", { name: "Engager la sélection" }).click();
  await expect(flash(page)).toContainText("engagés");
  await expect(page.getByRole("group", { name: "Filtrer les engagés par catégorie" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sans catégorie · 0" })).toBeVisible();
  await page.goto(`/admin/saisons/${slug}`);
  await page.getByRole("button", { name: "Ouvrir la saison" }).click();
  await expect(flash(page)).toHaveText("Saison ouverte.");

  // Critère 3 : colonnes « categorie » et « rang_categorie » dans l'export du classement.
  const csv = await (await page.request.get(`/api/export/classement?saison=${slug}`)).text();
  expect(csv.split(/\r?\n/)[0]).toContain("categorie;rang_categorie");
  await logout(page);

  // Critère 2 : le joueur voit la rangée « Catégorie » et sa catégorie en premier.
  await login(page, PLAYER.pseudo, PLAYER.password);
  await page.goto(`/classement?saison=${slug}`);
  const chips = page.getByRole("group", { name: "Choisir la catégorie" });
  await expect(chips).toContainText("Catégorie");
  await expect(chips.getByRole("link", { name: "U12" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByText(/engagés? dans la catégorie U12/)).toBeVisible();
  // Critère 3 : l'accueil parle de la catégorie
  await page.goto("/accueil");
  await expect(page.getByRole("region", { name: "Ma position" })).toContainText("Rang · catégorie U12");
  await page.goto("/saisons");
  await expect(page.getByRole("article").filter({ hasText: slug })).toContainText("Rang dans la catégorie");
  await logout(page);

  // FR-2323 : retour à « Groupe », tracé au journal ; critère 4 : l'affichage redevient celui d'aujourd'hui.
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto(`/admin/saisons/${slug}`);
  await card.getByLabel("Groupe", { exact: true }).check();
  await card.getByRole("button", { name: "Enregistrer" }).click();
  await expect(flash(page)).toHaveText("Réglages enregistrés : les groupes s'appellent « Groupe ».");
  await expect(card.getByRole("heading", { name: "Groupes" })).toBeVisible();
  await page.goto("/admin/journal?type=Groupe");
  await expect(page.getByText("Libellé des groupes modifié").first()).toBeVisible();
  await page.goto(`/classement?saison=${slug}`);
  await expect(page.getByRole("group", { name: "Choisir le groupe" })).toBeVisible();
  const csv2 = await (await page.request.get(`/api/export/classement?saison=${slug}`)).text();
  expect(csv2.split(/\r?\n/)[0]).toContain("groupe;rang_groupe");

  // Remise en ordre : la saison est clôturée pour ne pas devenir la saison par défaut des autres tests.
  await page.goto(`/admin/saisons/${slug}?cloture=1`);
  await page.getByLabel(/Pour confirmer/).fill(slug);
  await page.getByRole("button", { name: "Clôturer définitivement" }).click();
  await expect(flash(page)).toHaveText("Saison clôturée.");
  // Saison clôturée : le libellé n'est plus modifiable (FR-2323)
  await expect(card.getByLabel("Catégorie (U12, U14…)")).toHaveCount(0);
  await expect(card).toContainText("Les groupes s'appellent : Groupe.");
});
