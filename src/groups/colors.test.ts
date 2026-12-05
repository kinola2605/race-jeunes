import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { contrast } from "@/appearance/colors";
import {
  AUTO_COLOR,
  GROUP_COLORS,
  GROUP_COLOR_KEYS,
  NO_COLOR,
  autoGroupColor,
  colorFromName,
  groupColorLabel,
  resolveGroupColor,
  resolveGroupColors,
  shownGroupColor,
} from "./colors";

describe("couleurs des groupes (spec 021)", () => {
  it("palette fermée de 11 couleurs, le blanc en dernier (FR-2100)", () => {
    expect(GROUP_COLOR_KEYS).toHaveLength(11);
    expect(GROUP_COLOR_KEYS.at(-1)).toBe("blanc");
    expect(groupColorLabel("orange")).toBe("Orange");
    expect(groupColorLabel(null)).toBe("Sans couleur");
  });

  it("chaque couleur a son token et une encre lisible (≥ 4,5:1, FR-2100)", () => {
    const tokens = JSON.parse(readFileSync("design/tokens.json", "utf8"));
    const resolve = (v: string): string => {
      const m = /^\{(.+)\}$/.exec(v);
      return m ? resolve(m[1]!.split(".").reduce((o, k) => o[k], tokens).$value) : v;
    };
    const keys = Object.keys(tokens.color.group).filter((k) => !k.startsWith("$") && !k.endsWith("-ink"));
    expect(keys.sort()).toEqual([...GROUP_COLOR_KEYS].sort());
    for (const c of GROUP_COLOR_KEYS) {
      expect(contrast(resolve(tokens.color.group[c].$value), resolve(tokens.color.group[`${c}-ink`].$value)), c).toBeGreaterThanOrEqual(4.5);
    }
    // les variables CSS générées existent (npm run tokens)
    const css = readFileSync("src/styles/tokens.css", "utf8");
    for (const c of GROUP_COLOR_KEYS) expect(css).toContain(`--group-${c}-ink:`);
  });

  it("déduit la couleur d'un nom : mot entier, casse, accents, féminin et pluriel (FR-2102)", () => {
    expect(colorFromName("Orange")).toBe("orange");
    expect(colorFromName("les Verts")).toBe("vert");
    expect(colorFromName("Groupe BLEUE")).toBe("bleu");
    expect(colorFromName("Équipe blanche")).toBe("blanc");
    expect(colorFromName("Violettes 2")).toBe("violet");
    expect(colorFromName("Rouge et noir")).toBe("rouge");
    expect(colorFromName("Orangeraie")).toBeNull();
    expect(colorFromName("Bleuet")).toBeNull();
    expect(colorFromName("Compétition")).toBeNull();
  });

  it("couleur automatique : nom, sinon première libre, sinon cycle (FR-2102, C-04)", () => {
    expect(autoGroupColor("Compétition", [])).toBe("jaune");
    expect(autoGroupColor("Compétition", ["orange"])).toBe("jaune");
    expect(autoGroupColor("Compétition", ["jaune", null, "orange"])).toBe("rouge");
    expect(autoGroupColor("Vert 2", ["vert"])).toBe("vert");
    const all = [...GROUP_COLOR_KEYS];
    expect(autoGroupColor("Loisir", all)).toBe(GROUP_COLOR_KEYS[0]);
    expect(autoGroupColor("Loisir", [...all, "jaune"])).toBe(GROUP_COLOR_KEYS[1]);
  });

  it("résout un choix de formulaire et refuse toute valeur hors palette (FR-2104)", () => {
    expect(resolveGroupColor(AUTO_COLOR, "Orange", [])).toEqual({ ok: true, color: "orange" });
    expect(resolveGroupColor(undefined, "Loisir", [])).toEqual({ ok: true, color: "jaune" });
    expect(resolveGroupColor(NO_COLOR, "Orange", [])).toEqual({ ok: true, color: null });
    expect(resolveGroupColor("violet", "Orange", [])).toEqual({ ok: true, color: "violet" });
    for (const bad of ["#ff0000", "fuchsia", "Orange", "<b>"]) expect(resolveGroupColor(bad, "x", []).ok).toBe(false);
  });

  it("applique « Automatique » ligne après ligne à la création d'une saison (FR-2103)", () => {
    expect(resolveGroupColors(["Mini", "Orange", "Ados"], [AUTO_COLOR, AUTO_COLOR, ""])).toEqual({ ok: true, colors: ["jaune", "orange", "rouge"] });
    expect(resolveGroupColors(["Mini", "Ados"], ["vert", undefined])).toEqual({ ok: true, colors: ["vert", "jaune"] });
    expect(resolveGroupColors(["Mini"], ["rgb(0,0,0)"]).ok).toBe(false);
  });

  it("affiche « sans couleur » pour toute valeur inconnue en base", () => {
    expect(shownGroupColor("vert")).toBe("vert");
    expect(shownGroupColor(null)).toBeNull();
    expect(shownGroupColor("pourpre")).toBeNull();
    expect(Object.keys(GROUP_COLORS)).toContain("turquoise");
  });
});
