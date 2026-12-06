"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "./ui";
import { BrandMark } from "./brand";
import type { IconName } from "./icons";
import { NewsDot } from "./news";

const NAV: Record<"PLAYER" | "ADMIN", { href: string; icon: IconName; label: string; short?: string; wide?: boolean; exact?: boolean; cta?: boolean }[]> = {
  // Spec 010, FR-1000 : « Saisir », action principale du joueur, est au centre de la barre.
  PLAYER: [
    { href: "/accueil", icon: "home", label: "Accueil" },
    { href: "/classement", icon: "trophy", label: "Classement" },
    { href: "/matchs/nouveau", icon: "plus", label: "Saisir", cta: true },
    { href: "/matchs", icon: "list", label: "Matchs", exact: true },
    { href: "/saisons", icon: "calendar", label: "Saisons" },
    // spec 025 (FR-2510, C-2504) : libellé court sur la barre du bas
    { href: "/reglement", icon: "book", label: "Règlement", short: "Règles" },
  ],
  ADMIN: [
    { href: "/admin", icon: "activity", label: "Suivi", exact: true },
    { href: "/admin/matchs", icon: "ball", label: "Matchs" },
    // spec 021 (v1.18.1) : le classement, par groupe et par équipe, accessible depuis le menu de l'admin
    { href: "/classement", icon: "trophy", label: "Classement" },
    { href: "/admin/joueurs", icon: "users", label: "Joueurs" },
    { href: "/admin/saisons", icon: "calendar", label: "Saisons" },
    { href: "/admin/journal", icon: "journal", label: "Journal" },
    // spec 025 (FR-2500) : rédaction du règlement, après « Journal » ; sur téléphone, depuis « Mon compte »
    // (la barre du bas de l'admin compte déjà six entrées)
    { href: "/admin/reglement", icon: "book", label: "Règlement", wide: true },
  ],
};

export function AppNav({ role, account, version }: { role: "PLAYER" | "ADMIN"; account?: ReactNode; version: string }) {
  const path = usePathname();
  const items = NAV[role];
  const home = items[0]!.href;
  return (
    <nav className="appnav" aria-label="Navigation principale">
      <Link className="nav-brand" href={home}>
        <BrandMark />
      </Link>
      <ul>
        {items.map((item) => {
          const current = item.exact ? path === item.href : path === item.href || path.startsWith(item.href + "/");
          return (
            <li key={item.href} className={item.cta ? "nav-cta-li" : item.wide ? "nav-wide" : undefined}>
              <Link
                href={item.href}
                className={item.cta ? "nav-cta" : undefined}
                aria-label={item.short ? item.label : undefined}
                aria-current={current ? "page" : undefined}>
                {item.cta ? (
                  <span className="nav-cta-ic">
                    <Icon name={item.icon} />
                  </span>
                ) : (
                  <Icon name={item.icon} />
                )}
                {item.short ? (
                  <>
                    <span className="nav-long has-short">{item.label}</span>
                    <span className="nav-short">{item.short}</span>
                  </>
                ) : (
                  <span>{item.label}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="nav-account">
        {/* Spec 018 : version installée, lien vers la page « Nouveautés » (grand écran). */}
        <Link className="nav-version" href="/nouveautes" aria-current={path === "/nouveautes" ? "page" : undefined}>
          <Icon name="spark" />
          <span>Nouveautés</span>
          <span className="nav-version-num">v{version}</span>
          <NewsDot version={version} />
        </Link>
        {account}
      </div>
    </nav>
  );
}
