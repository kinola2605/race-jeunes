// Spec 018 (FR-1813) — état des dépendances en une commande : npm run deps:audit
//   1. audit des dépendances de production (celui que la CI bloque au niveau « high ») ;
//   2. audit complet (outils de développement compris) ;
//   3. versions en retard (npm outdated).
// Code de sortie non nul si l'audit de production trouve une vulnérabilité élevée ou critique.
import { spawnSync } from "node:child_process";

const npm = (args) => spawnSync("npm", args, { stdio: "inherit", shell: process.platform === "win32" }).status ?? 1;

console.log("\n== Audit des dépendances de production ==");
const prod = npm(["audit", "--omit=dev", "--audit-level=high"]);
console.log("\n== Audit complet ==");
npm(["audit"]);
console.log("\n== Versions en retard ==");
npm(["outdated"]);
process.exit(prod);
