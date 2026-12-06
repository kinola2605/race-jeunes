import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { ADMIN, PLAYER, login } from "./helpers";

/**
 * Spec 020 — filtres par colonne, tris et pagination des tableaux.
 * Données : le seul jeu de démonstration (npm run db:seed) ; les matchs « Validés » de l'admin (plus de 25)
 * servent de longue liste paginée.
 */

/** Écran d'ordinateur : les tableaux (et leur ligne de filtres) sont masqués sur téléphone. */
const DESKTOP = { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false } as const;

const summary = (page: Page) => page.locator("p.list-count").first();
const pager = (page: Page) => page.getByRole("navigation", { name: "Pagination" }).first();
const cards = (page: Page) => page.locator("ul.mcards > li");
const tableRows = (page: Page) => page.getByRole("table").first().locator("tbody tr");

/** Nombre total annoncé par la pagination « 1–25 sur N ». */
async function pagerTotal(page: Page): Promise<number> {
  const text = (await pager(page).locator(".pager-info").textContent()) ?? "";
  return Number(/sur (\d+)/.exec(text)?.[1] ?? NaN);
}

/** Valeurs numériques d'une colonne d'un tableau, repérée par le libellé de son en-tête. */
async function columnNumbers(page: Page, label: string): Promise<number[]> {
  return tableRows(page).evaluateAll(
    (trs, l) =>
      trs.map((tr) => {
        const ths = [...tr.closest("table")!.querySelectorAll("thead tr:first-child th")];
        const i = ths.findIndex((th) => th.textContent?.includes(l));
        return Number(tr.children[i]?.textContent?.trim() || NaN);
      }),
    label,
  );
}

