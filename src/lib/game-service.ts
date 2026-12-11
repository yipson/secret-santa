import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { computeDraw, isValidPairing, type Pairing } from "@/lib/draw";
import { CONFIG } from "@/lib/game-rules";
import { reassignOnEntry, reassignOnExit, type Reassignment } from "@/lib/reassign";

type Tx = Prisma.TransactionClient;

export type ChangeResult =
  | { status: "ok"; mode: "minimal" | "redraw" }
  | { status: "needsRedraw" }
  | { status: "impossible" }
  | { status: "tooFew" }
  | { status: "badState" };

/** Se lanza dentro de la transacción para deshacerla y devolver un resultado limpio. */
class Rollback extends Error {
  constructor(readonly result: ChangeResult) {
    super(result.status);
  }
}

async function loadPairing(tx: Tx, gameId: string): Promise<Pairing> {
  const rows = await tx.assignment.findMany({ where: { gameId } });
  return new Map(rows.map((a) => [a.giverId, a.receiverId]));
}

async function loadRestrictions(tx: Tx, gameId: string) {
  const rows = await tx.restriction.findMany({ where: { gameId } });
  return rows.map((r) => ({ giverId: r.giverId, forbiddenReceiverId: r.forbiddenReceiverId }));
}

async function writePairing(tx: Tx, gameId: string, pairing: Pairing) {
  await tx.assignment.deleteMany({ where: { gameId } });
  await tx.assignment.createMany({
    data: [...pairing].map(([giverId, receiverId]) => ({ gameId, giverId, receiverId })),
  });
}

/** §10.4: borra los chats de parejas que dejaron de existir (los demás se conservan). */
async function dropChats(tx: Tx, gameId: string, pairs: [string, string][]) {
  if (pairs.length === 0) return;
  await tx.message.deleteMany({
    where: { gameId, OR: pairs.map(([giverId, receiverId]) => ({ giverId, receiverId })) },
  });
}

async function notify(tx: Tx, ids: string[], type: "ASSIGNMENT_CHANGED" | "DRAW_DONE") {
  if (ids.length === 0) return;
  await tx.notification.createMany({ data: ids.map((participantId) => ({ participantId, type })) });
}

/** Re-sorteo completo dentro de una transacción (§7.2). Lanza Rollback si es imposible. */
async function fullRedraw(tx: Tx, gameId: string, ids: string[]) {
  const restrictions = await loadRestrictions(tx, gameId);
  const pairing = computeDraw(ids, restrictions);
  if (!pairing || !isValidPairing(ids, restrictions, pairing)) {
    throw new Rollback({ status: "impossible" });
  }
  await tx.message.deleteMany({ where: { gameId } });
  await writePairing(tx, gameId, pairing);
  await notify(tx, ids, "DRAW_DONE");
}

async function run(fn: (tx: Tx) => Promise<ChangeResult>): Promise<ChangeResult> {
  try {
    return await db.$transaction(fn);
  } catch (e) {
    if (e instanceof Rollback) return e.result;
    throw e;
  }
}

function changedPairs(before: Pairing, r: Reassignment): [string, string][] {
  return r.changedGivers.flatMap((g): [string, string][] => {
    const old = before.get(g);
    return old ? [[g, old]] : [];
  });
}

/**
 * Entra un participante a un juego ya sorteado (§7.3). Si no hay reasignación
 * mínima y `allowRedraw` es false, no hace nada y devuelve needsRedraw.
 */
export async function addToDrawnGame(
  gameId: string,
  displayName: string,
  nameKey: string,
  allowRedraw: boolean,
): Promise<ChangeResult> {
  return run(async (tx) => {
    const game = await tx.game.findUniqueOrThrow({ where: { id: gameId } });
    if (game.state !== "SORTEADO") return { status: "badState" };

    const created = await tx.participant.create({ data: { gameId, displayName, nameKey } });
    const before = await loadPairing(tx, gameId);
    const restrictions = await loadRestrictions(tx, gameId);

    const r = reassignOnEntry(before, created.id, restrictions);
    if (r) {
      if (!isValidPairing([...before.keys(), created.id], restrictions, r.pairing)) throw new Error("Reasignación inválida");
      await dropChats(tx, gameId, changedPairs(before, r));
      await writePairing(tx, gameId, r.pairing);
      await notify(tx, r.changedGivers, "ASSIGNMENT_CHANGED");
      await notify(tx, [created.id], "DRAW_DONE");
      return { status: "ok", mode: "minimal" };
    }

    if (!allowRedraw) throw new Rollback({ status: "needsRedraw" });
    await fullRedraw(tx, gameId, [...before.keys(), created.id]);
    return { status: "ok", mode: "redraw" };
  });
}

