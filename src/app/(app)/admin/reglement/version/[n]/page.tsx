import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { rulesVersion } from "@/server/services/rules";
import { draftFromVersionAction } from "@/app/actions/rules";
import { ConfirmButton } from "@/components/forms";
import { Icon, PageHead } from "@/components/ui";
import { RulesText } from "@/components/rules";
import { formatVersion } from "@/rules/markdown";

export const metadata: Metadata = { title: "Version du règlement" };

/** Spec 025 — FR-2503 : version publiée en lecture seule, point de départ possible d'un nouveau brouillon. */
export default async function RulesVersionPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const version = await rulesVersion(Number(n));
  if (!version) notFound();
  return (
    <>
      <PageHead
        eyebrow={<Link href="/admin/reglement">Règlement du club</Link>}
        title={formatVersion(version.version, version.publishedAt)}
        lead={`Publiée par ${version.publishedByPseudo}. Lecture seule.`}
      />
      <form action={draftFromVersionAction} className="row mb-4 no-print">
        <input type="hidden" name="version" value={version.version} />
        <ConfirmButton
          message="Repartir de cette version ? Le brouillon en cours, s'il y en a un, sera remplacé."
          className="btn btn-secondary"
        >
          <Icon name="refresh" />
          Repartir de cette version
        </ConfirmButton>
        <Link className="btn btn-ghost" href="/admin/reglement">
          Retour
        </Link>
      </form>
      <article className="case">
        <RulesText text={version.content} />
      </article>
    </>
  );
}
