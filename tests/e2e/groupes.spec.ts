import { expect, test, type Page } from "@playwright/test";
import { ADMIN, PLAYER, login, logout, openPlayerTab } from "./helpers";

/** Spec 019 — groupes de joueurs dans une saison (critères d'acceptation 1, 2, 4, 6 à 11). */

const flash = (page: Page) => page.locator(".alert-title").first();

test("groupes : création avec la saison, répartition, classement par groupe, visibilité, clôture (spec 019)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  page.on("dialog", (d) => d.accept());
  const slug = `groupes-${Date.now().toString(36)}`;
  await login(page, ADMIN.pseudo, ADMIN.password);

  // Critère 11 : groupes saisis dans « Nouvelle saison » ; un doublon est refusé et la saisie réaffichée.
  await page.goto("/admin/saisons/nouvelle");
  await page.getByLabel(/^Titre/).fill(`Saison à groupes ${slug}`);
  await page.getByLabel(/^Identifiant/).fill(slug);
  await page.getByRole("button", { name: "Ajouter un groupe" }).click();
  await page.getByLabel("Nom du groupe 1").fill("Mini");
  await page.getByRole("button", { name: "Ajouter un groupe" }).click();
  await page.getByLabel("Nom du groupe 2").fill("mini");
  await page.getByRole("button", { name: "Créer en brouillon" }).click();
  await expect(flash(page)).toHaveText("Le groupe « mini » est saisi deux fois.");
  await expect(page.getByLabel(/^Identifiant/)).toHaveValue(slug);
  await page.getByLabel("Nom du groupe 2").fill("Ados");
  await page.getByRole("button", { name: "Monter le groupe Ados" }).click();
  await expect(page.getByLabel("Nom du groupe 1")).toHaveValue("Ados");
  await page.getByRole("button", { name: "Créer en brouillon" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/saisons/${slug}`));

  // Critère 1 : la carte Groupes liste Ados puis Mini ; ajout d'un troisième groupe.
  const card = page.locator("#groupes");
  await expect(card.getByLabel("Nom du groupe Ados")).toHaveValue("Ados");
  await card.getByLabel("Nouveau groupe").fill("Vert");
  await card.getByRole("button", { name: "Ajouter" }).click();
  await expect(flash(page)).toHaveText("Groupe « Vert » créé.");
  const names = await card
    .getByRole("list", { name: "Groupes de la saison" })
    .getByRole("textbox")
    .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(names).toEqual(["Ados", "Mini", "Vert"]);

  // Engagement direct dans un groupe (FR-1912) : étiquette « Groupe B » → Ados ; « Groupe A » sans groupe.
  await page.goto(`/admin/saisons/${slug}/engagements?tag=Groupe%20B`);
  await page.getByLabel("Groupe des joueurs engagés").selectOption({ label: "Ados" });
  await page.getByRole("button", { name: "Engager la sélection" }).click();
  await expect(flash(page)).toContainText("engagés");
  await page.goto(`/admin/saisons/${slug}/engagements?tag=Groupe%20A`);
  await page.getByRole("button", { name: "Engager la sélection" }).click();
  await expect(page.getByRole("link", { name: /^Sans groupe · [1-9]/ })).toBeVisible();

  // Ouverture de la saison (barème dupliqué, publié en v1).
  await page.goto(`/admin/saisons/${slug}`);
  await page.getByRole("button", { name: "Ouvrir la saison" }).click();
  await expect(flash(page)).toHaveText("Saison ouverte.");

  // Critère 2 : le tableau de bord signale les engagés sans groupe ; placement en lot par étiquette.
  await page.goto("/admin");
  await expect(page.getByText(/engagés? sans groupe/)).toBeVisible();
  await page.getByRole("link", { name: "Les répartir" }).click();
  await expect(page).toHaveURL(/groupe=sans/);
  await page
    .getByRole("group", { name: "Cocher les engagés par étiquette" })
    .getByRole("link", { name: "Groupe A" })
    .click();
  await page.getByLabel("Placer dans le groupe").selectOption({ label: "Mini" });
  await page.getByRole("button", { name: "Placer dans le groupe" }).click();
  await expect(flash(page)).toContainText("placés");
  await expect(page.getByRole("link", { name: "Sans groupe · 0" })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText(/engagés? sans groupe/)).toHaveCount(0);
  await logout(page);

  // Critère 4 : le joueur (groupe Ados) voit son groupe par défaut, son rang dans le groupe, sur le classement et l'accueil.
  await login(page, PLAYER.pseudo, PLAYER.password);
  await page.goto(`/classement?saison=${slug}`);
  const chips = page.getByRole("group", { name: "Choisir le groupe" });
  await expect(chips.getByRole("link", { name: "Ados" })).toHaveAttribute("aria-current", "true");
  await expect(chips.getByRole("link")).toHaveText(["Ados", "Mini", "Général", "Équipes"]);
  await expect(page.getByText(/engagés? dans le groupe Ados/)).toBeVisible();
  // FR-1941 : classement des équipes en cours de saison, l'équipe du joueur mise en avant
  await chips.getByRole("link", { name: "Équipes" }).click();
  const teams = page.getByRole("list", { name: "Classement des équipes" });
  await expect(teams.getByRole("listitem")).toHaveCount(3);
  await expect(teams.locator('[aria-current="true"]')).toContainText("Ados");
  await expect(teams.locator('[aria-current="true"]')).toContainText("Mon équipe");
  await page.goto("/accueil");
  await expect(page.getByRole("region", { name: "Ma position" })).toContainText("groupe Ados");
  await expect(page.getByRole("region", { name: "Ma position" })).toContainText("Équipe Ados");
  await expect(page.getByRole("region", { name: "Ma position" })).toContainText("au général");
  await logout(page);

  // Critère 8 : réglage « leur groupe seulement ».
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto(`/admin/saisons/${slug}`);
  await page.getByLabel("Leur groupe seulement").check();
  await page.locator("#groupes").getByRole("button", { name: "Enregistrer" }).click();
  await expect(flash(page)).toHaveText("Visibilité des groupes enregistrée.");
  await logout(page);
  await login(page, PLAYER.pseudo, PLAYER.password);
  await page.goto(`/classement?saison=${slug}`);
  await expect(page.getByRole("group", { name: "Choisir le groupe" })).toHaveCount(0);
  await expect(page.getByText(/engagés? dans le groupe Ados/)).toBeVisible();
  // une puce interdite demandée dans l'adresse est ignorée (contrôle serveur)
  await page.goto(`/classement?saison=${slug}&groupe=general`);
  await expect(page.getByText(/engagés? dans le groupe Ados/)).toBeVisible();
  await logout(page);

  // Critère 6 : déplacement depuis la fiche joueur, tracé au journal ; critère 7 : suppression d'un groupe.
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/joueurs");
  await page
    .getByRole("link", { name: new RegExp(PLAYER.pseudo) })
    .first()
    .click();
  await openPlayerTab(page, "Saisons");
  const item = page.getByRole("listitem").filter({ hasText: `Saison à groupes ${slug}` });
  await item.getByLabel("Groupe", { exact: true }).selectOption({ label: "Vert" });
  await item.getByRole("button", { name: "Changer" }).click();
  await expect(flash(page)).toHaveText("1 joueur placé.");
  await page.goto("/admin/journal?type=Groupe");
  await expect(page.getByText("Joueurs placés dans un groupe").first()).toBeVisible();
  await page.goto(`/admin/saisons/${slug}`);
  await page.getByRole("button", { name: "Supprimer le groupe Vert" }).click();
  await expect(flash(page)).toHaveText("Groupe « Vert » supprimé : 1 joueur sans groupe.");

  // Critère 9 : saison clôturée, groupes en lecture seule.
  await page.goto(`/admin/saisons/${slug}?cloture=1`);
  await page.getByLabel(/Pour confirmer/).fill(slug);
  await page.getByRole("button", { name: "Clôturer définitivement" }).click();
  await expect(flash(page)).toHaveText("Saison clôturée.");
  await expect(page.locator("#groupes").getByLabel("Nouveau groupe")).toHaveCount(0);
  await expect(page.locator("#groupes").getByRole("button", { name: /Supprimer le groupe/ })).toHaveCount(0);
  await page.goto(`/admin/saisons/${slug}/engagements`);
  await expect(page.getByRole("button", { name: "Placer dans le groupe" })).toHaveCount(0);
  // FR-1941 : résultat final des équipes après la clôture
  await page.goto(`/classement?saison=${slug}&groupe=equipes`);
  await expect(page.getByRole("heading", { name: "Classement final des équipes" })).toBeVisible();
  expect((await page.request.get(`/api/export/equipes?saison=${slug}`)).status()).toBe(200);

  // Critère 10 : une nouvelle saison reprend les groupes (noms et ordre).
  await page.goto("/admin/saisons/nouvelle");
  await page.getByLabel("Reprendre les groupes de").selectOption(slug);
  await page.getByRole("button", { name: "Reprendre", exact: true }).click();
  await expect(page.getByLabel("Nom du groupe 1")).toHaveValue("Ados");
  await expect(page.getByLabel("Nom du groupe 2")).toHaveValue("Mini");
  await expect(page.getByLabel("Nom du groupe 3")).toHaveCount(0);
  await logout(page);
});
