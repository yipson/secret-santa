import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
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
