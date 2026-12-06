import type { Metadata } from "next";
import Link from "next/link";
import { publishedRules } from "@/server/services/rules";
import { getBrand } from "@/brand";
import { PrintButton } from "@/components/forms";
import { EmptyState, Icon, PageHead } from "@/components/ui";
import { RulesText } from "@/components/rules";
import { formatVersion } from "@/rules/markdown";

export const metadata: Metadata = { title: "Règlement du club" };
export const dynamic = "force-dynamic";

/**
 * Spec 025 — FR-2511 : règlement lisible sans connexion (parents, futurs joueurs). La page ne montre que le
 * texte publié et le nom du club, rien d'autre (constitution IV) ; les liens internes du texte mènent à la
 * connexion pour qui n'a pas de session.
 */
export default async function PublicRulesPage() {
  const [rules, brand] = await Promise.all([publishedRules(), getBrand()]);
  return (
    <div className="app app-public">
      <main id="main" className="main main-narrow rules-public">
        <PageHead eyebrow={brand.clubName || brand.appName} title="Règlement du club" />
        {rules ? (
          <>
            <div className="rules-meta">
              <p className="small muted mb-0">{formatVersion(rules.version, rules.publishedAt)}</p>
              <div className="rules-actions no-print">
                <PrintButton label="Imprimer" />
              </div>
            </div>
            <article className="case">
              <RulesText text={rules.content} />
            </article>
          </>
        ) : (
          <EmptyState icon="book" title="Le club n'a pas encore publié de règlement" />
        )}
        <div className="actions-stack no-print">
          <Link className="btn btn-ghost btn-block" href="/connexion">
            <Icon name="chev-l" />
            Revenir à la connexion
          </Link>
        </div>
      </main>
    </div>
  );
}
