import Link from "next/link";
import { EmptyState } from "@/components/ui";
import { getSessionUser } from "@/server/auth/session";
import { ViewAsBanner } from "@/components/view-as";

export const metadata = { title: "Accès refusé" };

export default async function AccesRefuse() {
  // Spec 026, FR-2611 : en mode joueur, l'administration est fermée ; on propose d'y revenir.
  const user = await getSessionUser();
  return (
    <div className="app app-public">
      <main id="main" className="main main-narrow">
        {user?.viewedBy ? <ViewAsBanner pseudo={user.pseudo} /> : null}
        <EmptyState icon="ban" title="Accès refusé">
          <p>Cette page est réservée aux administrateurs.</p>
          <Link className="btn btn-secondary" href="/">
            Retour à l&apos;accueil
          </Link>
        </EmptyState>
      </main>
    </div>
  );
}
