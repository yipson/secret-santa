import { describe, expect, it } from "vitest";
import { afterFailedAttempt, isLocked, isValidPin, minutesLeft } from "./pin";

describe("isValidPin", () => {
  it("acepta exactamente 4 dígitos", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("0000")).toBe(true);
  });
  it("rechaza otros formatos", () => {
    for (const p of ["123", "12345", "12a4", "", " 123", "12 4"]) {
      expect(isValidPin(p)).toBe(false);
    }
  });
});

describe("afterFailedAttempt (caso borde §16.8)", () => {
  const now = new Date("2026-12-24T10:00:00Z");

  it("cuenta intentos sin bloquear antes del límite", () => {
    expect(afterFailedAttempt(0, now)).toEqual({ failedPinAttempts: 1, lockedUntil: null });
    expect(afterFailedAttempt(3, now)).toEqual({ failedPinAttempts: 4, lockedUntil: null });
  });

  it("al 5.º fallo bloquea 10 minutos y reinicia el contador", () => {
    const r = afterFailedAttempt(4, now);
    expect(r.failedPinAttempts).toBe(0);
    expect(r.lockedUntil).toEqual(new Date("2026-12-24T10:10:00Z"));
  });
});

describe("isLocked / minutesLeft", () => {
  const now = new Date("2026-12-24T10:00:00Z");
  it("detecta bloqueo vigente y vencido", () => {
    expect(isLocked(new Date("2026-12-24T10:05:00Z"), now)).toBe(true);
    expect(isLocked(new Date("2026-12-24T09:59:00Z"), now)).toBe(false);
    expect(isLocked(null, now)).toBe(false);
  });
  it("redondea los minutos hacia arriba", () => {
    expect(minutesLeft(new Date("2026-12-24T10:00:30Z"), now)).toBe(1);
    expect(minutesLeft(new Date("2026-12-24T10:09:10Z"), now)).toBe(10);
  });
});
