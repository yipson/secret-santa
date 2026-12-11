import type { NotificationType } from "@/generated/prisma/client";

/**
 * Texto de cada notificación (§11). Nunca menciona quién es el dador: solo dice
 * "tu amigo secreto", que el receptor ya sabe que existe.
 */
export function notificationText(type: NotificationType, payload: unknown): string {
  const convo =
    payload && typeof payload === "object" && "convo" in payload
      ? (payload as { convo?: unknown }).convo
      : undefined;

  switch (type) {
    case "FRIEND_PROFILE_UPDATED":
      return "Tu amigo secreto actualizó sus preferencias.";
    case "NEW_MESSAGE":
      return convo === "RECEIVER"
        ? "Tienes un mensaje nuevo de quien te tiene como amigo secreto."
        : "Tienes un mensaje nuevo de tu amigo secreto.";
    case "DRAW_DONE":
      return "¡Se realizó el sorteo! Ya tienes amigo secreto.";
    case "ASSIGNMENT_CHANGED":
      return "Tu amigo secreto cambió. Revisa de nuevo quién es.";
    case "GAME_REVEALED":
      return "¡El juego fue revelado! Ya puedes ver todas las asignaciones.";
  }
}
