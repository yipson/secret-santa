"use server";

import { db } from "@/lib/db";
import { getSessionParticipant, getTutees } from "@/lib/participant-session";

export type NavState = {
  tutees: { id: string; name: string }[];
  unread: number;
  revealed: boolean;
};

/**
 * Lo que necesita la barra de pestañas. Devuelve null si no hay sesión en este juego
 * (por eso el layout puede llamarla también en la pantalla de ingreso).
 */
export async function fetchNavState(slug: string): Promise<NavState | null> {
  const me = await getSessionParticipant(slug);
  if (!me) return null;

  const tutees = await getTutees(me.id);
  const unread = await db.notification.count({
    where: { participantId: { in: [me.id, ...tutees.map((t) => t.id)] }, readAt: null },
  });
  return {
    tutees: tutees.map((t) => ({ id: t.id, name: t.displayName })),
    unread,
    revealed: me.game.state === "REVELADO",
  };
}
