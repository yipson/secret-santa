import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { CONFIG } from "@/lib/game-rules";

// Una cookie por juego: la misma persona puede estar en varios juegos a la vez.
const cookieName = (slug: string) => `ss_p_${slug}`;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(slug: string, participantId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + CONFIG.sessionDays * 86400_000);
  await db.session.create({
    data: { participantId, tokenHash: hashToken(token), expiresAt },
  });
  (await cookies()).set(cookieName(slug), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Participante autenticado en el juego `slug`, o null. Valida que la sesión pertenezca a ese juego. */
export async function getSessionParticipant(slug: string) {
  const token = (await cookies()).get(cookieName(slug))?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { participant: { include: { game: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  if (session.participant.game.slug !== slug) return null;
  return session.participant;
}

export async function destroySession(slug: string): Promise<void> {
  const jar = await cookies();
  const token = jar.get(cookieName(slug))?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(cookieName(slug));
}

/** Para páginas y acciones: devuelve al participante o redirige al inicio del juego. */
export async function requireParticipant(slug: string) {
  const me = await getSessionParticipant(slug);
  if (!me) redirect(`/g/${slug}`);
  return me;
}

/** Tutelados de `tutorId` (para las pestañas extra del perfil del tutor, §9). */
export async function getTutees(tutorId: string) {
  const rows = await db.tutorship.findMany({
    where: { tutorId },
    orderBy: { tutored: { displayName: "asc" } },
    select: { tutored: { select: { id: true, displayName: true } } },
  });
  return rows.map((r) => r.tutored);
}

/**
 * Participante sobre el que el usuario autenticado puede actuar: él mismo o uno
 * de sus tutelados. Es la comprobación de permisos de §13; redirige si no aplica.
 */
export async function requireActor(slug: string, targetId: string) {
  const me = await requireParticipant(slug);
  if (targetId === me.id) return { me, target: me, isTutee: false as const };

  const link = await db.tutorship.findUnique({
    where: { tutorId_tutoredId: { tutorId: me.id, tutoredId: targetId } },
    include: { tutored: { include: { game: true } } },
  });
  if (!link || link.tutored.gameId !== me.gameId) redirect(`/g/${slug}/perfil`);
  return { me, target: link.tutored, isTutee: true as const };
}
