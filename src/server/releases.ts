import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseChangelog, type Release } from "@/releases/changelog";
import pkg from "../../package.json";

/** Version installée (celle du package.json, alignée sur le CHANGELOG et le README par docs:check). */
export const APP_VERSION: string = pkg.version;

let cache: Release[] | null = null;

/**
 * Versions publiées lues dans CHANGELOG.md (spec 018). Le fichier est embarqué avec la page
 * (outputFileTracingIncludes dans next.config.mjs) et lu une fois par instance.
 */
export function publishedReleases(): Release[] {
  cache ??= parseChangelog(readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf8"));
  return cache;
}
