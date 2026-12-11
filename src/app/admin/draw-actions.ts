"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { computeDraw, isValidPairing } from "@/lib/draw";
import { CONFIG, canAdmin } from "@/lib/game-rules";
import type { FormState } from "./actions";

async function runDraw(gameId: string, mode: "draw" | "redraw"): Promise<FormState> {
  await requireAdmin();
  const game = await db.game.findUniqueOrThrow({
    where: { id: gameId },
    include: { participants: { select: { id: true } }, restrictions: true },
  });
  if (!canAdmin(game.state, mode)) {
    return { error: mode === "draw" ? "El juego debe estar Abierto para sortear." : "Solo se puede re-sortear un juego Sorteado." };
  }

  const ids = game.participants.map((p) => p.id);
  if (ids.length < CONFIG.minParticipantsToDraw) {
    return { error: `Se necesitan al menos ${CONFIG.minParticipantsToDraw} participantes.` };
  }

  const restrictions = game.restrictions.map((r) => ({
    giverId: r.giverId,
    forbiddenReceiverId: r.forbiddenReceiverId,
  }));
  const pairing = computeDraw(ids, restrictions);
  // Si falla, no se toca nada (el estado y las asignaciones previas se conservan).
  if (!pairing || !isValidPairing(ids, restrictions, pairing)) {
    return { error: "No es posible sortear con las restricciones actuales." };
  }

  const expectedState = game.state;
  const ok = await db.$transaction(async (tx) => {
    // Evita doble sorteo por doble clic o dos pestañas: solo avanza si el estado no cambió.
    const claimed = await tx.game.updateMany({
      where: { id: gameId, state: expectedState },
      data: { state: "SORTEADO" },
    });
    if (claimed.count === 0) return false;

    // Sin histórico (§7.2): se borran asignaciones y chats anteriores.
    await tx.assignment.deleteMany({ where: { gameId } });
    await tx.message.deleteMany({ where: { gameId } });
    await tx.assignment.createMany({
      data: [...pairing].map(([giverId, receiverId]) => ({ gameId, giverId, receiverId })),
    });
    // §11: DRAW_DONE para todos (los de tutelados los ven sus tutores).
    await tx.notification.createMany({
      data: ids.map((participantId) => ({ participantId, type: "DRAW_DONE" as const })),
    });
    return true;
  });
  if (!ok) return { error: "El juego cambió de estado; recarga la página." };

  revalidatePath(`/admin/games/${gameId}`);
  return { ok: mode === "draw" ? "¡Sorteo realizado!" : "Re-sorteo realizado." };
}

export async function drawGame(gameId: string): Promise<FormState> {
  return runDraw(gameId, "draw");
}

export async function redrawGame(gameId: string): Promise<FormState> {
  return runDraw(gameId, "redraw");
}
