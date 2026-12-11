import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { CONFIG } from "@/lib/game-rules";

const COOKIE = "ss_admin";
const ADMIN_ROW = "admin";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET no está definida");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Nombres (nunca valores) de las variables de entorno del admin que faltan. */
export function missingAdminEnv(): string[] {
  return ["DATABASE_URL", "ADMIN_USER", "ADMIN_PASSWORD_HASH", "SESSION_SECRET"].filter(
    (k) => !process.env[k],
  );
}

export async function isAdmin(): Promise<boolean> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return false;
  const [expires, sig] = raw.split(".");
  if (!expires || !sig) return false;
  if (!safeEqual(sig, sign(`admin:${expires}`))) return false;
  return Number(expires) > Date.now();
}

/** Úsalo al inicio de cada página y server action del panel. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin");
}

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function loginAdmin(user: string, password: string): Promise<LoginResult> {
  const row = await db.adminLogin.upsert({
    where: { id: ADMIN_ROW },
    create: { id: ADMIN_ROW },
    update: {},
  });

  if (row.lockedUntil && row.lockedUntil > new Date()) {
    const mins = Math.ceil((row.lockedUntil.getTime() - Date.now()) / 60000);
    return { ok: false, error: `Demasiados intentos. Intenta de nuevo en ${mins} min.` };
  }

  const expectedUser = process.env.ADMIN_USER ?? "";
  const hash = process.env.ADMIN_PASSWORD_HASH ?? "";
  // Se compara siempre el hash para no filtrar por tiempo si el usuario existe.
  const passOk = hash ? await bcrypt.compare(password, hash) : false;
  const userOk = safeEqual(user, expectedUser);

  if (!(userOk && passOk)) {
    const attempts = row.failedAttempts + 1;
    const lock = attempts >= CONFIG.maxFailedAttempts;
    await db.adminLogin.update({
      where: { id: ADMIN_ROW },
      data: {
        failedAttempts: lock ? 0 : attempts,
        lockedUntil: lock ? new Date(Date.now() + CONFIG.lockMinutes * 60000) : null,
      },
    });
    return { ok: false, error: "Usuario o contraseña incorrectos." };
  }

  await db.adminLogin.update({
    where: { id: ADMIN_ROW },
    data: { failedAttempts: 0, lockedUntil: null },
  });

  const expires = Date.now() + CONFIG.adminSessionHours * 3600_000;
  (await cookies()).set(COOKIE, `${expires}.${sign(`admin:${expires}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expires),
  });
  return { ok: true };
}

export async function logoutAdmin(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
