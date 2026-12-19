import { describe, expect, it } from "vitest";
import type { Standing } from "@/scoring";
import { GENERAL_TAB, MAX_GROUPS, NO_GROUP_TAB, TEAMS_TAB, groupNameKey, groupRanks, parseGroupNames, pickTab, rankLabel, tabsFor, teamStandings, validateGroupName } from "./groups";

const st = (playerId: string, points: number, perfs = 0, wins = 0): Standing => ({
  playerId,
  matchPoints: points,
  bonus: 0,
  assiduityBonus: 0,
  tournamentBonus: 0,
  tournaments: [],
  titleBonus: 0,
  overCap: 0,
  titles: [],
  titleCount: 0,
  points,
  matches: wins,
  wins,
  losses: 0,
  perfs,
});

describe("noms de groupe (spec 019, FR-1900)", () => {
  it("compare sans casse, accents ni espaces multiples", () => {
    expect(groupNameKey("  Équipe   Ados ")).toBe("equipe ados");
    expect(groupNameKey("MINI")).toBe(groupNameKey("mini"));
    expect(groupNameKey("Élite")).toBe(groupNameKey("elite"));
  });

  it("borne la longueur entre 2 et 40 caractères", () => {
    expect(validateGroupName("Vert")).toBeNull();
    expect(validateGroupName("  ")).toMatch(/2 à 40/);
    expect(validateGroupName("A")).toMatch(/2 à 40/);
    expect(validateGroupName("x".repeat(40))).toBeNull();
    expect(validateGroupName("x".repeat(41))).toMatch(/2 à 40/);
  });

  it("valide une liste saisie à la création d'une saison (FR-1904)", () => {
    expect(parseGroupNames([" Mini ", "", "Ados  ados"])).toEqual({ ok: true, names: ["Mini", "Ados ados"] });
    expect(parseGroupNames([])).toEqual({ ok: true, names: [] });
    const dup = parseGroupNames(["mini", "Mini"]);
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.error).toMatch(/« Mini »/);
    expect(parseGroupNames(["A"]).ok).toBe(false);
    const many = parseGroupNames(Array.from({ length: MAX_GROUPS + 1 }, (_, i) => `Groupe ${i}`));
    expect(many.ok).toBe(false);
    if (!many.ok) expect(many.error).toMatch(/20 groupes au plus/);
  });
});

describe("rang dans le groupe (FR-1921)", () => {
  it("renumérote chaque groupe avec le départage de FR-120, ex aequo compris", () => {
    const rows = [st("D", 90), st("A", 40), st("B", 25, 1, 2), st("C", 25, 1, 2), st("E", 10)];
    const group: Record<string, string | null> = { A: "orange", B: "orange", C: "orange", D: "vert", E: null };
    const ranks = groupRanks(rows, (r) => group[r.playerId] ?? null);
    expect(Object.fromEntries(ranks)).toEqual({ A: 1, B: 2, C: 2, D: 1, E: 1 });
  });

  it("ne tient compte que des joueurs du même groupe", () => {
    const ranks = groupRanks([st("A", 10), st("B", 30), st("C", 20)], (r) => (r.playerId === "B" ? "g2" : "g1"));
    expect(ranks.get("A")).toBe(2);
    expect(ranks.get("C")).toBe(1);
    expect(ranks.get("B")).toBe(1);
  });
});

