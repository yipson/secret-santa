import { CONFIG } from "@/lib/game-rules";

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${CONFIG.pinLength}}$`).test(pin);
}

export function isLocked(lockedUntil: Date | null, now = new Date()): boolean {
  return !!lockedUntil && lockedUntil > now;
}

export function minutesLeft(lockedUntil: Date, now = new Date()): number {
  return Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 60000));
}

/** Estado a guardar tras un PIN incorrecto: al llegar al máximo, bloquea y reinicia el contador. */
export function afterFailedAttempt(
  currentAttempts: number,
  now = new Date(),
): { failedPinAttempts: number; lockedUntil: Date | null } {
  const attempts = currentAttempts + 1;
  if (attempts >= CONFIG.maxFailedAttempts) {
    return {
      failedPinAttempts: 0,
      lockedUntil: new Date(now.getTime() + CONFIG.lockMinutes * 60000),
    };
  }
  return { failedPinAttempts: attempts, lockedUntil: null };
}
