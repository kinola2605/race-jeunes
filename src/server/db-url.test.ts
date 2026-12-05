import { describe, expect, it } from "vitest";
import { describeDatabase, isLocalHost, poolConfig, runtimeDatabaseUrl } from "./db-url";

const params = (u: string) => new URL(u).searchParams;

describe("runtimeDatabaseUrl", () => {
  it("impose le SSL sur le pooler Neon et retire pgbouncer, sans effet avec le pilote pg", () => {
    const p = params(runtimeDatabaseUrl("postgresql://u:p@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?pgbouncer=true"));
    expect(p.get("sslmode")).toBe("require");
    expect(p.has("pgbouncer")).toBe(false);
  });

  it("remplace un sslmode faible mais garde un mode plus strict", () => {
    expect(params(runtimeDatabaseUrl("postgresql://u:p@db.example.org/x?sslmode=prefer")).get("sslmode")).toBe("require");
    expect(params(runtimeDatabaseUrl("postgresql://u:p@db.example.org/x?sslmode=verify-full")).get("sslmode")).toBe("verify-full");
  });

  it("poolConfig : délai de 15 s par défaut, ou celui de l'URL, retiré de la chaîne de connexion", () => {
    const d = poolConfig("postgresql://u:p@ep-x-pooler.neon.tech/x");
    expect(d.connectionTimeoutMillis).toBe(15000);
    expect(params(d.connectionString).get("sslmode")).toBe("require");
    const c = poolConfig("postgresql://u:p@ep-x-pooler.neon.tech/x?connect_timeout=5");
    expect(c.connectionTimeoutMillis).toBe(5000);
    expect(params(c.connectionString).has("connect_timeout")).toBe(false);
    expect(poolConfig("postgresql://u:p@localhost/x?connect_timeout=abc").connectionTimeoutMillis).toBe(15000);
  });

  it("n'impose pas le SSL en local ni dans Docker", () => {
    expect(params(runtimeDatabaseUrl("postgresql://race:race@localhost:54329/race")).has("sslmode")).toBe(false);
    expect(params(runtimeDatabaseUrl("postgresql://race:race@db:5432/race")).has("sslmode")).toBe(false);
    expect(isLocalHost("127.0.0.1")).toBe(true);
    expect(isLocalHost("ep-x.neon.tech")).toBe(false);
  });
});

describe("describeDatabase", () => {
  it("n'affiche jamais les identifiants", () => {
    expect(describeDatabase("postgresql://user:secret@ep-x.neon.tech/neondb")).toBe("ep-x.neon.tech/neondb");
    expect(describeDatabase(undefined)).toBe("(non définie)");
    expect(describeDatabase("pas une url")).toBe("(URL invalide)");
  });
});
