"use server";

import { db } from "@/lib/db";
import { toChatDTO, type ChatDTO, type ChatRole } from "@/lib/chat-dto";
import { notificationText } from "@/lib/notification-text";
import { getTutees, requireActor, requireParticipant } from "@/lib/participant-session";

const MAX_BODY = 1000;

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const isRole = (r: string): r is ChatRole => r === "GIVER" || r === "RECEIVER";

/** Pareja (dador, receptor) del chat de `targetId` según el rol que juega en él. */
async function findPair(gameId: string, targetId: string, role: ChatRole) {
  const a = await db.assignment.findFirst({
    where: role === "GIVER" ? { gameId, giverId: targetId } : { gameId, receiverId: targetId },
  });
  return a ? { giverId: a.giverId, receiverId: a.receiverId } : null;
}

// ───────── Chat ─────────

/** Lee la conversación de `targetId` (él mismo o un tutelado) en el rol dado. */
export async function fetchChat(
  slug: string,
  targetId: string,
  role: string,
): Promise<Result<ChatDTO>> {
  if (!isRole(role)) return { ok: false, error: "Conversación no válida." };
  const { me, target } = await requireActor(slug, targetId);
  const state = me.game.state;
  if (state !== "SORTEADO" && state !== "REVELADO") {
    return { ok: false, error: "El chat se habilita con el sorteo." };
  }

  const pair = await findPair(me.gameId, target.id, role);
  if (!pair) return { ok: false, error: "Aún no hay conversación." };

  const [rows, giver, receiver] = await Promise.all([
    db.message.findMany({
      where: { gameId: me.gameId, giverId: pair.giverId, receiverId: pair.receiverId },
      orderBy: { createdAt: "asc" },
      take: 300,
    }),
    db.participant.findUniqueOrThrow({ where: { id: pair.giverId }, select: { displayName: true } }),
    db.participant.findUniqueOrThrow({ where: { id: pair.receiverId }, select: { displayName: true } }),
  ]);

  // Al abrir la conversación, sus avisos de "mensaje nuevo" quedan leídos.
  await db.notification.updateMany({
    where: { participantId: target.id, type: "NEW_MESSAGE", readAt: null, payload: { equals: { convo: role } } },
    data: { readAt: new Date() },
  });

  return {
    ok: true,
    // toChatDTO decide qué nombres e identificadores pueden salir (§10.2).
    data: toChatDTO({
      viewerRole: role,
      state,
      rows,
      giverName: giver.displayName,
      receiverName: receiver.displayName,
    }),
  };
}

export async function sendMessage(
  slug: string,
  targetId: string,
  role: string,
  body: string,
): Promise<Result<null>> {
  if (!isRole(role)) return { ok: false, error: "Conversación no válida." };
  const text = body.trim();
  if (!text) return { ok: false, error: "Escribe un mensaje." };
  if (text.length > MAX_BODY) return { ok: false, error: `Máximo ${MAX_BODY} caracteres.` };

  const { me, target } = await requireActor(slug, targetId);
  if (me.game.state !== "SORTEADO") {
    return { ok: false, error: "El chat ya no admite mensajes nuevos." };
  }
  const pair = await findPair(me.gameId, target.id, role);
  if (!pair) return { ok: false, error: "Aún no hay conversación." };

  await db.message.create({
    data: {
      gameId: me.gameId,
      giverId: pair.giverId,
      receiverId: pair.receiverId,
      authorRole: role,
      // Puede ser el tutor escribiendo por su tutelado; nunca sale al cliente.
      sentByParticipantId: me.id,
      body: text,
    },
  });

  // Aviso a la otra parte, sin identificar a nadie. Se agrupa: si ya hay uno sin leer, no se duplica.
  const otherId = role === "GIVER" ? pair.receiverId : pair.giverId;
  const convo: ChatRole = role === "GIVER" ? "RECEIVER" : "GIVER";
  const pending = await db.notification.findFirst({
    where: { participantId: otherId, type: "NEW_MESSAGE", readAt: null, payload: { equals: { convo } } },
    select: { id: true },
  });
  if (!pending) {
    await db.notification.create({
      data: { participantId: otherId, type: "NEW_MESSAGE", payload: { convo } },
    });
  }
  return { ok: true, data: null };
}

// ───────── Notificaciones ─────────

export type NotificationDTO = {
  id: string;
  text: string;
  read: boolean;
  createdAt: string;
  /** Solo para NEW_MESSAGE: qué conversación abrir. */
  convo?: ChatRole;
};

export async function fetchNotifications(
  slug: string,
  targetId: string,
): Promise<Result<NotificationDTO[]>> {
  const { target } = await requireActor(slug, targetId);
  const rows = await db.notification.findMany({
    where: { participantId: target.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return {
    ok: true,
    data: rows.map((n) => {
      const convo =
        n.type === "NEW_MESSAGE" && n.payload && typeof n.payload === "object"
          ? (n.payload as { convo?: string }).convo
          : undefined;
      return {
        id: n.id,
        text: notificationText(n.type, n.payload),
        read: n.readAt !== null,
        createdAt: n.createdAt.toISOString(),
        ...(convo && isRole(convo) ? { convo } : {}),
      };
    }),
  };
}

/** Marca una (`id`) o todas (`"all"`) como leídas. */
export async function markRead(slug: string, targetId: string, id: string): Promise<Result<null>> {
  const { target } = await requireActor(slug, targetId);
  await db.notification.updateMany({
    where: { participantId: target.id, readAt: null, ...(id === "all" ? {} : { id }) },
    data: { readAt: new Date() },
  });
  return { ok: true, data: null };
}

/** Total sin leer del usuario y de sus tutelados (para el contador de la barra). */
export async function fetchUnreadTotal(slug: string): Promise<number> {
  const me = await requireParticipant(slug);
  const tutees = await getTutees(me.id);
  return db.notification.count({
    where: { participantId: { in: [me.id, ...tutees.map((t) => t.id)] }, readAt: null },
  });
}