test.describe("sur ordinateur", () => {
  test.use(DESKTOP);

  test("matchs validés : pagination, page hors bornes, filtre qui ramène en page 1 (critères 1, 5, 6)", async ({
    page,
  }) => {
    await login(page, ADMIN.pseudo, ADMIN.password);
    await page.goto("/admin/matchs?vue=valides");
    await expect(pager(page).locator(".pager-info")).toHaveText(/^1–25 sur \d+$/);
    const total = await pagerTotal(page);
    expect(total).toBeGreaterThan(25);
    const pages = Math.ceil(total / 25);
    await expect(cards(page)).toHaveCount(25);

    // ?page=99 : la dernière page est affichée
    await page.goto("/admin/matchs?vue=valides&page=99");
    await expect(pager(page).getByRole("link", { name: `Page ${pages}` })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(pager(page).locator(".pager-info")).toHaveText(
      `${(pages - 1) * 25 + 1}–${total} sur ${total}`,
    );

    // depuis la dernière page, un filtre ramène en page 1
    const panel = page.locator("details.list-panel");
    await panel.locator("summary").click();
    await panel.getByLabel("Joueur").fill(PLAYER.pseudo);
    await panel.getByRole("button", { name: "Appliquer" }).click();
    await expect(page).toHaveURL(/f\.joueur=AceDuMatin/);
    await expect(page).not.toHaveURL(/page=/);
    await expect(summary(page)).toContainText(`sur ${total}`);
    await expect(cards(page).first()).toContainText(PLAYER.pseudo);
    for (const card of await cards(page).all()) await expect(card).toContainText(PLAYER.pseudo);
    await expect(page.getByRole("list", { name: "Filtres actifs" })).toContainText(
      "Joueur : contient « AceDuMatin »",
    );
    await expect(panel.locator("summary")).toHaveText("Filtrer et trier (1)");
  });

  test("joueurs : tri par en-tête, filtres combinés et adresse partageable (critères 2, 3)", async ({
    page,
    context,
  }) => {
    await login(page, ADMIN.pseudo, ADMIN.password);
    await page.goto("/admin/joueurs");
    const header = page.getByRole("columnheader", { name: /^Saisons/ });
    await header.getByRole("link").click();
    await expect(header).toHaveAttribute("aria-sort", "descending");
    await expect(page).toHaveURL(/tri=-saisons/);
    await header.getByRole("link").click();
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    await expect(page).toHaveURL(/tri=saisons(&|#|$)/);
    const counts = await columnNumbers(page, "Saisons");
    expect(counts.length).toBeGreaterThan(1);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));

    // deux filtres : texte (appliqué pendant la frappe) et plage
    await page.getByRole("searchbox", { name: "Filtrer la colonne Pseudo" }).fill("a");
    await expect(page).toHaveURL(/f\.pseudo=a/);
    await page.getByRole("spinbutton", { name: "Saisons : minimum" }).fill("1");
    await expect(page).toHaveURL(/f\.saisons\.min=1/);
    const chips = page
      .getByRole("list", { name: "Filtres actifs" })
      .getByRole("link", { name: /^Retirer le filtre/ });
    await expect(chips).toHaveCount(2);
    for (const n of await columnNumbers(page, "Saisons")) expect(n).toBeGreaterThanOrEqual(1);
    const text = await summary(page).textContent();

    // la même adresse dans un autre onglet donne la même liste
    const other = await context.newPage();
    await other.goto(page.url());
    await expect(summary(other)).toHaveText(text ?? "");
    await expect(other.getByRole("columnheader", { name: /^Saisons/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await expect(other.getByRole("searchbox", { name: "Filtrer la colonne Pseudo" })).toHaveValue("a");
    await other.close();

    // retirer une puce n'enlève que ce filtre
    await chips.filter({ hasText: "Pseudo" }).click();
    await expect(page).not.toHaveURL(/f\.pseudo/);
    await expect(page).toHaveURL(/f\.saisons\.min=1/);
  });

  test("journal : export CSV de toutes les entrées filtrées (critère 10)", async ({ page }) => {
    await login(page, ADMIN.pseudo, ADMIN.password);
    await page.goto("/admin/journal?f.type=Saison");
    await expect(page.getByRole("list", { name: "Filtres actifs" })).toContainText("Type");
    const shown = Number((await summary(page).locator("strong").textContent()) ?? NaN);
    expect(shown).toBeGreaterThan(0);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Exporter les entrées filtrées (CSV)" }).click(),
    ]);
    expect(download.suggestedFilename()).toBe("journal-audit-filtre.csv");
    const csv = (await readFile((await download.path())!, "utf8")).replace(/^﻿/, "");
    const lines = csv.trim().split(/\r?\n/).slice(1);
    expect(lines).toHaveLength(shown);
    for (const l of lines) expect(l).toContain("Saison");
  });

  test("file de validation : « Tout cocher » ne coche que la page affichée (critère 9)", async ({ page }) => {
    await login(page, ADMIN.pseudo, ADMIN.password);
    await page.goto("/admin/matchs");
    const first = cards(page)
      .filter({ has: page.locator('input[type="checkbox"]') })
      .first();
    test.skip((await first.count()) === 0, "aucun match en attente dans les données de démonstration");
    const pseudo = ((await first.textContent()) ?? "")
      .trim()
      .split(/\s+vs\s+/)[0]!
      .trim();
    await page.goto(`/admin/matchs?f.joueur=${encodeURIComponent(pseudo)}`);
    const scope = page.locator("[data-check-scope]").first();
    const boxes = scope.locator('ul.mcards input[type="checkbox"]');
    expect(await boxes.count()).toBeGreaterThan(0);
    for (const card of await cards(page).all()) await expect(card).toContainText(pseudo);
    await scope.getByLabel("Tout cocher").check();
    for (const b of await boxes.all()) if (!(await b.isDisabled())) await expect(b).toBeChecked();
    // les actions reviennent sur la file filtrée
    await expect(scope.locator('input[name="retour"]').first()).toHaveValue(/f\.joueur=/);
  });

  test("classement : tri par Matchs, rangs inchangés, « Voir ma ligne » (critères 7, 8)", async ({
    page,
  }) => {
    await login(page, PLAYER.pseudo, PLAYER.password);
    await page.goto("/classement");
    const rankOf = async (pseudo: string) =>
      (await tableRows(page).filter({ hasText: pseudo }).first().locator("td").first().textContent())?.trim();
    const before = await rankOf(PLAYER.pseudo);
    await page
      .getByRole("columnheader", { name: /^Matchs/ })
      .getByRole("link")
      .click();
    await expect(page).toHaveURL(/tri=-matchs/);
    await expect(page.getByText("Trié par Matchs — les rangs restent ceux du classement.")).toBeVisible();
    expect(await rankOf(PLAYER.pseudo)).toBe(before);

    // un filtre qui l'exclut : sa ligne est « hors des filtres »
    await page.goto("/classement?f.pseudo=zzz");
    await expect(page.getByText("Votre ligne est hors des filtres.")).toBeVisible();
    // un filtre qui la garde : « Voir ma ligne » mène à la ligne, mise en évidence
    await page.goto(`/classement?f.pseudo=${PLAYER.pseudo}`);
    await page
      .getByRole("link", { name: /^Voir ma ligne/ })
      .filter({ visible: true })
      .click();
    await expect(page).toHaveURL(/#moi$/);
    await expect(page.locator("tr#moi")).toContainText(PLAYER.pseudo);
    await expect(page.locator("tr#moi td").first()).toHaveText(before ?? "");
  });
});

test("mes matchs sur téléphone : panneau « Filtrer et trier » (critère 11)", async ({ page }) => {
  await login(page, PLAYER.pseudo, PLAYER.password);
  await page.goto("/matchs");
  const panel = page.locator("details.list-panel");
  await panel.locator("summary").click();
  await panel.getByLabel("Victoire", { exact: true }).check();
  await panel.getByLabel("Trier par").selectOption("-points");
  await panel.getByRole("button", { name: "Appliquer" }).click();
  await expect(page).toHaveURL(/f\.resultat=victoire/);
  await expect(page).toHaveURL(/tri=-points/);
  await expect(panel.locator("summary")).toHaveText("Filtrer et trier (1)");
  expect(Number(await summary(page).locator("strong").textContent())).toBeGreaterThan(0);
  await expect(page.getByText("Défaite", { exact: true }).filter({ visible: true })).toHaveCount(0);
});

test("sans JavaScript : filtre, tri et page suivante par rechargement (critère 12)", async ({
  page,
  browser,
}) => {
  // connexion avec JavaScript, puis navigation dans un contexte sans JavaScript avec la même session
  await login(page, ADMIN.pseudo, ADMIN.password);
  const noJs = await browser.newContext({
    ...DESKTOP,
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const p = await noJs.newPage();
  await p.goto("/admin/joueurs");
  await p.getByRole("searchbox", { name: "Filtrer la colonne Pseudo" }).fill("a");
  await p.getByRole("button", { name: "Filtrer" }).click();
  await expect(p).toHaveURL(/f\.pseudo=a/);
  await p
    .getByRole("columnheader", { name: /^Saisons/ })
    .getByRole("link")
    .click();
  await expect(p).toHaveURL(/tri=-saisons/);
  await expect(p).toHaveURL(/f\.pseudo=a/);
  await expect(p.getByRole("columnheader", { name: /^Saisons/ })).toHaveAttribute("aria-sort", "descending");

  await p.goto("/admin/matchs?vue=valides");
  await pager(p).getByRole("link", { name: "Suivant" }).click();
  await expect(p).toHaveURL(/page=2/);
  await expect(pager(p).getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
  await noJs.close();
});
