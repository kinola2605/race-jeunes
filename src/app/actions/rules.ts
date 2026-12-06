"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/server/auth/session";
import { discardRulesDraft, draftFromVersion, publishRules, saveRulesDraft, startFromTemplate } from "@/server/services/rules";
import { UserError } from "@/server/services/common";
import { run, str } from "./util";

const PATH = "/admin/reglement";
/** Garde-fou de taille avant toute analyse (la limite métier, 30 000 caractères, est contrôlée ensuite). */
const Content = z.string().max(200_000, "Le texte est beaucoup trop long.");

function content(fd: FormData): string {
  const parsed = Content.safeParse(str(fd, "content"));
  if (!parsed.success) throw new UserError(parsed.error.issues[0]!.message);
  return parsed.data;
}

function refresh() {
  revalidatePath("/reglement");
  revalidatePath("/reglement-du-club");
  revalidatePath(PATH);
}

/** Spec 025 — FR-2503 : enregistrer le brouillon. */
export async function saveRulesDraftAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(PATH, async () => {
    await saveRulesDraft(admin, content(fd));
    refresh();
    return "Brouillon enregistré. Il n'est pas visible des joueurs tant qu'il n'est pas publié.";
  });
}

/** Spec 025 — FR-2503, FR-2505 : publier (le texte est enregistré même si la publication est refusée). */
export async function publishRulesAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(PATH, async () => {
    const version = await publishRules(admin, content(fd));
    refresh();
    return `Version ${version} publiée : les joueurs la voient dans l'onglet « Règlement ».`;
  });
}

/** Spec 025 — FR-2504 : partir du modèle. */
export async function startFromTemplateAction(): Promise<void> {
  const admin = await requireAdmin();
  await run(PATH, async () => {
    await startFromTemplate(admin);
    refresh();
    return "Modèle chargé : remplacez les repères entre crochets, puis publiez.";
  });
}

/** Spec 025 — FR-2503 : abandonner le brouillon. */
export async function discardRulesDraftAction(): Promise<void> {
  const admin = await requireAdmin();
  await run(PATH, async () => {
    await discardRulesDraft(admin);
    refresh();
    return "Brouillon abandonné.";
  });
}

/** Spec 025 — FR-2503 : repartir d'une version publiée. */
export async function draftFromVersionAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  await run(PATH, async () => {
    const version = z.coerce.number().int().positive().safeParse(str(fd, "version"));
    if (!version.success) throw new UserError("Version introuvable.");
    await draftFromVersion(admin, version.data);
    refresh();
    return `Brouillon repris de la version ${version.data}.`;
  });
}
