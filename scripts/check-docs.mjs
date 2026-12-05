// Contrôle de la documentation (spec 013, FR-1309) : npm run docs:check
// - chaque lien ou image relatif des fichiers Markdown suivis pointe vers un fichier existant ;
// - la version annoncée par le README est celle de package.json ;
// - spec 018 : le CHANGELOG suit le format lu par la page « Nouveautés » (catégories connues, version
//   courante présente, au moins une entrée visible des utilisateurs à partir de la 1.15.0).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const files = [
  "README.md",
  "CONTRIBUTING.md",
  "CHANGELOG.md",
  "specs/README.md",
  ...readdirSync("docs")
    .filter((f) => f.endsWith(".md"))
    .map((f) => `docs/${f}`),
];

const errors = [];
// [texte](cible), ![alt](cible), src="cible", href="cible"
const LINK = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)|(?:src|href)="([^"]+)"/g;

for (const file of files) {
  // les blocs de code contiennent des exemples, pas des liens
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const match of text.matchAll(LINK)) {
    const target = match[1] ?? match[2];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const path = decodeURIComponent(target.split("#")[0]);
    if (path && !existsSync(resolve(join(dirname(file), path))))
      errors.push(`${file} : lien cassé vers « ${target} »`);
  }
}

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const badge = readFileSync("README.md", "utf8").match(/badge\/version-([0-9.]+)-/);
if (!badge) errors.push("README.md : badge de version introuvable");
else if (badge[1] !== version)
  errors.push(`README.md : version ${badge[1]} annoncée, package.json est en ${version}`);

const CATEGORIES = ["Nouveautés", "Améliorations", "Corrections", "Sécurité", "Technique"];
const changelog = readFileSync("CHANGELOG.md", "utf8");
let current = null;
const visible = new Map();
for (const raw of changelog.split(/\r?\n/)) {
  const line = raw.trimEnd();
  const v = /^## \[(\d+\.\d+\.\d+)\]/.exec(line);
  if (line.startsWith("## ")) {
    current = v ? v[1] : null;
    if (current) visible.set(current, false);
    continue;
  }
  const h = /^### (.+)$/.exec(line);
  if (!h) continue;
  const category = h[1].split(" — ")[0].trim();
  if (!CATEGORIES.includes(category))
    errors.push(`CHANGELOG.md : intitulé « ${h[1]} » : catégorie attendue parmi ${CATEGORIES.join(", ")}`);
  else if (current && category !== "Technique") visible.set(current, true);
}
const atLeast = (a, b) => {
  const [x, y] = [a, b].map((s) => s.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return true;
};
if (!visible.has(version)) errors.push(`CHANGELOG.md : aucune section pour la version ${version}`);
for (const [v, ok] of visible)
  if (!ok && atLeast(v, "1.15.0")) errors.push(`CHANGELOG.md : la version ${v} n'a aucune entrée visible sur la page « Nouveautés »`);

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Documentation : ${files.length} fichiers vérifiés, liens valides, version ${version}.`);
