import { expect, test, type Page } from "@playwright/test";
import { ADMIN, PLAYER, fillScore, login, logout } from "./helpers";

/** Spec 024 — validation automatique des matchs, réglable par saison (critères d'acceptation 1 à 6). */

const flash = (page: Page) => page.locator(".alert-title").first();
const OTHER = { pseudo: "Revers2Feu", password: PLAYER.password };
const THIRD = { pseudo: "PetitPont", password: PLAYER.password };

/** Déclaration d'une victoire par le joueur connecté, contre un joueur du club ou un extérieur. */
async function declare(page: Page, seasonTitle: string, opponent: string | null) {
  await page.goto("/matchs/nouveau");
  const season = page.getByLabel("Saison", { exact: true });
  if (await season.count()) await season.selectOption({ label: seasonTitle });
  if (opponent) {
    await page.getByLabel("Rechercher un engagé").fill(opponent);
    await page.getByRole("radio", { name: new RegExp(opponent) }).check();
  } else {
    await page.getByRole("button", { name: "Extérieur" }).click();
    await page.getByLabel("Libellé de l'adversaire").fill("Tableau Tilleuls 13 ans");
    await page.getByLabel("Classement de l'adversaire").selectOption("30/2");
  }
  await fillScore(page);
  await page.getByRole("button", { name: "Envoyer le match" }).click();
}

