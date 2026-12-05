import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui";
import {
  ALL,
  PAGE_SIZES,
  pageWindow,
  pageHref,
  type ColumnDef,
  type OpenList,
  type PageInfo,
} from "@/listing";
import { AnchorFocus, AutoSubmit } from "./client";

/**
 * Spec 020 — composants communs des listes : en-têtes triables, ligne de filtres, résumé, pagination et panneau
 * « Filtrer et trier ». Tout fonctionne sans JavaScript (liens et formulaires GET) ; AutoSubmit l'améliore.
 */

function Hidden({ fields }: { fields: readonly [string, string][] }) {
  return (
    <>
      {fields.map(([k, v], i) => (
        <input key={`${k}-${i}`} type="hidden" name={k} value={v} />
      ))}
    </>
  );
}

/** Formulaire des filtres d'un tableau : ses champs sont dans les cellules, reliés par l'attribut form. */
function FilterForm<R>({ list, id }: { list: OpenList<R>; id: string }) {
  return (
    <form id={id} className="list-form" method="get" action={list.base}>
      <Hidden fields={list.hidden} />
      <button className="btn btn-secondary btn-sm list-submit" type="submit">
        <Icon name="filter" />
        Filtrer
      </button>
      <Suspense>
        <AutoSubmit formId={id} />
      </Suspense>
    </form>
  );
}

/** Champ de filtre d'une colonne (FR-2020, FR-2021). */
export function FilterField<R>({
  list,
  col,
  form,
  variant,
}: {
  list: OpenList<R>;
  col: ColumnDef<R>;
  form?: string;
  variant: "cell" | "panel";
}) {
  const f = list.state.filters[col.key];
  const name = list.names.filter(col.key);
  const label = `Filtrer la colonne ${col.label}`;
  if (col.filter === "text") {
    const v = f?.kind === "text" ? f.text : "";
    const input = (
      <input
        className="input"
        type="search"
        name={name}
        form={form}
        defaultValue={v}
        data-v={v}
        maxLength={60}
        aria-label={variant === "cell" ? label : undefined}
        placeholder={variant === "cell" ? "Contient…" : undefined}
        autoComplete="off"
      />
    );
    return variant === "cell" ? (
      input
    ) : (
      <label className="field">
        <span className="field-label">{col.label}</span>
        {input}
      </label>
    );
  }
  if (col.filter === "choice") {
    const options = list.options(col);
    if (options.length === 0) return null;
    const on = f?.kind === "choice" ? f.values : [];
    const boxes = (
      <>
        {col.defaultChoice?.length ? (
          <input
            type="hidden"
            name={name}
            value={ALL}
            form={form}
            data-default={col.defaultChoice.join(",")}
          />
        ) : null}
        {options.map((o) => (
          <label key={o.value} className="chip">
            <input
              type="checkbox"
              name={name}
              value={o.value}
              form={form}
              defaultChecked={on.includes(o.value)}
              data-c={on.includes(o.value) ? "1" : "0"}
            />
            {o.label}
          </label>
        ))}
      </>
    );
    if (variant === "panel")
      return (
        <fieldset className="field filter-set">
          <legend className="field-label">{col.label}</legend>
          <div className="chips">{boxes}</div>
        </fieldset>
      );
    const summary =
      on.length === 0
        ? "Tous"
        : on.length === 1
          ? (options.find((o) => o.value === on[0])?.label ?? on[0])
          : `${on.length} choix`;
    return (
      <details className="filter-pop">
        <summary className="input" aria-label={`${label} : ${summary}`}>
          <span className="filter-pop-text">{summary}</span>
        </summary>
        <div className="filter-pop-body" role="group" aria-label={label}>
          {boxes}
        </div>
      </details>
    );
  }
  if (col.filter === "range" || col.filter === "dateRange") {
    const type = col.filter === "range" ? "number" : "date";
    const min =
      f && (f.kind === "range" || f.kind === "dateRange") && f.min !== undefined ? String(f.min) : "";
    const max =
      f && (f.kind === "range" || f.kind === "dateRange") && f.max !== undefined ? String(f.max) : "";
    const words = col.filter === "range" ? ["min", "max"] : ["du", "au"];
    const inputs = (
      <span className="range">
        <input
          className="input"
          type={type}
          name={`${name}.min`}
          form={form}
          defaultValue={min}
          data-v={min}
          aria-label={`${col.label} : ${col.filter === "range" ? "minimum" : "à partir du"}`}
          placeholder={words[0]}
          inputMode={type === "number" ? "numeric" : undefined}
        />
        <input
          className="input"
          type={type}
          name={`${name}.max`}
          form={form}
          defaultValue={max}
          data-v={max}
          aria-label={`${col.label} : ${col.filter === "range" ? "maximum" : "jusqu'au"}`}
          placeholder={words[1]}
          inputMode={type === "number" ? "numeric" : undefined}
        />
      </span>
    );
    return variant === "cell" ? (
      inputs
    ) : (
      <fieldset className="field filter-set">
        <legend className="field-label">{col.label}</legend>
        {inputs}
      </fieldset>
    );
  }
  return null;
}

