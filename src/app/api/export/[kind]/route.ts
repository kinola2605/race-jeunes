import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { toCsv } from "@/server/services/csv";
import { groupStandings, rowsOfTab } from "@/server/services/standings";
import { GENERAL_TAB, NO_GROUP_TAB, groupNameKey } from "@/groups/groups";
import { groupWords } from "@/groups/labels";
import { audit } from "@/server/services/common";
import { auditEntries } from "@/server/services/dashboard";
import { filterAndSort, openList, type RawParams } from "@/listing";
import { auditList, standingsList } from "@/listing/lists";

/** Paramètres d'adresse au format de searchParams (valeurs répétées en tableau). */
function rawOf(sp: URLSearchParams): RawParams {
  const out: Record<string, string | string[]> = {};
  for (const k of new Set(sp.keys())) {
    const all = sp.getAll(k);
    out[k] = all.length > 1 ? all : all[0]!;
  }
  return out;
}

/** Nom de fichier d'un export filtré (FR-2051). */
const filtered = (name: string, on: boolean) => (on ? name.replace(/\.csv$/, "-filtre.csv") : name);

/** FR-141 — exports CSV réservés aux admins. Aucun effet de bord hormis la trace d'audit. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN" || user.mustChangePassword)
    return new NextResponse("Accès refusé", { status: 403 });
  const { kind } = await params;
  const sp = req.nextUrl.searchParams;
  let rows: (string | number | null)[][];
  let name: string | undefined;
  let isFiltered = false;

  if (kind === "classement" || kind === "matchs" || kind === "equipes") {
    const season = await db.season.findUnique({ where: { slug: sp.get("saison") ?? "" } });
    if (!season) return new NextResponse("Saison introuvable", { status: 404 });
    if (kind === "equipes") {
      // Spec 019, FR-1943 : classement des équipes
      const { teams } = await groupStandings(season.id);
      rows = [["rang", "equipe", "joueurs", "matchs", "victoires", "perfs", "points"]];
      for (const t of teams) rows.push([t.rank, t.name, t.members, t.matches, t.wins, t.perfs, t.points]);
    } else if (kind === "classement") {
      // Spec 019, FR-1932 : colonnes groupe et rang dans le groupe ; ?groupe=<id>|sans limite l'export à un groupe.
      const { rows: st, groups } = await groupStandings(season.id);
      const g = sp.get("groupe");
      const tab = g === NO_GROUP_TAB || groups.some((x) => x.id === g) ? g : null;
      // spec 023, FR-2321 : colonnes « categorie » et « rang_categorie » si la saison parle de catégories
      const words = groupWords(season.groupLabel);
      rows = [
        [
          "rang",
          "pseudo",
          "classement_depart",
          "etiquettes",
          words.csv,
          `rang_${words.csv}`,
          "matchs",
          "victoires",
          "defaites",
          "perfs",
          "bonus_assiduite",
          "bonus_tournoi",
          "bonus_titre",
          "titres",
          "bonus",
          "points",
        ],
      ];
      // Spec 020, FR-2051 : mêmes filtres et même tri que l'écran, toutes pages confondues
      const tabRows = rowsOfTab(st, tab ?? GENERAL_TAB);
      const tags = [...new Set(tabRows.flatMap((r) => r.tags))].map((t) => ({ value: t, label: t }));
      const list = openList(standingsList, rawOf(sp), { base: "/classement", choices: { etiquettes: tags } });
      isFiltered = list.active.length > 0;
      for (const r of filterAndSort(standingsList, tabRows, list.state)) {
        rows.push([
          r.rank,
          r.pseudo,
          r.startingRanking,
          r.tags.join(" / "),
          r.groupName,
          groups.length > 0 ? r.groupRank : null,
          r.matches,
          r.wins,
          r.losses,
          r.perfs,
          r.assiduityBonus,
          r.tournamentBonus,
          r.titleBonus,
          r.titleCount,
          r.bonus,
          r.points,
        ]);
      }
      if (tab) {
        const label =
          tab === NO_GROUP_TAB ? `sans-${words.csv}` : (groups.find((x) => x.id === tab)?.name ?? words.csv);
        name = `classement-${season.slug}-${groupNameKey(label)
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}.csv`;
      }
    } else {
      const matches = await db.match.findMany({
        where: { seasonId: season.id },
        include: { playerA: true, playerB: true, entries: true },
        orderBy: { playedOn: "asc" },
      });
      rows = [
        [
          "date",
          "joueur_a",
          "classement_a",
          "joueur_b_ou_exterieur",
          "classement_b",
          "vainqueur",
          "score",
          // spec 027, FR-2708 : `type` = compétition / match libre / entraînement ; le déroulé garde sa colonne
          "type",
          "deroule",
          "tournoi",
          "finale",
          "statut",
          "points_a",
          "points_b",
        ],
      ];
      for (const m of matches) {
        rows.push([
          m.playedOn.toISOString().slice(0, 10),
          m.playerA.pseudo,
          m.rankingA,
          m.playerB?.pseudo ?? `Ext. ${m.externalLabel}`,
          m.rankingB ?? m.externalRanking,
          m.winner,
          m.score,
          m.type,
          m.kind,
          m.tournament,
          m.final ? "oui" : null,
          m.status,
          m.entries.find((e) => e.userId === m.playerAId)?.points ?? null,
          m.playerBId ? (m.entries.find((e) => e.userId === m.playerBId)?.points ?? null) : null,
        ]);
      }
    }
    name ??= `${kind}-${season.slug}.csv`;
  } else if (kind === "journal") {
    // Spec 020, FR-2051 : filtres et tri du journal, sans pagination (plafond de sécurité de 50 000 lignes)
    const list = openList(auditList, rawOf(sp), { base: "/admin/journal" });
    isFiltered = list.active.length > 0;
    const { rows: entries } = await auditEntries(list.state, { paginate: false });
    rows = [["date", "auteur", "type", "action", "cible", "detail"]];
    for (const e of entries)
      rows.push([
        e.at.toISOString(),
        e.actorPseudo,
        e.type,
        e.action,
        e.target,
        e.details ? JSON.stringify(e.details) : null,
      ]);
    name = "journal-audit.csv";
  } else {
    return new NextResponse("Export inconnu", { status: 404 });
  }

  name = filtered(name, isFiltered);
  await audit(
    db,
    user,
    "Export",
    `Export CSV ${kind}`,
    name,
    isFiltered ? { filtres: req.nextUrl.search.slice(1, 500) } : undefined,
  );
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