describe("puces de groupe du classement (FR-1920, FR-1922, FR-1924)", () => {
  const groups = [
    { id: "g1", name: "Orange" },
    { id: "g2", name: "Vert" },
    { id: "g3", name: "Rouge" },
  ];
  const counts = new Map<string | null, number>([
    ["g1", 3],
    ["g2", 1],
    [null, 2],
  ]);

  it("saison sans groupe : aucune puce", () => {
    expect(tabsFor({ groups: [], counts: new Map(), visibility: "ALL", admin: false, ownGroupId: null })).toEqual([]);
  });

  it("admin : tous les groupes, même vides, puis Sans groupe et Général", () => {
    const tabs = tabsFor({ groups, counts, visibility: "OWN", admin: true, ownGroupId: undefined });
    expect(tabs.map((t) => t.label)).toEqual(["Orange", "Vert", "Rouge", "Sans groupe", "Général", "Équipes"]);
  });

  it("joueur, tous les groupes : groupes non vides, Sans groupe s'il est occupé, Général", () => {
    const tabs = tabsFor({ groups, counts, visibility: "ALL", admin: false, ownGroupId: "g1" });
    expect(tabs.map((t) => t.key)).toEqual(["g1", "g2", NO_GROUP_TAB, GENERAL_TAB, TEAMS_TAB]);
    const noUngrouped = tabsFor({ groups, counts: new Map([["g1", 3]]), visibility: "ALL", admin: false, ownGroupId: "g1" });
    expect(noUngrouped.map((t) => t.key)).toEqual(["g1", GENERAL_TAB, TEAMS_TAB]);
  });

  it("joueur, son groupe seulement : une seule puce, pas de Général", () => {
    expect(tabsFor({ groups, counts, visibility: "OWN", admin: false, ownGroupId: "g2" }).map((t) => t.key)).toEqual(["g2"]);
    expect(tabsFor({ groups, counts, visibility: "OWN", admin: false, ownGroupId: null }).map((t) => t.key)).toEqual([NO_GROUP_TAB]);
    expect(tabsFor({ groups, counts, visibility: "OWN", admin: false, ownGroupId: undefined })).toEqual([]);
  });

  it("choisit la puce demandée si elle est permise, sinon le groupe du joueur, sinon la première", () => {
    const tabs = tabsFor({ groups, counts, visibility: "ALL", admin: false, ownGroupId: "g2" });
    expect(pickTab(tabs, "g1", "g2")).toBe("g1");
    expect(pickTab(tabs, "g3", "g2")).toBe("g2");
    expect(pickTab(tabs, undefined, "g2")).toBe("g2");
    expect(pickTab(tabs, undefined, null)).toBe(NO_GROUP_TAB);
    expect(pickTab(tabs, undefined, undefined)).toBe("g1");
    expect(pickTab([], "g1", "g1")).toBeNull();
  });

  it("libellé du rang", () => {
    expect(rankLabel(GENERAL_TAB, groups)).toBe("au général");
    expect(rankLabel(NO_GROUP_TAB, groups)).toBe("sans groupe");
    expect(rankLabel("g2", groups)).toBe("du groupe Vert");
    expect(rankLabel(TEAMS_TAB, groups)).toBe("");
  });
});

describe("classement des équipes (FR-1940)", () => {
  const groups = [
    { id: "j", name: "Jaune" },
    { id: "b", name: "Bleue" },
    { id: "v", name: "Verte" },
  ];
  it("additionne les points des membres, classe par total décroissant, ex aequo au même rang", () => {
    const rows = [
      { ...st("A", 100, 1, 3), groupId: "j" },
      { ...st("B", 50, 0, 1), groupId: "j" },
      { ...st("C", 150, 2, 4), groupId: "b" },
      { ...st("D", 30), groupId: null },
    ];
    const teams = teamStandings(rows, groups);
    expect(teams.map((t) => [t.name, t.points, t.members, t.rank])).toEqual([
      ["Jaune", 150, 2, 1],
      ["Bleue", 150, 1, 1],
      ["Verte", 0, 0, 3],
    ]);
    expect(teams[0]).toMatchObject({ wins: 4, perfs: 1, matches: 4 });
  });

  it("saison sans groupe : aucune équipe", () => {
    expect(teamStandings([{ ...st("A", 10), groupId: null }], [])).toEqual([]);
  });

  it("puce Équipes : admin et joueurs en « tous les groupes », jamais en « leur groupe seulement »", () => {
    const counts = new Map<string | null, number>([["j", 2]]);
    expect(tabsFor({ groups, counts, visibility: "ALL", admin: false, ownGroupId: "j" }).map((t) => t.key)).toContain(TEAMS_TAB);
    expect(tabsFor({ groups, counts, visibility: "OWN", admin: true, ownGroupId: undefined }).map((t) => t.key)).toContain(TEAMS_TAB);
    expect(tabsFor({ groups, counts, visibility: "OWN", admin: false, ownGroupId: "j" }).map((t) => t.key)).not.toContain(TEAMS_TAB);
  });
});
