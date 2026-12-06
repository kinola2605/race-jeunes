import Link from "next/link";
import { parseRules, type Inline } from "@/rules/markdown";

/**
 * Spec 025 — rendu du règlement, identique dans l'aperçu de l'admin et dans la lecture (FR-2501).
 * Uniquement des éléments React : le texte est échappé, jamais de HTML brut. Les liens externes s'ouvrent sans
 * transmettre la page d'origine (rel="noopener noreferrer").
 */
function Inlines({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((p, i) => {
        if (p.href) {
          if (p.href.startsWith("/")) {
            return (
              <Link key={i} href={p.href}>
                {p.text}
              </Link>
            );
          }
          const external = p.href.startsWith("https:");
          return (
            <a key={i} href={p.href} {...(external ? { rel: "noopener noreferrer", target: "_blank" } : {})}>
              {p.text}
              {external ? <span className="sr-only"> (nouvelle fenêtre)</span> : null}
            </a>
          );
        }
        if (p.style === "strong") return <strong key={i}>{p.text}</strong>;
        if (p.style === "em") return <em key={i}>{p.text}</em>;
        return <span key={i}>{p.text}</span>;
      })}
    </>
  );
}

export function RulesText({ text }: { text: string }) {
  const blocks = parseRules(text);
  return (
    <div className="rules-text">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h1":
            return (
              <h2 key={i} id={b.id}>
                <Inlines parts={b.content} />
              </h2>
            );
          case "h2":
            return (
              <h3 key={i} id={b.id}>
                <Inlines parts={b.content} />
              </h3>
            );
          case "p":
            return (
              <p key={i}>
                <Inlines parts={b.content} />
              </p>
            );
          default: {
            const Tag = b.kind;
            return (
              <Tag key={i}>
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Inlines parts={item} />
                  </li>
                ))}
              </Tag>
            );
          }
        }
      })}
    </div>
  );
}
