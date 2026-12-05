/**
 * Création d'un client Prisma (Prisma 7 : adaptateur PostgreSQL `pg`, plus de moteur binaire).
 * Sans dépendance serveur : utilisé par l'application (src/server/db.ts) et par les scripts (seeds, bootstrap).
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import { poolConfig } from "./db-url";

export function createPrismaClient(rawUrl: string | undefined = process.env.DATABASE_URL): PrismaClient {
  if (!rawUrl) throw new Error("DATABASE_URL n'est pas définie.");
  return new PrismaClient({ adapter: new PrismaPg(poolConfig(rawUrl)) });
}

/**
 * Erreurs où aucune requête n'a pu partir (connexion impossible) : seules celles-ci sont relancées au réveil
 * d'une base Neon en veille. Avec l'adaptateur `pg`, le code peut être celui de Prisma (P1001 base
 * injoignable, P1002 délai dépassé) ou celui du système (refus, délai de connexion). Une coupure en cours de
 * requête (ECONNRESET, P1017) n'est jamais relancée : une écriture a pu être envoyée.
 */
const RETRYABLE_CODES = new Set(["P1001", "P1002", "ECONNREFUSED", "ETIMEDOUT"]);
const CONNECT_TIMEOUT = /timeout exceeded when trying to connect/i;

export function isConnectionError(e: unknown): boolean {
  if (e instanceof Prisma.PrismaClientInitializationError) return true;
  if (e instanceof Prisma.PrismaClientKnownRequestError) return RETRYABLE_CODES.has(e.code);
  return e instanceof Error && CONNECT_TIMEOUT.test(e.message);
}