/**
 * Sale un participante de un juego ya sorteado (§7.3). Limpia sus tutorías,
 * restricciones, asignaciones y mensajes [SUPUESTO de la spec].
 */
export async function removeFromDrawnGame(
  participantId: string,
  allowRedraw: boolean,
): Promise<ChangeResult> {
  return run(async (tx) => {
    const p = await tx.participant.findUniqueOrThrow({
      where: { id: participantId },
      include: { game: true },
    });
    const gameId = p.gameId;
    if (p.game.state !== "SORTEADO") return { status: "badState" };

    const before = await loadPairing(tx, gameId);
    const remaining = [...before.keys()].filter((id) => id !== participantId);
    if (remaining.length < CONFIG.minParticipantsToDraw) throw new Rollback({ status: "tooFew" });

    const restrictions = (await loadRestrictions(tx, gameId)).filter(
      (r) => r.giverId !== participantId && r.forbiddenReceiverId !== participantId,
    );

    const r = reassignOnExit(before, participantId, restrictions);

    // Limpieza común: el participante, sus restricciones y sus chats.
    await tx.restriction.deleteMany({
      where: { gameId, OR: [{ giverId: participantId }, { forbiddenReceiverId: participantId }] },
    });
    await tx.message.deleteMany({
      where: { gameId, OR: [{ giverId: participantId }, { receiverId: participantId }] },
    });
    await tx.participant.delete({ where: { id: participantId } }); // cascada: tutorías, sesiones, notificaciones

    if (r) {
      if (!isValidPairing(remaining, restrictions, r.pairing)) throw new Error("Reasignación inválida");
      await dropChats(tx, gameId, changedPairs(before, r));
      await writePairing(tx, gameId, r.pairing);
      await notify(tx, r.changedGivers, "ASSIGNMENT_CHANGED");
      return { status: "ok", mode: "minimal" };
    }

    if (!allowRedraw) throw new Rollback({ status: "needsRedraw" });
    await fullRedraw(tx, gameId, remaining);
    return { status: "ok", mode: "redraw" };
  });
}

/** Salida antes del sorteo: borra al participante y todo lo que lo referencia. */
export async function removeFromUndrawnGame(participantId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const p = await tx.participant.findUniqueOrThrow({ where: { id: participantId } });
    await tx.restriction.deleteMany({
      where: {
        gameId: p.gameId,
        OR: [{ giverId: participantId }, { forbiddenReceiverId: participantId }],
      },
    });
    await tx.participant.delete({ where: { id: participantId } });
  });
}

/**
 * El admin revela el juego (§4): SORTEADO → REVELADO y aviso GAME_REVEALED a todos
 * (los de tutelados los ven sus tutores). No hay vuelta atrás.
 */
export async function revealGame(gameId: string): Promise<{ status: "ok" | "badState" }> {
  return db.$transaction(async (tx) => {
    // Solo avanza si sigue SORTEADO: evita doble revelación por doble clic.
    const claimed = await tx.game.updateMany({
      where: { id: gameId, state: "SORTEADO" },
      data: { state: "REVELADO" },
    });
    if (claimed.count === 0) return { status: "badState" as const };

    const people = await tx.participant.findMany({ where: { gameId }, select: { id: true } });
    await tx.notification.createMany({
      data: people.map((p) => ({ participantId: p.id, type: "GAME_REVEALED" as const })),
    });
    return { status: "ok" as const };
  });
}

export type RevealedAssignment = {
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
};

/**
 * Todas las asignaciones (§8.5). Devuelve null salvo que el juego esté REVELADO:
 * es el único punto por donde el listado completo puede salir del servidor.
 */
export async function listRevealedAssignments(gameId: string): Promise<RevealedAssignment[] | null> {
  const game = await db.game.findUnique({ where: { id: gameId }, select: { state: true } });
  if (game?.state !== "REVELADO") return null;

  const [assignments, people] = await Promise.all([
    db.assignment.findMany({ where: { gameId } }),
    db.participant.findMany({ where: { gameId }, select: { id: true, displayName: true } }),
  ]);
  const name = new Map(people.map((p) => [p.id, p.displayName]));

  return assignments
    .map((a) => ({
      giverId: a.giverId,
      giverName: name.get(a.giverId) ?? "—",
      receiverId: a.receiverId,
      receiverName: name.get(a.receiverId) ?? "—",
    }))
    .sort((x, y) => x.giverName.localeCompare(y.giverName, "es"));
}
