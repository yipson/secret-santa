import type { GameState } from "@/generated/prisma/client";

/** Valores configurables (spec: "déjalos fáciles de cambiar"). */
export const CONFIG = {
  minParticipantsToDraw: 3,
  maxFailedAttempts: 5,
  lockMinutes: 10,
  revealSeconds: 2,
  pinLength: 4,
  sessionDays: 90,
  adminSessionHours: 12,
} as const;

type Action =
  | "manageParticipants"
  | "editRestrictions"
  | "manageTutors"
  | "draw"
  | "redraw"
  | "reveal"
  | "open";

/** Tabla de §4 / §12.2: en qué estados puede el admin ejecutar cada acción. */
const ALLOWED: Record<Action, GameState[]> = {
  manageParticipants: ["BORRADOR", "ABIERTO", "SORTEADO"],
  editRestrictions: ["BORRADOR", "ABIERTO"],
  manageTutors: ["BORRADOR", "ABIERTO", "SORTEADO"],
  draw: ["ABIERTO"],
  redraw: ["SORTEADO"],
  reveal: ["SORTEADO"],
  open: ["BORRADOR"],
};

export function canAdmin(state: GameState, action: Action): boolean {
  return ALLOWED[action].includes(state);
}

export const STATE_LABEL: Record<GameState, string> = {
  BORRADOR: "Borrador",
  ABIERTO: "Abierto",
  SORTEADO: "Sorteado",
  REVELADO: "Revelado",
};