export interface TableColumn {
  /** clé d'une colonne de la liste, ou d'une colonne d'affichage (actions) */
  key: string;
  /** libellé d'une colonne d'affichage ; les colonnes de la liste prennent le leur */
  label?: ReactNode;
  className?: string;
}

/** En-tête triable (FR-2010, FR-2011). */
function SortTh<R>({ list, col, className }: { list: OpenList<R>; col: ColumnDef<R>; className?: string }) {
  const dir = list.sortDir(col.key);
  return (
    <th
      scope="col"
      className={className}
      aria-sort={dir ? (dir === "asc" ? "ascending" : "descending") : undefined}
    >
      <Link className={`th-sort${dir ? " is-on" : ""}`} href={list.sortHref(col.key)} scroll={false}>
        {col.label}
        <span className="th-arrow" aria-hidden="true">
          {dir === "asc" ? "▲" : dir === "desc" ? "▼" : "↕"}
        </span>
        <span className="sr-only">
          {dir ? ` (trié, ordre ${dir === "asc" ? "croissant" : "décroissant"} ; inverser)` : " (trier)"}
        </span>
      </Link>
    </th>
  );
}

/** Tableau d'une liste : en-têtes triables, ligne de filtres sous les en-têtes (FR-2021). */
export function ListTable<R>({
  list,
  columns,
  caption,
  children,
  className = "table-wrap hide-mobile",
  controls = true,
}: {
  list: OpenList<R>;
  columns: readonly TableColumn[];
  caption: string;
  children: ReactNode;
  className?: string;
  /** false : en-têtes simples, sans tri ni filtre (classement « chacun son rang », FR-2072) */
  controls?: boolean;
}) {
  const formId = `${list.anchor}-f`;
  const defs = new Map(list.def.columns.map((c) => [c.key, c]));
  const hasFilters = controls && columns.some((c) => defs.get(c.key)?.filter);
  return (
    <div className={className}>
      {hasFilters ? <FilterForm list={list} id={formId} /> : null}
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const d = defs.get(c.key);
              if (controls && d?.sort)
                return <SortTh key={c.key} list={list} col={d} className={c.className} />;
              return (
                <th key={c.key} scope="col" className={c.className}>
                  {d ? d.label : c.label}
                </th>
              );
            })}
          </tr>
          {hasFilters ? (
            <tr className="filter-cells">
              {columns.map((c) => {
                const d = defs.get(c.key);
                return (
                  <td key={c.key}>
                    {d?.filter ? <FilterField list={list} col={d} form={formId} variant="cell" /> : null}
                  </td>
                );
              })}
            </tr>
          ) : null}
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Panneau « Filtrer et trier » (FR-2040) : tri et filtres dans un second formulaire. */
function ListPanel<R>({ list, className }: { list: OpenList<R>; className?: string }) {
  const id = `${list.anchor}-p`;
  const sortable = list.def.columns.filter((c) => c.sort);
  const filterable = list.def.columns.filter(
    (c) => c.filter && (c.filter !== "choice" || list.options(c).length > 0),
  );
  const n = list.active.length;
  const current = `${list.state.sort.dir === "desc" ? "-" : ""}${list.state.sort.key}`;
  return (
    <details className={`list-panel${className ? ` ${className}` : ""}`}>
      <summary className="btn btn-secondary btn-sm">
        <Icon name="sliders" />
        Filtrer et trier{n > 0 ? ` (${n})` : ""}
      </summary>
      <form id={id} className="list-panel-body" method="get" action={list.base}>
        <Hidden fields={list.hiddenNoSort} />
        {sortable.length > 0 ? (
          <label className="field">
            <span className="field-label">Trier par</span>
            <select
              className="select"
              name={list.names.sort}
              defaultValue={current}
              data-v={current}
              data-default={`${list.def.defaultSort.dir === "desc" ? "-" : ""}${list.def.defaultSort.key}`}
            >
              {sortable.flatMap((c) => [
                <option key={`${c.key}+`} value={c.key}>
                  {c.label} — croissant
                </option>,
                <option key={`${c.key}-`} value={`-${c.key}`}>
                  {c.label} — décroissant
                </option>,
              ])}
            </select>
          </label>
        ) : null}
        {filterable.map((c) => (
          <FilterField key={c.key} list={list} col={c} variant="panel" />
        ))}
        <div className="actions">
          <button className="btn btn-primary btn-sm" type="submit">
            Appliquer
          </button>
          {n > 0 ? (
            <Link className="btn btn-ghost btn-sm" href={list.clearHref}>
              Effacer les filtres
            </Link>
          ) : null}
        </div>
        <Suspense>
          <AutoSubmit formId={id} live={false} />
        </Suspense>
      </form>
    </details>
  );
}

const plural = (n: number, noun: readonly [string, string]) => (n > 1 ? noun[1] : noun[0]);

