import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { createPrismaClient, isConnectionError } from "./prisma-client";

const known = (code: string) => new Prisma.PrismaClientKnownRequestError("erreur", { code, clientVersion: "7" });

describe("isConnectionError (réveil à froid de Neon)", () => {
  it("relance les erreurs de connexion, avec les codes Prisma ou ceux du pilote pg", () => {
    for (const code of ["P1001", "P1002", "ECONNREFUSED", "ETIMEDOUT"]) expect(isConnectionError(known(code))).toBe(true);
    expect(isConnectionError(new Prisma.PrismaClientInitializationError("init", "7"))).toBe(true);
    expect(isConnectionError(new Error("timeout exceeded when trying to connect"))).toBe(true);
  });

  it("ne relance jamais une erreur survenue après l'envoi d'une requête", () => {
    for (const code of ["P2002", "P1017", "ECONNRESET"]) expect(isConnectionError(known(code))).toBe(false);
    expect(isConnectionError(new Error("Connection terminated unexpectedly"))).toBe(false);
    expect(isConnectionError("texte")).toBe(false);
  });
});

describe("createPrismaClient", () => {
  it("exige une URL", () => {
    expect(() => createPrismaClient("")).toThrow("DATABASE_URL");
  });
});
