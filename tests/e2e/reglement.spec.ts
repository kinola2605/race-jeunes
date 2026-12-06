import { expect, test, type Page } from "@playwright/test";
import { ADMIN, PLAYER, login, logout } from "./helpers";

/** Spec 025 — règlement du club : rédaction par l'admin, onglet joueur, lecture publique. */

const editor = (page: Page) => page.getByLabel("Texte du règlement");

test.describe.configure({ mode: "serial" });

test("l'admin part du modèle ; la publication est refusée tant qu'il reste des repères (FR-2504, FR-2505)", async ({ page }) => {
  await login(page, ADMIN.pseudo, ADMIN.password);
  // sur téléphone, la page s'ouvre depuis « Mon compte » (la barre du bas de l'admin reste à six entrées)
  await page.goto("/compte");
  await page.getByRole("link", { name: /Règlement du club/ }).click();
  await expect(page).toHaveURL(/\/admin\/reglement$/);
  await expect(page.getByText("Aucune donnée personnelle dans le règlement")).toBeVisible();

  const template = page.getByRole("button", { name: "Partir du modèle" });
  if (await template.isVisible()) {
    // critère 1 : base neuve, l'éditeur se remplit des trois parties et l'aperçu montre les repères
    await template.click();
    await expect(page.locator(".alert-ok .alert-title")).toContainText("Modèle chargé");
    const preview = page.locator(".rules-preview");
    for (const part of ["La compétition", "Utiliser l'application", "Vos données personnelles"]) {
      await expect(preview.getByRole("heading", { name: part, level: 2 })).toBeVisible();
    }
    await expect(page.getByText(/Repères à remplacer avant de publier/)).toContainText("[Nom du club]");
  } else {
    await editor(page).fill("# La compétition\n\nRègles de [Nom du club].");
  }

  // critère 2 : publication refusée, repères listés, texte conservé en brouillon
  await page.getByRole("button", { name: "Publier" }).click();
  await expect(page.locator(".alert-ko .alert-title")).toContainText("Remplacez les repères du modèle avant de publier : [Nom du club]");
  await expect(editor(page)).toHaveValue(/\[Nom du club\]/);
  await expect(page.getByText(/Brouillon enregistré le/)).toBeVisible();
  await logout(page);
});

test("contenu hostile : refusé à l'enregistrement, rendu comme du texte dans l'aperçu (critère 6, § 6)", async ({ page }) => {
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/reglement");
  const hostile = '# Titre\n\n<script>window.__pwned = 1</script> <img src=x onerror="window.__pwned=2"> [clic](javascript:alert(1)) [web](http://exemple.org)';
  await editor(page).fill(hostile);
  const preview = page.locator(".rules-preview");
  await expect(preview).toContainText("<script>window.__pwned = 1</script>");
  await expect(preview.locator("script, img")).toHaveCount(0);
  await expect(preview.getByRole("link")).toHaveCount(0);
  await page.getByRole("button", { name: "Enregistrer le brouillon" }).click();
  await expect(page.locator(".alert-ko .alert-title")).toContainText("Le code HTML n'est pas accepté");
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  await logout(page);
});

