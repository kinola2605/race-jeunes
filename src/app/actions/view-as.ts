"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadSessionUser } from "@/server/auth/session";
import { startViewAs, stopViewAs } from "@/server/services/view-as";
import { UserError } from "@/server/services/common";
import { str } from "./util";

/** Spec 026, FR-2600 à FR-2602 : « Voir en mode joueur » depuis la fiche du joueur. */
export async function startViewAsAction(fd: FormData): Promise<void> {
  // lecture sans cache : la page de destination est rendue dans la même requête (voir loadSessionUser)
  const admin = await loadSessionUser();
  if (!admin || admin.mustChangePassword || admin.role !== "ADMIN") redirect("/acces-refuse");
  const playerId = str(fd, "playerId");
  try {
    await startViewAs(admin, playerId);
  } catch (e) {
    if (e instanceof UserError) redirect(`/admin/joueurs/${encodeURIComponent(playerId)}?erreur=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath("/", "layout"); // la mise en page commune (navigation, bandeau) change aussi
  redirect("/accueil");
}

/** Spec 026, FR-2604 : « Revenir à l'administration », sur la fiche du joueur. */
export async function stopViewAsAction(): Promise<void> {
  const user = await loadSessionUser();
  if (!user?.viewedBy) redirect("/");
  await stopViewAs(user.viewedBy, user.pseudo);
  revalidatePath("/", "layout");
  redirect(`/admin/joueurs/${user.id}`);
}
