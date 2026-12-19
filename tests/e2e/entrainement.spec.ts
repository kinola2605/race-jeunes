import { expect, test, type Page } from "@playwright/test";
import { ADMIN, fillScore, login, logout, uniquePseudo } from "./helpers";

const SEASON = "Race jeunes 2026-2027";

async function createPlayer(page: Page, pseudo: string) {
  await page.goto("/admin/joueurs/nouveau");
  await page.getByLabel(/^Pseudo/).fill(pseudo);
  await page.getByLabel(/Classement FFT/).selectOption("30/2");
  await page.getByLabel("Engager dans une saison").selectOption({ label: SEASON });
  await page.getByRole("button", { name: "Créer le compte" }).click();
  await expect(page.getByText(`Compte créé : ${pseudo}`)).toBeVisible();
}

/** Saisie admin d'une victoire contre un extérieur 30 (perf +2 : 30 pts en compétition au barème de démonstration). */
async function enterWin(page: Page, pseudo: string, type: "Compétition" | "Match libre" | "Entraînement", playedOn: string, validateNow = true) {
  await page.goto("/admin/matchs/nouveau");
  await page.getByRole("group", { name: "Type de match" }).getByRole("button", { name: type }).click();
  await page.getByLabel("Joueur", { exact: true }).selectOption({ label: `${pseudo} (30/2)` });
  await page.getByRole("button", { name: "Extérieur" }).click();
  await page.getByLabel("Libellé de l'adversaire").fill("Copain du cours");
  await page.getByLabel("Classement de l'adversaire").selectOption("30");
  await page.getByLabel("Date du match").fill(playedOn);
  await fillScore(page);
  if (!validateNow) await page.getByLabel("Valider immédiatement").uncheck();
  await page.getByRole("button", { name: "Enregistrer le match" }).click();
  await expect(page.getByText("Match enregistré.")).toBeVisible();
}

/** Lundi de la semaine précédente (« AAAA-MM-JJ »), pour que trois matchs tiennent dans une semaine passée. */
function lastWeek(offset: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - 7 + offset);
  return d.toISOString().slice(0, 10);
}

test("entraînement : pondéré à 50 %, plafond de 2 par semaine, pas de tournoi ni de forfait (spec 027)", async ({ page }) => {
  const pseudo = uniquePseudo("Entrai");
  await login(page, ADMIN.pseudo, ADMIN.password);
  await createPlayer(page, pseudo);

  // FR-2701, § 6 : en entraînement, ni case « tournoi » ni forfait ; le barème est rappelé
  await page.goto("/admin/matchs/nouveau");
  await expect(page.getByLabel("Match joué en tournoi")).toBeVisible();
  await page.getByRole("group", { name: "Type de match" }).getByRole("button", { name: "Entraînement" }).click();
  await expect(page.getByLabel("Match joué en tournoi")).toBeHidden();
  await expect(page.getByRole("radiogroup", { name: "Déroulé du match" }).getByText("Forfait", { exact: true })).toHaveCount(0);
  await expect(page.getByText("50 % des points d'un match de compétition · 2 par semaine au plus.")).toBeVisible();

  // critère 1 et 3 : 30 pts en compétition → 15 en entraînement ; le 3e de la semaine est à 0
  await enterWin(page, pseudo, "Entraînement", lastWeek(0));
  await enterWin(page, pseudo, "Entraînement", lastWeek(1));
  await enterWin(page, pseudo, "Entraînement", lastWeek(2));
  // critère 2 : un match libre à 100 % vaut une compétition
  await enterWin(page, pseudo, "Match libre", lastWeek(3));

  // FR-2708 : filtre par type dans les matchs validés
  await page.goto(`/admin/matchs?vue=valides&f.joueur=${pseudo}&f.nature=TRAINING`);
  await expect(page.locator(".mcard")).toHaveCount(3);
  await expect(page.locator(".mcard").first()).toContainText("Entraînement");

  await page.goto("/classement");
  await page.getByRole("link", { name: `Détail — ${pseudo}` }).locator("visible=true").click();
  const detail = page.getByRole("region", { name: new RegExp(`Détail du calcul — ${pseudo}`) });
  // 15 + 15 + 0 + 30
  await expect(detail.locator(".calc-total")).toContainText("60");
  await logout(page);
});

test("type de match : l'admin corrige le type d'un match en attente (spec 027, FR-2711)", async ({ page }) => {
  const pseudo = uniquePseudo("Libre");
  await login(page, ADMIN.pseudo, ADMIN.password);
  await createPlayer(page, pseudo);
  await enterWin(page, pseudo, "Compétition", lastWeek(0), false);

  await page.goto(`/admin/matchs?f.joueur=${pseudo}`);
  const card = page.locator(".mcard").filter({ hasText: pseudo });
  await card.getByRole("group", { name: /Type du match/ }).getByRole("button", { name: "Match libre" }).click();
  await expect(page.getByText("Type du match corrigé.")).toBeVisible();
  await expect(page.locator(".mcard").filter({ hasText: pseudo })).toContainText("Match libre");

  await page.goto("/admin/journal?q=" + pseudo);
  await expect(page.getByText("Type de match corrigé").first()).toBeVisible();
  await logout(page);
});

test("barème : réglage des matchs libres et de l'entraînement, simulateur (spec 027)", async ({ page }) => {
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/saisons/race-jeunes-2026-27/bareme");
  await page.getByRole("tab", { name: "Paramètres" }).click();
  await expect(page.getByRole("heading", { name: "Matchs libres et entraînement" })).toBeVisible();
  await expect(page.getByLabel("Entraînement (% des points)")).toHaveValue("50");
  await expect(page.getByLabel("Entraînements comptés par semaine (vide = sans plafond)")).toHaveValue("2");

  await page.getByRole("tab", { name: "Simulateur" }).click();
  await page.getByLabel("Classement de l'adversaire").selectOption("30");
  await page.getByLabel("Type de match").selectOption("TRAINING");
  await expect(page.getByText("Entraînement : 30 × 50 %")).toBeVisible();
  await logout(page);
});
