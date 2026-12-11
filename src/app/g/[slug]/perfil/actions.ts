"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/participant-session";
import { parseWishLinks, profileTextSchema } from "@/lib/profile";

export type ProfileState = { error?: string; ok?: string; warning?: string } | undefined;

/** Guarda el perfil de `targetId`: el propio o el de un tutelado (§9). */
export async function saveProfile(
  slug: string,
  targetId: string,
  _: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const { me, target } = await requireActor(slug, targetId);
  if (me.game.state === "BORRADOR") return { error: "El juego aún no está abierto." };

  const text = profileTextSchema.safeParse({
    sweetsPreferred: String(formData.get("sweetsPreferred") ?? ""),
    giftInfo: String(formData.get("giftInfo") ?? ""),
    allergies: String(formData.get("allergies") ?? ""),
    sizes: String(formData.get("sizes") ?? ""),
    dislikes: String(formData.get("dislikes") ?? ""),
  });
  if (!text.success) return { error: text.error.issues[0].message };

  // Los links inválidos se omiten; el resto del perfil se guarda igual.
  const { links, rejected } = parseWishLinks(String(formData.get("wishLinks") ?? ""));

  await db.participant.update({
    where: { id: target.id },
    data: { ...text.data, wishLinks: links },
  });

  // §11: avisar al dador (si ya hay sorteo). El texto no revela nada nuevo.
  const assignment = await db.assignment.findFirst({
    where: { gameId: me.gameId, receiverId: target.id },
    select: { giverId: true },
  });
  if (assignment) {
    await db.notification.create({
      data: { participantId: assignment.giverId, type: "FRIEND_PROFILE_UPDATED" },
    });
  }

  revalidatePath(`/g/${slug}`, "layout");
  return {
    ok: "Perfil guardado.",
    ...(rejected.length > 0 && { warning: `Se omitieron links no válidos: ${rejected.join(", ")}` }),
  };
}
