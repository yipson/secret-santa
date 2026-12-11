"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { loginAdmin, logoutAdmin, missingAdminEnv, requireAdmin } from "@/lib/admin-session";
import { canAdmin } from "@/lib/game-rules";
import { normalizeName } from "@/lib/normalize";
import {
  addToDrawnGame,
  removeFromDrawnGame,
  removeFromUndrawnGame,
  type ChangeResult,
} from "@/lib/game-service";

/** `confirmRedraw`: no hay reasignación mínima; el admin puede aceptar un re-sorteo completo (§7.3). */
export type FormState =
  | { error?: string; ok?: string; confirmRedraw?: { add?: string; remove?: string } }
  | undefined;

/** Traduce el resultado del servicio a un mensaje para el admin. */
function describeChange(result: ChangeResult, verb: "agregado" | "eliminado", confirm: { add?: string; remove?: string }): FormState {
  switch (result.status) {
    case "ok":
      return {
        ok:
          result.mode === "minimal"
            ? `Participante ${verb} con reasignación mínima (solo cambió el amigo secreto de quienes se avisó).`
            : `Participante ${verb} y se realizó un re-sorteo completo.`,
      };
    case "needsRedraw":
      return { error: "No existe una reasignación mínima posible con las restricciones actuales.", confirmRedraw: confirm };
    case "impossible":
      return { error: "No es posible sortear con las restricciones actuales." };
    case "tooFew":
      return { error: "Quedarían muy pocos participantes para mantener el sorteo." };
    case "badState":
      return { error: "El juego cambió de estado; recarga la página." };
  }
}

// ───────── Sesión ─────────

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const user = String(formData.get("user") ?? "");
  const password = String(formData.get("password") ?? "");

  let res: Awaited<ReturnType<typeof loginAdmin>>;
  try {
    res = await loginAdmin(user, password);
  } catch (e) {
    // Un fallo interno (BD inaccesible, variable de entorno ausente…) no debe verse
    // como un 500 en blanco: el detalle queda en los logs del servidor, sin secretos.
    console.error("[admin-login] error interno:", {
      missingEnv: missingAdminEnv(),
      error: e instanceof Error ? `${e.name}: ${e.message}` : String(e),
    });
    return { error: "Error del servidor al iniciar sesión. Revisa la configuración y los logs." };
  }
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

async function addParticipantImpl(
  gameId: string,
  rawName: unknown,
  allowRedraw: boolean,
): Promise<FormState> {
  await requireAdmin();
  const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  if (!canAdmin(game.state, "manageParticipants")) {
    return { error: "No se pueden agregar participantes en este estado." };
  }
  const parsed = nameSchema.safeParse(rawName);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const nameKey = normalizeName(parsed.data);
  const exists = await db.participant.findUnique({
    where: { gameId_nameKey: { gameId, nameKey } },
  });
  if (exists) return { error: "Ya existe un participante con ese nombre." };

  let result: FormState;
  if (game.state === "SORTEADO") {
    // §7.3: reasignación mínima; si no existe, ofrece un re-sorteo completo.
    result = describeChange(
      await addToDrawnGame(gameId, parsed.data, nameKey, allowRedraw),
      "agregado",
      { add: parsed.data },
    );
  } else {
    await db.participant.create({ data: { gameId, displayName: parsed.data, nameKey } });
    result = { ok: "Participante agregado." };
  }
  revalidatePath(`/admin/games/${gameId}`);
  return result;
}

export async function addParticipant(
  gameId: string,
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  return addParticipantImpl(gameId, formData.get("name"), false);
}

/** Tras confirmar: agrega al participante y re-sortea a todos. */
export async function addParticipantWithRedraw(gameId: string, name: string): Promise<FormState> {
  return addParticipantImpl(gameId, name, true);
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

async function removeParticipantImpl(participantId: string, allowRedraw: boolean): Promise<FormState> {
  await requireAdmin();
  const p = await db.participant.findUniqueOrThrow({
    where: { id: participantId },
    include: { game: true },
  });
  if (!canAdmin(p.game.state, "manageParticipants")) {
    return { error: "No se puede eliminar en este estado." };
  }

  let result: FormState;
  if (p.game.state === "SORTEADO") {
    result = describeChange(await removeFromDrawnGame(participantId, allowRedraw), "eliminado", {
      remove: participantId,
    });
  } else {
    await removeFromUndrawnGame(participantId);
    result = { ok: "Participante eliminado." };
  }
  revalidatePath(`/admin/games/${p.gameId}`);
  return result;
}

export async function removeParticipant(participantId: string): Promise<FormState> {
  return removeParticipantImpl(participantId, false);
}

/** Tras confirmar: elimina al participante y re-sortea a todos. */
export async function removeParticipantWithRedraw(participantId: string): Promise<FormState> {
  return removeParticipantImpl(participantId, true);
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
