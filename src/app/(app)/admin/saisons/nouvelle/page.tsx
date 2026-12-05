import type { Metadata } from "next";
import Link from "next/link";
import { publishedRuleSetsForCopy } from "@/server/services/seasons";
import { seasonsWithGroups } from "@/server/services/groups";
import { Flash, PageHead } from "@/components/ui";
import { SeasonForm } from "./season-form";

export const metadata: Metadata = { title: "Nouvelle saison" };

/** E09b — FR-040 ; spec 019, FR-1904 et FR-1905 */
export default async function NouvelleSaisonPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const sp = await searchParams;
  const [sources, groupSources] = await Promise.all([publishedRuleSetsForCopy(), seasonsWithGroups()]);
  return (
    <>
      <PageHead
        eyebrow={
          <>
            <Link className="link" href="/admin/saisons">
              Saisons
            </Link>{" "}
            / Nouvelle
          </>
        }
        title="Nouvelle saison"
      />
      <Flash error={sp.erreur} />
      <SeasonForm sources={sources.map((r) => ({ id: r.id, version: r.version, slug: r.season.slug }))} groupSources={groupSources} />
    </>
  );
}