/** Résumé : nombre de lignes, filtres actifs supprimables, « Effacer les filtres » (FR-2023). */
function ListSummary<R>({
  list,
  page,
  unfiltered,
}: {
  list: OpenList<R>;
  page: PageInfo;
  unfiltered: number;
}) {
  const filtered = list.active.length > 0;
  return (
    <div className="list-summary">
      <p id={list.anchor} className="list-count" tabIndex={-1} aria-live="polite">
        <strong>{page.total}</strong> {plural(page.total, list.def.noun)}
        {filtered && unfiltered !== page.total ? ` sur ${unfiltered}` : ""}
      </p>
      {filtered ? (
        <ul className="list-active" aria-label="Filtres actifs">
          {list.active.map((a) => (
            <li key={a.key}>
              <Link
                className="chip is-on"
                href={a.href}
                scroll={false}
                aria-label={`Retirer le filtre ${a.label} : ${a.text}`}
              >
                {a.label} : {a.text}
                <Icon name="x" />
              </Link>
            </li>
          ))}
          <li>
            <Link className="link small" href={list.clearHref} scroll={false}>
              Effacer les filtres
            </Link>
          </li>
        </ul>
      ) : null}
      <Suspense>
        <AnchorFocus id={list.anchor} />
      </Suspense>
    </div>
  );
}

/** Pagination (FR-2030, FR-2031, FR-2041) : masquée tant que la liste tient dans la plus petite page. */
export function Pager<R>({ list, page }: { list: OpenList<R>; page: PageInfo }) {
  const sizes = list.def.sizes ?? PAGE_SIZES;
  if (page.total <= sizes[0]!) return null;
  const nums = pageWindow(page.page, page.pages);
  const formId = `${list.anchor}-s`;
  return (
    <nav className="pager" aria-label="Pagination">
      <span className="pager-info">
        {page.from}–{page.to} sur {page.total}
      </span>
      {page.pages > 1 ? (
        <ul className="pager-links">
          <li>
            {page.page > 1 ? (
              <Link className="pager-btn" href={pageHref(list, page.page - 1)} rel="prev">
                <Icon name="chev-l" />
                <span>Précédent</span>
              </Link>
            ) : (
              <span className="pager-btn is-off" aria-hidden="true">
                <Icon name="chev-l" />
                <span>Précédent</span>
              </span>
            )}
          </li>
          {nums.map((n, i) =>
            n === "…" ? (
              <li key={`g${i}`} className="pager-num pager-gap" aria-hidden="true">
                …
              </li>
            ) : (
              <li key={n} className="pager-num">
                <Link
                  className="pager-btn"
                  href={pageHref(list, n)}
                  aria-current={n === page.page ? "page" : undefined}
                  aria-label={`Page ${n}`}
                >
                  {n}
                </Link>
              </li>
            ),
          )}
          <li className="pager-compact" aria-hidden="true">
            {page.page} / {page.pages}
          </li>
          <li>
            {page.page < page.pages ? (
              <Link className="pager-btn" href={pageHref(list, page.page + 1)} rel="next">
                <span>Suivant</span>
                <Icon name="chev-r" />
              </Link>
            ) : (
              <span className="pager-btn is-off" aria-hidden="true">
                <span>Suivant</span>
                <Icon name="chev-r" />
              </span>
            )}
          </li>
        </ul>
      ) : null}
      <form id={formId} className="pager-size" method="get" action={list.base}>
        <Hidden fields={list.hidden.filter(([k]) => k !== list.names.size)} />
        <label>
          <span className="small subtle">Par page</span>{" "}
          <select
            className="select select-sm"
            name={list.names.size}
            defaultValue={String(page.size)}
            data-v={String(page.size)}
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-ghost btn-sm list-submit" type="submit">
          OK
        </button>
        <Suspense>
          <AutoSubmit formId={formId} />
        </Suspense>
      </form>
    </nav>
  );
}

/**
 * Cadre d'une liste : résumé et panneau « Filtrer et trier » au-dessus, pagination en dessous. Le panneau est
 * réservé au téléphone quand la liste a un tableau (« mobile »), ou affiché partout pour les listes en cartes.
 */
export function ListFrame<R>({
  list,
  page,
  unfiltered,
  panel = "mobile",
  children,
  empty,
}: {
  list: OpenList<R>;
  page: PageInfo;
  unfiltered: number;
  panel?: "mobile" | "always" | "none";
  children: ReactNode;
  empty?: ReactNode;
}) {
  const filtered = list.active.length > 0;
  return (
    <div className="list-frame">
      <div className="list-head">
        <ListSummary list={list} page={page} unfiltered={unfiltered} />
        {panel !== "none" ? (
          <ListPanel list={list} className={panel === "mobile" ? "hide-tablet-up" : undefined} />
        ) : null}
      </div>
      {page.total === 0 && filtered ? (
        <div className="list-none">
          <p className="muted mb-0">Aucune ligne ne correspond à ces filtres.</p>
          <Link className="link" href={list.clearHref} scroll={false}>
            Effacer les filtres
          </Link>
        </div>
      ) : page.total === 0 && empty ? (
        empty
      ) : null}
      {children}
      <Pager list={list} page={page} />
    </div>
  );
}
