// Spec 023 — classement par catégorie : les catégories sont des groupes de saison (FR-2320), seul le mot change
// (FR-2321). Bibliothèque pure : aucune dépendance à la base ni au framework.

import { MAX_GROUPS, cleanGroupName, groupNameKey } from "./groups";

export type GroupLabel = "GROUP" | "CATEGORY";

/** Mots qui désignent les groupes d'une saison, dans toutes les tournures utilisées à l'écran. */
export interface GroupWords {
  label: GroupLabel;
  /** « groupe » / « catégorie » */
  one: string;
  /** « Groupe » / « Catégorie » */
  One: string;
  /** « groupes » / « catégories » */
  many: string;
  /** « Groupes » / « Catégories » */
  Many: string;
  /** « le groupe » / « la catégorie » */
  the: string;
  /** « du groupe » / « de la catégorie » */
  of: string;
  /** « dans le groupe » / « dans la catégorie » */
  in: string;
  /** « ce groupe » / « cette catégorie » */
  this: string;
  /** « ton groupe » / « ta catégorie » */
  your: string;
  /** « sans groupe » / « sans catégorie » */
  none: string;
  /** « Sans groupe » / « Sans catégorie » */
  None: string;
  /** en-tête de colonne d'export : « groupe » / « categorie » */
  csv: string;
}

const WORDS: Record<GroupLabel, GroupWords> = {
  GROUP: {
    label: "GROUP",
    one: "groupe",
    One: "Groupe",
    many: "groupes",
    Many: "Groupes",
    the: "le groupe",
    of: "du groupe",
    in: "dans le groupe",
    this: "ce groupe",
    your: "ton groupe",
    none: "sans groupe",
    None: "Sans groupe",
    csv: "groupe",
  },
  CATEGORY: {
    label: "CATEGORY",
    one: "catégorie",
    One: "Catégorie",
    many: "catégories",
    Many: "Catégories",
    the: "la catégorie",
    of: "de la catégorie",
    in: "dans la catégorie",
    this: "cette catégorie",
    your: "ta catégorie",
    none: "sans catégorie",
    None: "Sans catégorie",
    csv: "categorie",
  },
};

/** FR-2321 : mots de la saison ; toute valeur inconnue est lue comme « Groupe » (défaut). */
export function groupWords(label: string | null | undefined): GroupWords {
  return label === "CATEGORY" ? WORDS.CATEGORY : WORDS.GROUP;
}

/** Libellé lisible du réglage, pour le journal (FR-2323). */
export function groupLabelName(label: GroupLabel): string {
  return groupWords(label).One;
}

/** FR-2320, C-2305 : modèle « Catégories jeunes », modifiable avant la création de la saison. */
export const CATEGORY_TEMPLATE: readonly string[] = ["U8", "U10", "U12", "U14", "U16", "U18"];

/**
 * Cas limite « modèle choisi sur une saison qui a déjà des groupes » : les noms du modèle s'ajoutent à la suite des
 * noms existants, sans doublon (casse, accents et espaces ignorés, FR-1900) et sans dépasser `MAX_GROUPS`. Les lignes
 * vides existantes sont retirées. Renvoie la liste complète et les noms réellement ajoutés.
 */
export function mergeTemplate(
  existing: readonly string[],
  template: readonly string[] = CATEGORY_TEMPLATE,
  max = MAX_GROUPS,
): { names: string[]; added: string[] } {
  const names = existing.map(cleanGroupName).filter((n) => n.length > 0);
  const seen = new Set(names.map(groupNameKey));
  const added: string[] = [];
  for (const raw of template) {
    const name = cleanGroupName(raw);
    if (names.length >= max) break;
    if (name.length === 0 || seen.has(groupNameKey(name))) continue;
    seen.add(groupNameKey(name));
    names.push(name);
    added.push(name);
  }
  return { names, added };
}
