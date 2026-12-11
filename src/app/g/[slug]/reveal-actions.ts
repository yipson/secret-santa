"use server";

import type { Participant } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireActor } from "@/lib/participant-session";
import type { ProfileData } from "@/lib/profile";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
type Friend = { ok: true; friend: Participant } | { ok: false; error: string };

/** Asignación de `targetId` como dador, solo si el juego ya fue sorteado. */
async function friendOf(slug: string, targetId: string): Promise<Friend> {
  const { me, target } = await requireActor(slug, targetId);
  if (me.game.state !== "SORTEADO" && me.game.state !== "REVELADO") {
    return { ok: false, error: "El sorteo aún no se ha realizado." };
  }
  const assignment = await db.assignment.findUnique({
    where: { gameId_giverId: { gameId: me.gameId, giverId: target.id } },
  });
  if (!assignment) return { ok: false, error: "Aún no tienes amigo secreto asignado." };
  const friend = await db.participant.findUnique({ where: { id: assignment.receiverId } });
  if (!friend) return { ok: false, error: "Aún no tienes amigo secreto asignado." };
  return { ok: true, friend };
}

/** Botón 1 (§8.2): SOLO el nombre. El cliente lo oculta a los 2 s. */
export async function revealFriendName(
  slug: string,
  targetId: string,
): Promise<Result<{ name: string }>> {
  const r = await friendOf(slug, targetId);
  if (!r.ok) return r;
  return { ok: true, data: { name: r.friend.displayName } };
}

/** Botón 2 (§8.3): SOLO los campos del perfil, sin nombre ni id. */
export async function revealFriendPreferences(
  slug: string,
  targetId: string,
): Promise<Result<ProfileData>> {
  const r = await friendOf(slug, targetId);
  if (!r.ok) return r;
  const f = r.friend;
  return {
    ok: true,
    data: {
      sweetsPreferred: f.sweetsPreferred,
      giftInfo: f.giftInfo,
      allergies: f.allergies,
      sizes: f.sizes,
      dislikes: f.dislikes,
      wishLinks: f.wishLinks,
    },
  };
}
