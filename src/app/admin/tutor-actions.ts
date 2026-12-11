"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { canAdmin } from "@/lib/game-rules";
import { validateRestriction, validateTutorship } from "@/lib/tutorship";
import type { FormState } from "./actions";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "");

// ───────── Tutorías ─────────

export async function addTutorship(
  gameId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const tutorId = text(formData, "tutorId");
  const tutoredId = text(formData, "tutoredId");
  if (!tutorId || !tutoredId) return { error: "Elige tutor y tutelado." };

  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  if (!canAdmin(game.state, "manageTutors")) return { error: "No se pueden gestionar tutores en este estado." };

  const [tutor, tutored] = await Promise.all([
    db.participant.findUnique({ where: { id: tutorId } }),
    db.participant.findUnique({ where: { id: tutoredId } }),
  ]);
  if (!tutor || !tutored) return { error: "Participante no encontrado." };

  const [tutorIsTutored, tutoredIsTutor, existing] = await Promise.all([
    db.tutorship.count({ where: { tutoredId: tutorId } }),
    db.tutorship.count({ where: { tutorId: tutoredId } }),
    db.tutorship.findUnique({ where: { tutorId_tutoredId: { tutorId, tutoredId } } }),
  ]);

  const error = validateTutorship({
    tutorId,
    tutoredId,
    sameGame: tutor.gameId === gameId && tutored.gameId === gameId,
    tutorIsTutored: tutorIsTutored > 0,
    tutoredIsTutor: tutoredIsTutor > 0,
    alreadyExists: !!existing,
  });
  if (error) return { error };

  await db.$transaction([
    db.tutorship.create({ data: { tutorId, tutoredId } }),
    // §6: restricción automática tutelado ↛ tutor. Si ya había una manual, se respeta.
    db.restriction.createMany({
      data: [{ gameId, giverId: tutoredId, forbiddenReceiverId: tutorId, auto: true }],
      skipDuplicates: true,
    }),
    // §9 [SUPUESTO]: el tutelado no inicia sesión; se anulan su PIN y sus sesiones.
    db.session.deleteMany({ where: { participantId: tutoredId } }),
    db.participant.update({
      where: { id: tutoredId },
      data: { pinHash: null, failedPinAttempts: 0, lockedUntil: null },
    }),
  ]);

  revalidatePath(`/admin/games/${gameId}`);
  return { ok: `${tutor.displayName} ahora es tutor/a de ${tutored.displayName}.` };
}

export async function removeTutorship(tutorshipId: string) {
  await requireAdmin();
  const t = await db.tutorship.findUniqueOrThrow({
    where: { id: tutorshipId },
    include: { tutor: { include: { game: true } } },
  });
  const game = t.tutor.game;
  if (!canAdmin(game.state, "manageTutors")) return;

  await db.$transaction([
    db.tutorship.delete({ where: { id: t.id } }),
    // Solo desaparece la restricción automática; una manual equivalente se conserva.
    db.restriction.deleteMany({
      where: { gameId: game.id, giverId: t.tutoredId, forbiddenReceiverId: t.tutorId, auto: true },
    }),
  ]);
  revalidatePath(`/admin/games/${game.id}`);
}

// ───────── Restricciones manuales ─────────

export async function addRestriction(
  gameId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const giverId = text(formData, "giverId");
  const forbiddenReceiverId = text(formData, "forbiddenReceiverId");
  if (!giverId || !forbiddenReceiverId) return { error: "Elige ambos participantes." };

  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  if (!canAdmin(game.state, "editRestrictions")) {
    return { error: "Las restricciones no se pueden editar en este estado." };
  }

  const found = await db.participant.count({
    where: { gameId, id: { in: [giverId, forbiddenReceiverId] } },
  });
  const error = validateRestriction({
    giverId,
    forbiddenReceiverId,
    sameGame: found === (giverId === forbiddenReceiverId ? 1 : 2),
  });
  if (error) return { error };

  const { count } = await db.restriction.createMany({
    data: [{ gameId, giverId, forbiddenReceiverId }],
    skipDuplicates: true,
  });
  revalidatePath(`/admin/games/${gameId}`);
  return count === 0 ? { error: "Esa restricción ya existe." } : { ok: "Restricción agregada." };
}

export async function removeRestriction(restrictionId: string) {
  await requireAdmin();
  const r = await db.restriction.findUniqueOrThrow({
    where: { id: restrictionId },
    include: { game: true },
  });
  // Las automáticas se gestionan quitando la tutoría.
  if (r.auto || !canAdmin(r.game.state, "editRestrictions")) return;
  await db.restriction.delete({ where: { id: r.id } });
  revalidatePath(`/admin/games/${r.gameId}`);
}
