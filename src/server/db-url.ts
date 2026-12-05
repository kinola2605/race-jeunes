/**
 * Normalise l'URL de connexion utilisée par l'application à l'exécution.
 *
 * - Hôte distant : SSL obligatoire avec vérification du certificat et de l'hôte (`sslmode=verify-full`).
 *   Le pilote `pg` traite déjà `require` ainsi, mais annonce que sa prochaine version l'affaiblira : le mode
 *   est donc écrit explicitement (spec 018).
 * - Délai de connexion de 15 s par défaut (`connect_timeout` dans l'URL pour le changer) : laisse le temps à
 *   une base Neon en veille de se réveiller.
 *
 * Depuis Prisma 7 (spec 018), la connexion passe par le pilote `pg` : le paramètre `pgbouncer` n'a plus
 * d'effet (`pg` n'utilise que des instructions non nommées, compatibles avec le pooler Neon) et il est retiré.
 *
 * Module pur, sans dépendance serveur : utilisé aussi par les scripts (bootstrap, seed).
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** Hôte local ou nom de service Docker (sans point) : le SSL n'est pas imposé. */
export function isLocalHost(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname) || !hostname.includes(".");
}

export function runtimeDatabaseUrl(raw: string): string {
  const url = new URL(raw);
  const p = url.searchParams;
  if (!isLocalHost(url.hostname)) p.set("sslmode", "verify-full");
  p.delete("pgbouncer");
  return url.toString();
}

const DEFAULT_CONNECT_TIMEOUT_S = 15;

/** Options du pool `pg` : URL normalisée et délai de connexion en millisecondes. */
export function poolConfig(raw: string): { connectionString: string; connectionTimeoutMillis: number } {
  const url = new URL(runtimeDatabaseUrl(raw));
  const seconds = Number(url.searchParams.get("connect_timeout"));
  url.searchParams.delete("connect_timeout");
  return {
    connectionString: url.toString(),
    connectionTimeoutMillis: (Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_CONNECT_TIMEOUT_S) * 1000,
  };
}

/** Hôte seul, pour les messages (jamais l'URL complète : elle contient le mot de passe). */
export function describeDatabase(raw: string | undefined): string {
  if (!raw) return "(non définie)";
  try {
    const url = new URL(raw);
    return `${url.hostname}${url.pathname}`;
  } catch {
    return "(URL invalide)";
  }
}
