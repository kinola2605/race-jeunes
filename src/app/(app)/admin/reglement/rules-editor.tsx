"use client";
import { useRef, useState } from "react";
import { SubmitButton } from "@/components/forms";
import { Icon } from "@/components/ui";
import { RulesText } from "@/components/rules";
import { RULES_MAX_LENGTH, checkRules, placeholders } from "@/rules/markdown";
import { publishRulesAction, saveRulesDraftAction } from "@/app/actions/rules";

type Tool = { label: string; text: string; apply: (sel: string) => { before: string; middle: string; after: string } };

/** Lignes sélectionnées préfixées (titres, listes). */
const linePrefix = (prefix: (i: number) => string, fallback: string) => (sel: string) => ({
  before: "",
  middle: (sel || fallback)
    .split("\n")
    .map((l, i) => prefix(i) + l.replace(/^(#{1,2}\s+|[-*]\s+|\d{1,3}[.)]\s+)/, ""))
    .join("\n"),
  after: "",
});

const TOOLS: Tool[] = [
  { label: "Titre", text: "T1", apply: linePrefix(() => "# ", "Titre") },
  { label: "Sous-titre", text: "T2", apply: linePrefix(() => "## ", "Sous-titre") },
  { label: "Gras", text: "G", apply: (sel) => ({ before: "**", middle: sel || "texte en gras", after: "**" }) },
  { label: "Italique", text: "I", apply: (sel) => ({ before: "*", middle: sel || "texte en italique", after: "*" }) },
  { label: "Liste à puces", text: "•", apply: linePrefix(() => "- ", "élément") },
  { label: "Liste numérotée", text: "1.", apply: linePrefix((i) => `${i + 1}. `, "élément") },
  { label: "Lien", text: "Lien", apply: (sel) => ({ before: "[", middle: sel || "texte du lien", after: "](https://)" }) },
];

/** Spec 025 — FR-2501, FR-2502 : éditeur à mise en forme simple, compteur et aperçu exact. */
export function RulesEditor({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const area = useRef<HTMLTextAreaElement>(null);
  const length = Array.from(text).length;
  const errors = checkRules(text);
  const left = placeholders(text);

  function apply(tool: Tool) {
    const el = area.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end } = el;
    const { before, middle, after } = tool.apply(text.slice(start, end));
    const next = text.slice(0, start) + before + middle + after + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + middle.length);
    });
  }

  return (
    <form className="rules-editor">
      <div className="rules-panes">
        <div className="case">
          <label className="case-title" htmlFor="rules-content">
            Texte du règlement
          </label>
          <div className="rules-toolbar" role="toolbar" aria-label="Mise en forme" aria-controls="rules-content">
            {TOOLS.map((t) => (
              <button key={t.label} type="button" className="btn btn-ghost btn-sm" aria-label={t.label} title={t.label} onClick={() => apply(t)}>
                <span aria-hidden="true" className={t.label === "Gras" ? "strong" : t.label === "Italique" ? "em" : undefined}>
                  {t.text}
                </span>
              </button>
            ))}
          </div>
          <textarea
            ref={area}
            className="textarea rules-input"
            id="rules-content"
            name="content"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby="rules-count rules-syntax rules-pii"
            aria-invalid={errors.length ? true : undefined}
            spellCheck
          />
          <p id="rules-count" className={`small ${length > RULES_MAX_LENGTH ? "rules-over" : "muted"}`} aria-live="polite">
            {length.toLocaleString("fr-FR")} / {RULES_MAX_LENGTH.toLocaleString("fr-FR")} caractères
          </p>
          <details className="small muted" id="rules-syntax">
            <summary>Mise en forme</summary>
            <ul>
              <li>
                <code># Titre</code>, <code>## Sous-titre</code>
              </li>
              <li>
                <code>- puce</code>, <code>1. élément numéroté</code>
              </li>
              <li>
                <code>**gras**</code>, <code>*italique*</code>
              </li>
              <li>
                <code>[texte](https://…)</code> ou <code>[texte](/classement)</code> : adresses https:// et pages de
                l&apos;application seulement. Pas d&apos;image ni de code HTML.
              </li>
            </ul>
          </details>
        </div>
        <section className="case" aria-labelledby="t-preview">
          <h2 className="case-title" id="t-preview">
            Aperçu
          </h2>
          {errors.length || left.length ? (
            <div className="alert alert-warn mb-4" role="status">
              <Icon name="alert" />
              <div className="alert-body small">
                {errors.map((e) => (
                  <p key={e}>{e}</p>
                ))}
                {left.length ? (
                  <p>
                    Repères à remplacer avant de publier : <strong>{left.join(", ")}</strong>
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
          <div className="rules-preview">
            {text.trim() ? <RulesText text={text} /> : <p className="muted small">Le texte mis en forme s&apos;affiche ici.</p>}
          </div>
        </section>
      </div>
      <div className="row mt-4">
        <SubmitButton className="btn btn-secondary" formAction={saveRulesDraftAction} pendingLabel="Enregistrement…">
          <Icon name="check" />
          Enregistrer le brouillon
        </SubmitButton>
        <SubmitButton formAction={publishRulesAction} pendingLabel="Publication…">
          <Icon name="upload" />
          Publier
        </SubmitButton>
      </div>
    </form>
  );
}
