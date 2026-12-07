import { stopViewAsAction } from "@/app/actions/view-as";
import { SubmitButton } from "@/components/forms";
import { Icon } from "@/components/ui";

/** Spec 026, FR-2603 : bandeau permanent du mode joueur, avec le retour à l'administration. */
export function ViewAsBanner({ pseudo }: { pseudo: string }) {
  return (
    <div className="view-as-banner no-print" role="region" aria-label="Mode joueur">
      <Icon name="eye" />
      <p className="grow mb-0">
        <strong>Mode joueur</strong> : vous voyez l&apos;application comme <strong>{pseudo}</strong>. Rien n&apos;est
        enregistré en son nom.
      </p>
      <form action={stopViewAsAction}>
        <SubmitButton className="btn btn-secondary btn-sm" pendingLabel="Retour…">
          Revenir à l&apos;administration
        </SubmitButton>
      </form>
    </div>
  );
}
