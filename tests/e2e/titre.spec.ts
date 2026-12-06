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

interface Final {
  pseudo: string;
  tournament: string;
  /** adversaire du club ; sinon adversaire extérieur */
  opponent?: string;
  result?: "WIN" | "LOSS";
  walkover?: boolean;
  validate?: boolean;
  final?: boolean;
}

/** Saisie admin d'un match de tournoi, marqué « Finale » par défaut (spec 022). */
async function enterFinal(page: Page, f: Final) {
  await page.goto("/admin/matchs/nouveau");
  await page.getByLabel("Joueur", { exact: true }).selectOption({ label: `${f.pseudo} (30/2)` });
  if (f.opponent) {
    await page.getByRole("radio", { name: new RegExp(f.opponent) }).check();
  } else {
    await page.getByRole("button", { name: "Extérieur" }).click();
    await page.getByLabel("Libellé de l'adversaire").fill("Tableau 13 ans");
    await page.getByLabel("Classement de l'adversaire").selectOption("30/2");
  }
  // le bouton radio est masqué derrière son libellé : on clique le libellé
  if (f.result === "LOSS") await page.locator("label").filter({ has: page.locator('input[name="result"][value="LOSS"]') }).click();
  if (f.walkover) await page.getByRole("radiogroup", { name: "Type de match" }).getByText("Forfait", { exact: true }).click();
  else await fillScore(page, f.result === "LOSS" ? [[4, 6], [3, 6]] : [[6, 4], [6, 3]]);
  // FR-2200 : la case n'apparaît qu'avec « Match joué en tournoi »
  await expect(page.getByLabel("C'était la finale")).toHaveCount(0);
  await page.getByLabel("Match joué en tournoi").check();
  await page.getByLabel("Nom du tournoi").fill(f.tournament);
  if (f.final !== false) await page.getByLabel("C'était la finale").check();
  if (f.validate === false) await page.getByLabel("Valider immédiatement").uncheck();
  await page.getByRole("button", { name: "Enregistrer le match" }).click();
  await expect(page.getByText("Match enregistré.")).toBeVisible();
}

async function detailOf(page: Page, pseudo: string) {
  await page.goto("/classement");
  await page.getByRole("link", { name: `Détail — ${pseudo}` }).locator("visible=true").click();
  return page.getByRole("region", { name: new RegExp(`Détail du calcul — ${pseudo}`) });
}

test("bonus titre : titre, finaliste, forfaits et finale en double (spec 022, critères 1 à 4)", async ({ page }) => {
  test.setTimeout(120_000); // huit saisies de match
  const champion = uniquePseudo("Titre");
  const finalist = uniquePseudo("Finale");
  const tilleuls = `TMC des Tilleuls ${champion}`;
  const erables = `Open des Érables ${champion}`;

  await login(page, ADMIN.pseudo, ADMIN.password);
  await createPlayer(page, champion);
  await createPlayer(page, finalist);

  // Barème de démonstration 2026 : titre 50 pts, finale perdue 20 pts.
  // Critères 1 et 2 : finale entre deux joueurs du club, gagnée par le premier.
  await enterFinal(page, { pseudo: champion, opponent: finalist, tournament: tilleuls });
  // Critère 3 : finale gagnée par forfait = titre ; finale perdue par forfait = pas de bonus de finaliste.
  await enterFinal(page, { pseudo: finalist, tournament: erables, walkover: true });
  await enterFinal(page, { pseudo: champion, tournament: erables, walkover: true, result: "LOSS" });

  let detail = await detailOf(page, champion);
  await expect(detail.locator(".calc-row").filter({ hasText: `Titre — ${tilleuls}` })).toContainText("50");
  await expect(detail).not.toContainText(`Finale — ${erables}`);
  detail = await detailOf(page, finalist);
  await expect(detail.locator(".calc-row").filter({ hasText: `Finale — ${tilleuls}` })).toContainText("20");
  await expect(detail.locator(".calc-row").filter({ hasText: `Titre — ${erables}` })).toContainText("50");

  // Critère 4 : une deuxième finale au même tournoi ne rapporte pas un second titre, l'admin est alerté.
  await enterFinal(page, { pseudo: champion, tournament: tilleuls.toUpperCase() });
  detail = await detailOf(page, champion);
  await expect(detail.locator(".calc-row").filter({ hasText: "Titre —" })).toHaveCount(1);
  await page.goto("/admin");
  await expect(page.getByText(new RegExp(`${champion} a 2 matchs « Finale »`))).toBeVisible();

  // FR-2206 : mention « Finale » dans la liste des matchs validés
  await page.goto(`/admin/matchs?vue=valides&f.tournoi=${encodeURIComponent(tilleuls)}`);
  await expect(page.getByText("Finale", { exact: true }).first()).toBeVisible();
  await logout(page);
});

test("bonus titre : case « Finale » corrigée avant validation, refus sans tournoi (spec 022, critère 6, FR-2209)", async ({ page }) => {
  const pseudo = uniquePseudo("Charme");
  const tournament = `Tournoi des Charmes ${pseudo}`;
  await login(page, ADMIN.pseudo, ADMIN.password);
  await createPlayer(page, pseudo);

  // Critère 6 : le serveur refuse une finale sans nom de tournoi, même si le formulaire est contourné.
  await page.goto("/admin/matchs/nouveau");
  await page.getByLabel("Joueur", { exact: true }).selectOption({ label: `${pseudo} (30/2)` });
  await page.getByRole("button", { name: "Extérieur" }).click();
  await page.getByLabel("Libellé de l'adversaire").fill("Tableau 13 ans");
  await fillScore(page);
  await page.getByLabel("Match joué en tournoi").check();
  await page.getByLabel("C'était la finale").check();
  await page.getByLabel("Nom du tournoi").evaluate((el) => el.removeAttribute("required"));
  await page.getByRole("button", { name: "Enregistrer le match" }).click();
  await expect(page.getByText("Une finale appartient à un tournoi : indiquez son nom.")).toBeVisible();

  // FR-2209 : un match de tournoi en attente se marque comme finale depuis la file de validation.
  await enterFinal(page, { pseudo, tournament, final: false, validate: false });
  await page.goto(`/admin/matchs?f.joueur=${pseudo}`);
  await page.getByRole("button", { name: new RegExp(`Marquer finale : ${pseudo}`) }).click();
  await expect(page.getByText("Match marqué comme finale.")).toBeVisible();
  const card = page.locator(".mcard").filter({ hasText: tournament });
  await expect(card).toContainText("Finale");
  await page.goto("/admin/journal");
  await expect(page.getByText("Finale corrigée").first()).toBeVisible();
  await logout(page);
});

test("bonus titre : réglage dans le barème (spec 022, FR-2201)", async ({ page }) => {
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/saisons/race-jeunes-2026-27/bareme");
  await page.getByRole("tab", { name: "Paramètres" }).click();
  await expect(page.getByRole("heading", { name: "Bonus titre" })).toBeVisible();
  await expect(page.getByLabel("Points pour un titre")).toHaveValue("50");
  await expect(page.getByLabel("Points pour une finale perdue")).toHaveValue("20");
  await page.getByRole("tab", { name: "Simulateur" }).click();
  await expect(page.getByText("+ bonus titre : Titre : 50 pts · finale perdue : 20 pts.")).toBeVisible();
  await logout(page);
});
