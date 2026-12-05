// Configuration de la CLI Prisma (Prisma 7) : schéma, migrations, seed et URL utilisée par les migrations.
import { defineConfig } from "prisma/config";

// Prisma 7 ne lit plus le fichier .env : on le charge s'il existe, sans écraser les variables déjà définies
// (scripts/migrate.mjs et Vercel fournissent les leurs).
try {
  process.loadEnvFile();
} catch {
  // pas de .env : variables d'environnement seules
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx --env-file-if-exists=.env prisma/seed.ts" },
  // Migrations : URL directe (rôle propriétaire) si elle existe, sinon l'URL unique (local, Docker).
  datasource: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "" },
});
