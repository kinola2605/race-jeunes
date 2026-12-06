import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { Icon } from "@/components/ui";
import { LoginForm } from "./login-form";
import { getBrand } from "@/brand";
import { needsInstallation } from "@/server/services/installation";
import { hasPublishedRules } from "@/server/services/rules";

export const metadata: Metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

/**
 * E01 — page publique, centrée dans la fenêtre (spec 017). Aucun lien d'inscription (FR-002).
 * Sans admin, renvoi vers l'installation (spec 016). Une session au mot de passe temporaire n'y renvoie pas.
 */
export default async function ConnexionPage() {
  const user = await getSessionUser();
  // Session au mot de passe temporaire : la mire reste accessible (mot de passe temporaire oublié, autre compte).
  if (user && !user.mustChangePassword) redirect(user.role === "ADMIN" ? "/admin" : "/accueil");
  if (await needsInstallation()) redirect("/installation");
  const [brand, rules] = await Promise.all([getBrand(), hasPublishedRules()]);
  return (
    <main id="main" className="auth">
      <div className="auth-inner">
        <div className="auth-card">
          <div className="auth-head">
            <img className="logo-on-dark" src={brand.logoDark} alt="" width={96} height={96} />
            <img className="logo-on-light" src={brand.logoLight} alt="" width={96} height={96} />
            {brand.clubName ? <span className="eyebrow">{brand.clubName}</span> : null}
            <h1 className="page-title">{brand.appName}</h1>
            <p className="lead small">Connectez-vous avec le pseudo remis par votre club.</p>
          </div>
          <LoginForm />
          <div className="auth-help">
            <details>
              <summary>
                Mot de passe oublié ?
                <Icon name="chev-d" />
              </summary>
              <p>Demandez une réinitialisation à l&apos;administrateur du club : il vous remettra un mot de passe temporaire.</p>
            </details>
            <details>
              <summary>
                Pas encore de compte ?
                <Icon name="chev-d" />
              </summary>
              <p>Les comptes sont créés uniquement par le club. Adressez-vous à votre enseignant·e.</p>
            </details>
          </div>
          {/* Spec 025 (FR-2511, FR-2513) : lien masqué tant qu'aucun règlement n'est publié. */}
          {rules ? (
            <p className="auth-rules">
              <Link href="/reglement-du-club">
                <Icon name="book" />
                Lire le règlement du club
              </Link>
            </p>
          ) : null}
        </div>
        <p className="auth-note">
          <Icon name="shield" />
          <span>Aucune donnée personnelle collectée, aucun cookie de suivi.</span>
        </p>
      </div>
    </main>
  );
}
