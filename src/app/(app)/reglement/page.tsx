import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { markRulesSeen, publishedRules } from "@/server/services/rules";
import { PrintButton } from "@/components/forms";
import { EmptyState, PageHead } from "@/components/ui";
import { RulesText } from "@/components/rules";
import { formatVersion } from "@/rules/markdown";

export const metadata: Metadata = { title: "Règlement" };

/** Spec 025 — FR-2510, FR-2513, FR-2515 : onglet « Règlement » du portail (version en vigueur, imprimable). */
export default async function RulesPage() {
  const user = await requireUser();
  const rules = await publishedRules();
  if (!rules) {
    return (
      <>
        <PageHead eyebrow="Race jeunes" title="Règlement du club" />
        <EmptyState icon="book" title="Le club n'a pas encore publié de règlement" />
      </>
    );
  }
  // FR-2512 : ouvrir l'onglet vaut lecture ; le bandeau de l'accueil disparaît.
  if (user.role === "PLAYER" && !user.viewedBy) await markRulesSeen(user.id, rules.version);
  return (
    <>
      <PageHead eyebrow="Race jeunes" title="Règlement du club" />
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
  );
}