test("publication, lecture par le joueur, bandeau de mise à jour (FR-2503, FR-2510, FR-2512)", async ({ page }) => {
  const stamp = Date.now().toString(36);
  await login(page, ADMIN.pseudo, ADMIN.password);
  await page.goto("/admin/reglement");
  await editor(page).fill(
    `# La compétition\n\nLa Race du club, édition ${stamp}.\n\n## Les points\n\n- **Victoire** : points du barème\n- *Bonus* selon la saison\n\n# Vos données personnelles\n\nVoir [Mon compte](/compte) et la [CNIL](https://www.cnil.fr).`,
  );
  await page.getByRole("button", { name: "Publier" }).click();
  const ok = page.locator(".alert-ok .alert-title");
  await expect(ok).toContainText(/Version \d+ publiée/);
  const version = Number(/Version (\d+)/.exec((await ok.textContent()) ?? "")![1]);
  await expect(page.getByRole("link", { name: "Consulter" }).first()).toBeVisible();

  // le journal trace la publication sous le type « Règlement » (FR-2506)
  await page.goto("/admin/journal?type=R%C3%A8glement");
  await expect(page.getByText(`Version ${version} publiée`).first()).toBeVisible();
  await logout(page);

  await login(page, PLAYER.pseudo, PLAYER.password);
  await expect(page).toHaveURL(/\/accueil$/);
  // critère 4 : bandeau au retour sur l'accueil
  const banner = page.getByText("Le règlement du club a été mis à jour");
  await expect(banner).toBeVisible();
  await page.getByRole("link", { name: "Lire le règlement" }).click();
  // critère 3 : version en vigueur, numéro et date
  await expect(page).toHaveURL(/\/reglement$/);
  await expect(page.getByRole("heading", { name: "Règlement du club", level: 1 })).toBeVisible();
  await expect(page.getByText(new RegExp(`^Version ${version} du \\d{1,2} \\S+ \\d{4}$`))).toBeVisible();
  await expect(page.getByText(`édition ${stamp}`)).toBeVisible();
  await expect(page.locator(".rules-text strong", { hasText: "Victoire" })).toBeVisible();
  await expect(page.getByRole("link", { name: /CNIL/ })).toHaveAttribute("rel", "noopener noreferrer");
  await page.goto("/accueil");
  await expect(banner).toHaveCount(0);

  // FR-2514 : « Mes données » renvoie vers la partie données personnelles
  await page.goto("/compte");
  await page.getByRole("link", { name: /Comment le club traite vos données/ }).click();
  await expect(page).toHaveURL(/\/reglement#vos-donnees-personnelles$/);
  await logout(page);
});

test("visiteur non connecté : lit le règlement depuis la connexion, sans rien d'autre (FR-2511, critère 5)", async ({ page }) => {
  await page.goto("/connexion");
  await page.getByRole("link", { name: "Lire le règlement du club" }).click();
  await expect(page).toHaveURL(/\/reglement-du-club$/);
  await expect(page.getByRole("heading", { name: "Règlement du club", level: 1 })).toBeVisible();
  await expect(page.getByText(/^Version \d+ du /)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navigation principale" })).toHaveCount(0);
  // l'onglet du portail et le reste de l'application restent fermés
  for (const path of ["/reglement", "/classement", "/admin/reglement"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/connexion$/);
  }
});

test("barre de navigation du joueur à 375 px : six entrées lisibles, « Règles » en libellé court (C-2504)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page, PLAYER.pseudo, PLAYER.password);
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  const tab = nav.getByRole("link", { name: "Règlement" });
  await expect(tab).toBeVisible();
  await expect(tab).toContainText("Règles");
  await expect(nav.getByRole("listitem")).toHaveCount(6);
  // aucun libellé ne déborde de son entrée
  const overflow = await nav.locator("li a").evaluateAll((links) => links.filter((a) => a.scrollWidth > a.clientWidth + 1).length);
  expect(overflow).toBe(0);
  await page.screenshot({ path: "test-results/reglement-nav-375.png" });
  await tab.click();
  await expect(page).toHaveURL(/\/reglement$/);
  await page.screenshot({ path: "test-results/reglement-joueur-375.png", fullPage: true });
  await logout(page);
});

test("menu de l'admin : « Règlement » après « Journal » sur grand écran, barre du bas inchangée sur téléphone (FR-2500)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await login(page, ADMIN.pseudo, ADMIN.password);
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  const labels = await nav.locator("li a").evaluateAll((links) => links.map((a) => (a.textContent ?? "").trim()));
  expect(labels.slice(-2)).toEqual(["Journal", "Règlement"]);
  await expect(nav.getByRole("link", { name: "Règlement" })).toBeVisible();
  await nav.getByRole("link", { name: "Règlement" }).click();
  await expect(page.getByLabel("Texte du règlement")).toBeVisible();
  await page.screenshot({ path: "test-results/reglement-admin-1280.png", fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(nav.getByRole("link", { name: "Règlement" })).toBeHidden();
  await expect(nav.getByRole("link", { name: "Journal" })).toBeVisible();
  const overflow = await nav.locator("li a").evaluateAll((links) => links.filter((a) => a.scrollWidth > a.clientWidth + 1).length);
  expect(overflow).toBe(0);
  await logout(page);
});
