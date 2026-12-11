"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/participant-session";
import { afterFailedAttempt, isLocked, isValidPin, minutesLeft } from "@/lib/pin";
import { CONFIG } from "@/lib/game-rules";

export type AuthState = { error?: string } | undefined;

const OPEN_STATES = ["ABIERTO", "SORTEADO", "REVELADO"] as const;

/** Carga y valida al participante: pertenece al juego, el juego admite ingresos y no es tutelado. */
async function loadParticipant(slug: string, participantId: string) {
  const p = await db.participant.findUnique({
    where: { id: participantId },
    include: { game: true, tutoredBy: { select: { id: true } } },
  });
  if (!p || p.game.slug !== slug) return { error: "Participante no encontrado." } as const;
  if (!(OPEN_STATES as readonly string[]).includes(p.game.state)) {
    return { error: "El juego aún no está abierto." } as const;
  }
  if (p.tutoredBy.length > 0) {
    return { error: "Esta persona no inicia sesión; la gestionan sus tutores." } as const;
  }
  return { p } as const;
}

/** Primer ingreso (§5.1): crea el PIN y reclama el nombre. */
export async function claimName(
  slug: string,
  participantId: string,
  _: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const pin = String(formData.get("pin") ?? "");
  const confirm = String(formData.get("pinConfirm") ?? "");
  if (!isValidPin(pin)) return { error: `El PIN debe tener ${CONFIG.pinLength} dígitos numéricos.` };
  if (pin !== confirm) return { error: "Los PIN no coinciden." };

  const loaded = await loadParticipant(slug, participantId);
  if ("error" in loaded) return { error: loaded.error };

  const pinHash = await bcrypt.hash(pin, 10);
  // Atómico: solo uno gana si dos personas reclaman a la vez.
  const { count } = await db.participant.updateMany({
    where: { id: participantId, pinHash: null },
    data: { pinHash, failedPinAttempts: 0, lockedUntil: null },
  });
  if (count === 0) {
    return { error: "Ese nombre ya fue reclamado. Si eres tú, ingresa con tu PIN." };
  }

  await createSession(slug, participantId);
  redirect(`/g/${slug}/perfil`);
}

/** Ingreso en un dispositivo nuevo (§5.3). */
export async function loginWithPin(
  slug: string,
  participantId: string,
  _: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const pin = String(formData.get("pin") ?? "");
  if (!isValidPin(pin)) return { error: `El PIN tiene ${CONFIG.pinLength} dígitos.` };

  const loaded = await loadParticipant(slug, participantId);
  if ("error" in loaded) return { error: loaded.error };
  const { p } = loaded;

  if (!p.pinHash) return { error: "Ese nombre aún no tiene PIN." };
  if (isLocked(p.lockedUntil)) {
    return { error: `Demasiados intentos. Intenta de nuevo en ${minutesLeft(p.lockedUntil!)} min.` };
  }

  if (!(await bcrypt.compare(pin, p.pinHash))) {
    await db.participant.update({
      where: { id: p.id },
      data: afterFailedAttempt(p.failedPinAttempts),
    });
    return { error: "PIN incorrecto." };
  }

  await db.participant.update({
    where: { id: p.id },
    data: { failedPinAttempts: 0, lockedUntil: null },
  });
  await createSession(slug, p.id);
  redirect(`/g/${slug}/perfil`);
}

export async function logout(slug: string) {
  await destroySession(slug);
  redirect(`/g/${slug}`);
}
