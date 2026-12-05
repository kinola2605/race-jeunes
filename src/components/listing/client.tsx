"use client";
import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const isText = (el: Element) =>
  el instanceof HTMLInputElement && (el.type === "search" || el.type === "text");
/** Nombre ou date : appliqué pendant la saisie, après une pause un peu plus longue. */
const isTyped = (el: Element) =>
  el instanceof HTMLInputElement && (el.type === "number" || el.type === "date");

/**
 * Spec 020, FR-2002 — formulaire de filtres « vivant » : sans JavaScript, le formulaire GET et son bouton suffisent.
 * Avec JavaScript : application dès qu'un choix ou une plage change, 400 ms après la frappe d'un texte, adresse
 * nettoyée des champs vides, navigation sans rechargement ; les champs reprennent la valeur rendue par le serveur
 * (attributs data-v / data-c) après chaque navigation, sauf celui qui a le focus.
 */
export function AutoSubmit({ formId, live = true }: { formId: string; live?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    form.dataset.js = "1";
    let timer: number | undefined;
    const go = () => {
      const p = new URLSearchParams();
      for (const [k, v] of new FormData(form))
        if (typeof v === "string" && v.trim() !== "") p.append(k, v.trim());
      // « * » (tous) ne sert qu'à vider un filtre qui a une valeur par défaut ; le choix par défaut lui-même est omis
      for (const el of Array.from(form.elements)) {
        // un menu (le tri du panneau) resté sur sa valeur par défaut n'apparaît pas dans l'adresse
        if (el instanceof HTMLSelectElement && el.dataset.default !== undefined) {
          if (p.get(el.name) === el.dataset.default) p.delete(el.name);
          continue;
        }
        if (!(el instanceof HTMLInputElement) || el.type !== "hidden" || el.dataset.default === undefined)
          continue;
        const picked = p.getAll(el.name).filter((v) => v !== "*");
        const def = el.dataset.default.split(",");
        p.delete(el.name);
        if (picked.length === 0) p.append(el.name, "*");
        else if (picked.length !== def.length || picked.some((v) => !def.includes(v)))
          for (const v of picked) p.append(el.name, v);
      }
      const qs = p.toString();
      router.push(`${form.getAttribute("action") ?? ""}${qs ? `?${qs}` : ""}`, { scroll: false });
    };
    const ours = (t: EventTarget | null): t is HTMLInputElement | HTMLSelectElement =>
      (t instanceof HTMLInputElement || t instanceof HTMLSelectElement) && t.form === form;
    const onSubmit = (e: SubmitEvent) => {
      e.preventDefault();
      window.clearTimeout(timer);
      form.closest("details")?.removeAttribute("open");
      go();
    };
    const onChange = (e: Event) => {
      if (!live || !ours(e.target) || isText(e.target)) return;
      window.clearTimeout(timer);
      // une date ou un nombre se saisit en plusieurs frappes : petite pause avant d'appliquer
      timer = window.setTimeout(go, isTyped(e.target) ? 500 : 0);
    };
    const onInput = (e: Event) => {
      if (!live || !ours(e.target) || !(isText(e.target) || isTyped(e.target))) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(go, isText(e.target) ? 400 : 500);
    };
    form.addEventListener("submit", onSubmit);
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    return () => {
      window.clearTimeout(timer);
      form.removeEventListener("submit", onSubmit);
      document.removeEventListener("change", onChange);
      document.removeEventListener("input", onInput);
    };
  }, [formId, live, router]);

  // Après une navigation (puce, « Effacer », lien partagé) : les champs reprennent l'état rendu par le serveur.
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    for (const el of Array.from(form.elements)) {
      if (el === document.activeElement) continue;
      if (el instanceof HTMLInputElement && el.type === "checkbox" && el.dataset.c !== undefined)
        el.checked = el.dataset.c === "1";
      else if (
        (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) &&
        el.dataset.v !== undefined
      )
        el.value = el.dataset.v;
    }
  }, [formId, params]);

  return null;
}

/** FR-2034 : après un changement de page, le focus va sur le résumé de la liste (lecteurs d'écran). */
export function AnchorFocus({ id }: { id: string }) {
  const params = useSearchParams();
  const path = usePathname();
  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    document.getElementById(id)?.focus({ preventScroll: true });
  }, [id, params, path]);
  return null;
}

/** FR-2050 : case « Tout cocher » des lignes de la page ; absente sans JavaScript. */
export function CheckAll({ name, label }: { name: string; label: string }) {
  // vrai seulement dans le navigateur, après hydratation
  const ready = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!ready) return null;
  return (
    <label className="check-all">
      <input
        type="checkbox"
        onChange={(e) => {
          const scope = e.currentTarget.closest("[data-check-scope]");
          scope
            ?.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${CSS.escape(name)}"]`)
            .forEach((c) => {
              if (!c.disabled) c.checked = e.currentTarget.checked;
            });
        }}
      />
      {label}
    </label>
  );
}