test("validation automatique : réglage, garde-fous, confirmation de l'adversaire, contrôle de l'admin (spec 024)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  page.on("dialog", (d) => d.accept());
  const slug = `auto-${Date.now().toString(36)}`;
  const title = `Saison auto ${slug}`;

  // Saison de test : barème dupliqué, validation manuelle par défaut, joueurs « Groupe B » engagés, ouverte.
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/saisons/nouvelle");
  await page.getByLabel(/^Titre/).fill(title);
  await page.getByLabel(/^Identifiant/).fill(slug);
  await expect(page.getByRole("radio", { name: /^Manuelle/ })).toBeChecked();
  await page.getByRole("button", { name: "Créer en brouillon" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/saisons/${slug}`));
  await page.goto(`/admin/saisons/${slug}/engagements?tag=Groupe%20B`);
  await page.getByRole("button", { name: "Engager la sélection" }).click();
  await expect(flash(page)).toContainText("engagés");
  await page.goto(`/admin/saisons/${slug}`);
  await page.getByRole("button", { name: "Ouvrir la saison" }).click();
  await expect(flash(page)).toHaveText("Saison ouverte.");
  await logout(page);

  // Critère 6 : en validation manuelle, rien ne change.
  await login(page, PLAYER.pseudo, PLAYER.password);
  await declare(page, title, null);
  await expect(page.getByText("Match envoyé : il comptera après validation par le club.")).toBeVisible();
  await logout(page);

  // Critère 4 : passer en automatique (avec confirmation par l'adversaire) ne valide pas la file.
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto(`/admin/saisons/${slug}`);
  const card = page.locator("#validation");
  await card.getByRole("radio", { name: /^Automatique/ }).check();
  await card.getByRole("checkbox", { name: /Confirmation par l'adversaire/ }).check();
  await card.getByRole("button", { name: "Enregistrer" }).click();
  await expect(flash(page)).toHaveText("Validation automatique activée · Confirmation par l'adversaire activée.");
  await expect(page.locator("#validation").getByText("1 match en attente")).toBeVisible();
  await expect(page.getByRole("button", { name: "Valider le match en attente" })).toBeVisible();
  await page.goto("/admin/journal?type=Saison");
  await expect(page.getByText("Validation automatique activée").first()).toBeVisible();
  await logout(page);

  // Critère 1 : victoire contre un extérieur validée à l'enregistrement (FR-2403).
  await login(page, PLAYER.pseudo, PLAYER.password);
  await declare(page, title, null);
  await expect(flash(page)).toHaveText("Match enregistré : il compte déjà au classement.");
  // Critère 3 : contre un joueur du club, le match attend l'adversaire.
  await declare(page, title, OTHER.pseudo);
  await expect(flash(page)).toHaveText("Match envoyé : il comptera dès que votre adversaire l'aura confirmé depuis son accueil.");
  // Critère 2 : même paire, même date : doublon probable, en attente.
  await declare(page, title, OTHER.pseudo);
  await expect(flash(page)).toHaveText("Match envoyé : il comptera après validation par le club.");
  await declare(page, title, THIRD.pseudo);
  await expect(flash(page)).toContainText("dès que votre adversaire");
  await logout(page);

  // Critère 3 : l'adversaire confirme depuis son accueil ; le doublon ne lui est pas proposé.
  await login(page, OTHER.pseudo, OTHER.password);
  await page.goto("/accueil");
  // (seuls les matchs de la saison du test : une autre saison ouverte peut avoir les siens)
  const toConfirm = page.getByRole("region", { name: "À confirmer" }).getByRole("listitem").filter({ hasText: title });
  await expect(toConfirm).toHaveCount(1);
  await expect(toConfirm).toContainText(`Défaite contre ${PLAYER.pseudo}`);
  await toConfirm.getByRole("button", { name: `Confirmer le match contre ${PLAYER.pseudo}` }).click();
  await expect(flash(page)).toHaveText("Match confirmé : il compte au classement.");
  await expect(page.getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
  await logout(page);

  // FR-2405 : désaccord de l'adversaire, renvoyé dans la file de l'admin.
  await login(page, THIRD.pseudo, THIRD.password);
  await page.goto("/accueil");
  await page
    .getByRole("listitem")
    .filter({ hasText: title })
    .getByRole("button", { name: `Ce n'est pas le bon score : match contre ${PLAYER.pseudo}` })
    .click();
  await expect(flash(page)).toHaveText("Désaccord transmis au club : il vérifiera le match.");
  await logout(page);

  // FR-2402 : motifs affichés à l'admin dans la file.
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto(`/admin/matchs?f.saison=${slug}`);
  await expect(page.getByRole("listitem").filter({ hasText: `${PLAYER.pseudo} vs ${THIRD.pseudo}` })).toContainText(
    "Score contesté par l'adversaire",
  );
  await expect(page.getByRole("listitem").filter({ hasText: `${PLAYER.pseudo} vs ${OTHER.pseudo}` })).toContainText("Doublon probable");

  // FR-2408 : le tableau de bord compte les matchs validés automatiquement (extérieur + confirmé).
  await page.goto("/admin");
  await expect(page.getByText("2 matchs validés automatiquement depuis votre dernier contrôle")).toBeVisible();
  await page.getByRole("link", { name: "Les contrôler" }).click();
  await expect(page).toHaveURL(/vue=valides/);
  const auto = page.locator("li.mcard").filter({ hasText: "Validé automatiquement" });
  await expect(auto).toHaveCount(2);

  // Critère 5 : l'admin annule un match validé automatiquement ; points retirés, annulation tracée.
  await auto.filter({ hasText: "Ext. · Tableau Tilleuls" }).getByRole("button", { name: "Annuler" }).click();
  await expect(flash(page)).toHaveText("Match annulé.");
  await expect(page.locator("li.mcard").filter({ hasText: "Validé automatiquement" })).toHaveCount(1);
  await page.goto("/admin");
  await expect(page.getByText("1 match validé automatiquement depuis votre dernier contrôle")).toBeVisible();
  await page.getByRole("button", { name: "Marquer comme vus" }).click();
  await expect(page.getByText("0 match validé automatiquement depuis votre dernier contrôle")).toBeVisible();

  // FR-2407 : le journal porte la validation automatique, par le système.
  await page.goto("/admin/journal?type=Match");
  await expect(page.getByText("Match validé automatiquement").first()).toBeVisible();
  await expect(page.getByText("Match confirmé par l'adversaire").first()).toBeVisible();
  await expect(page.getByText("Score contesté par l'adversaire").first()).toBeVisible();

  // Critère 4 (suite) : le lot ne prend que la file ordinaire (le match d'avant l'activation).
  await page.goto(`/admin/saisons/${slug}`);
  await expect(page.locator("#validation").getByText("3 matchs en attente")).toBeVisible();
  await page.getByRole("button", { name: "Valider le match en attente" }).click();
  await expect(flash(page)).toHaveText("Match validé.");
  await expect(page.locator("#validation").getByText("2 matchs en attente")).toBeVisible();
  await expect(page.getByRole("button", { name: /Valider (le|les \d+) matchs? en attente/ })).toHaveCount(0);

  // C-2404 : saison clôturée, réglage en lecture seule (et la saison de test ne gêne pas les autres tests).
  await page.goto(`/admin/saisons/${slug}?cloture=1`);
  await page.getByLabel(/Pour confirmer/).fill(slug);
  await page.getByRole("button", { name: "Clôturer définitivement" }).click();
  await expect(flash(page)).toHaveText("Saison clôturée.");
  await expect(page.locator("#validation").getByText("réglage en lecture seule")).toBeVisible();
  await expect(page.locator("#validation").getByRole("button", { name: "Enregistrer" })).toHaveCount(0);
});
