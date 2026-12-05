import type { Metadata } from "next";
import { Fragment } from "react";
import { requireUser } from "@/server/auth/session";
import { APP_VERSION, publishedReleases } from "@/server/releases";
import type { Inline, Release, Section, UserCategory } from "@/releases/changelog";
import { Icon, PageHead } from "@/components/ui";
import { MarkNewsSeen } from "@/components/news";
import type { IconName } from "@/components/icons";

export const metadata: Metadata = { title: "Nouveautés" };

const CATEGORY_ICON: Record<UserCategory, IconName> = {
  Nouveautés: "spark",
  Améliorations: "sliders",
  Corrections: "check",
  Sécurité: "shield",
};

function formatReleaseDate(date: string | null): string | null {
  if (!date) return null;
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function Text({ content }: { content: Inline[] }) {
  return (
    <>
      {content.map((part, i) =>
        part.style === "strong" ? <strong key={i}>{part.text}</strong> : part.style === "code" ? <code key={i}>{part.text}</code> : <Fragment key={i}>{part.text}</Fragment>,
      )}
    </>
  );
}

function Blocks({ section }: { section: Section }) {
  const out: React.ReactNode[] = [];
  let items: React.ReactNode[] = [];
  const flush = () => {
    if (items.length) out.push(<ul key={`ul-${out.length}`}>{items}</ul>);
    items = [];
  };
  section.blocks.forEach((b, i) => {
    if (b.kind === "li") {
      items.push(
        <li key={i}>
          <Text content={b.content} />
        </li>,
      );
    } else {
      flush();
      out.push(
        <p key={i}>
          <Text content={b.content} />
        </p>,
      );
    }
  });
  flush();
  return <>{out}</>;
}

/** Sections d'une version, regroupées par catégorie (Nouveautés, Améliorations, Corrections, Sécurité). */
function ReleaseBody({ release, level }: { release: Release; level: 2 | 3 }) {
  if (release.sections.length === 0) {
    return <p className="small muted mb-0">Mises à jour techniques, sans changement visible dans l&apos;application.</p>;
  }
  const groups = release.sections.reduce<{ category: UserCategory; sections: Section[] }[]>((acc, s) => {
    const last = acc[acc.length - 1];
    if (last?.category === s.category) last.sections.push(s);
    else acc.push({ category: s.category, sections: [s] });
    return acc;
  }, []);
  const H = level === 2 ? "h2" : "h3";
  const Sub = level === 2 ? "h3" : "h4";
  return (
    <div className="release">
      {groups.map((g) => (
        <section key={g.category} className="release-group">
          <H className="release-cat">
            <Icon name={CATEGORY_ICON[g.category]} />
            {g.category}
          </H>
          {g.sections.map((s, i) => (
            <div key={i} className="release-part">
              {s.title ? <Sub className="release-title">{s.title}</Sub> : null}
              <Blocks section={s} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** Spec 018 — ce que contient la version installée, puis l'historique des versions. */
export default async function NouveautesPage() {
  await requireUser();
  const releases = publishedReleases();
  const current = releases.find((r) => r.version === APP_VERSION) ?? releases[0];
  const older = releases.filter((r) => r !== current);
  const date = formatReleaseDate(current?.date ?? null);
  return (
    <>
      <MarkNewsSeen version={APP_VERSION} />
      <PageHead eyebrow="Nouveautés" title={`Version ${APP_VERSION}`} lead={date ? `Publiée le ${date}. Voici ce qu'elle apporte.` : "Voici ce qu'apporte cette version."} />
      {current ? (
        <section className="case" aria-label={`Contenu de la version ${current.version}`}>
          <ReleaseBody release={current} level={2} />
        </section>
      ) : null}

      {older.length ? (
        <section className="mt-8" aria-labelledby="t-anciennes">
          <h2 className="case-title" id="t-anciennes">
            Versions précédentes
          </h2>
          <div className="cases">
            {older.map((r) => (
              <details key={r.version} className="case fold">
                <summary>
                  <span className="release-sum">
                    <strong>Version {r.version}</strong>
                    {r.date ? <span className="small subtle">{formatReleaseDate(r.date)}</span> : null}
                  </span>
                  <Icon name="chev-d" />
                </summary>
                <ReleaseBody release={r} level={3} />
              </details>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
