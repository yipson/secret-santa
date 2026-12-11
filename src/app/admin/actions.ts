"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { loginAdmin, logoutAdmin, requireAdmin } from "@/lib/admin-session";
import { canAdmin } from "@/lib/game-rules";
import { normalizeName } from "@/lib/normalize";

export type FormState = { error?: string; ok?: string } | undefined;

// ───────── Sesión ─────────

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const user = String(formData.get("user") ?? "");
  const password = String(formData.get("password") ?? "");
  const res = await loginAdmin(user, password);
  if (!res.ok) return { error: res.error };
  redirect("/admin");
}

export async function logout() {
  await logoutAdmin();
  redirect("/admin");
}

// ───────── Juegos ─────────

const gameSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(100),
});

function newSlug(): string {
  return randomBytes(6).toString("base64url");
}

export async function createGame(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = gameSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const game = await db.game.create({ data: { name: parsed.data.name, slug: newSlug() } });
  redirect(`/admin/games/${game.id}`);
}

export async function deleteGame(gameId: string) {
  await requireAdmin();
  await db.game.delete({ where: { id: gameId } });
  redirect("/admin");
}

export async function openGame(gameId: string) {
  await requireAdmin();
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  if (!canAdmin(game.state, "open")) return;
  await db.game.update({ where: { id: gameId }, data: { state: "ABIERTO" } });
  revalidatePath(`/admin/games/${gameId}`);
}

// ───────── Participantes ─────────

const nameSchema = z.string().trim().min(1, "El nombre es obligatorio").max(80);

export async function addParticipant(
  gameId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  if (!canAdmin(game.state, "manageParticipants")) {
    return { error: "No se pueden agregar participantes en este estado." };
  }
  // Agregar en SORTEADO requiere reasignación mínima (fase 7).
  if (game.state === "SORTEADO") {
    return { error: "Agregar participantes después del sorteo aún no está disponible." };
  }
  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const nameKey = normalizeName(parsed.data);
  const exists = await db.participant.findUnique({
    where: { gameId_nameKey: { gameId, nameKey } },
  });
  if (exists) return { error: "Ya existe un participante con ese nombre." };

  await db.participant.create({ data: { gameId, displayName: parsed.data, nameKey } });
  revalidatePath(`/admin/games/${gameId}`);
  return { ok: "Participante agregado." };
}

export async function renameParticipant(
  participantId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const p = await db.participant.findUniqueOrThrow({
    where: { id: participantId },
    include: { game: true },
  });
  if (!canAdmin(p.game.state, "manageParticipants")) {
    return { error: "No se puede editar en este estado." };
  }
  const parsed = nameSchema.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const nameKey = normalizeName(parsed.data);
  const clash = await db.participant.findFirst({
    where: { gameId: p.gameId, nameKey, NOT: { id: p.id } },
  });
  if (clash) return { error: "Ya existe un participante con ese nombre." };

  await db.participant.update({
    where: { id: p.id },
    data: { displayName: parsed.data, nameKey },
  });
  revalidatePath(`/admin/games/${p.gameId}`);
  return { ok: "Nombre actualizado." };
}

export async function removeParticipant(participantId: string) {
  await requireAdmin();
  const p = await db.participant.findUniqueOrThrow({
    where: { id: participantId },
    include: { game: true },
  });
  // Salir en SORTEADO requiere reasignación mínima (fase 7).
  if (p.game.state === "SORTEADO" || !canAdmin(p.game.state, "manageParticipants")) return;
  await db.participant.delete({ where: { id: p.id } });
  revalidatePath(`/admin/games/${p.gameId}`);
}

/** "Liberar nombre / resetear PIN" (§5.4): conserva perfil y asignación. */
export async function resetPin(participantId: string) {
  await requireAdmin();
  const p = await db.participant.findUniqueOrThrow({ where: { id: participantId } });
  await db.$transaction([
    db.session.deleteMany({ where: { participantId } }),
    db.participant.update({
      where: { id: participantId },
      data: { pinHash: null, failedPinAttempts: 0, lockedUntil: null },
    }),
  ]);
  revalidatePath(`/admin/games/${p.gameId}`);
}
