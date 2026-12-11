import { buildForbiddenMap, shuffle, type Forbidden, type Pairing, type Rng } from "./draw";

export type Reassignment = {
  pairing: Pairing;
  /** Dadores cuyo amigo secreto cambió (a ellos se les notifica, §7.3). */
  changedGivers: string[];
};

/** `ok(g, r)`: g puede darle a r (no es él mismo y no hay restricción g ↛ r). */
function allowedFn(ids: readonly string[], restrictions: readonly Forbidden[]) {
  const forbidden = buildForbiddenMap(ids, restrictions);
  return (giver: string, receiver: string) =>
    giver !== receiver && forbidden.has(giver) && !forbidden.get(giver)!.has(receiver);
}

/**
 * Entra un participante `newId` (§7.3). Recorre las asignaciones A → B en orden
 * aleatorio y reemplaza la primera donde A → N y N → B sean válidas por
 * A → N y N → B. Solo cambia el dador A.
 */
export function reassignOnEntry(
  pairing: Pairing,
  newId: string,
  restrictions: readonly Forbidden[],
  rng: Rng = Math.random,
): Reassignment | null {
  const ok = allowedFn([...pairing.keys(), newId], restrictions);
  for (const [a, b] of shuffle([...pairing], rng)) {
    if (ok(a, newId) && ok(newId, b)) {
      const next = new Map(pairing);
      next.set(a, newId);
      next.set(newId, b);
      return { pairing: next, changedGivers: [a] };
    }
  }
  return null;
}

/**
 * Sale un participante `exitId` con P → X y X → S (§7.3).
 *  1. Si P ≠ S y P → S es válida: P → S (cambia solo P).
 *  2. Si no (pareja recíproca o P → S viola una restricción): busca A → B tal que
 *     P → B y A → S sean válidas y las reemplaza (cambian P y A).
 *     En el caso recíproco S = P, así que queda A → P y P → B, como pide la spec.
 */
export function reassignOnExit(
  pairing: Pairing,
  exitId: string,
  restrictions: readonly Forbidden[],
  rng: Rng = Math.random,
): Reassignment | null {
  const s = pairing.get(exitId);
  const p = [...pairing].find(([, receiver]) => receiver === exitId)?.[0];
  if (s === undefined || p === undefined) return null;

  const remaining = [...pairing.keys()].filter((id) => id !== exitId);
  const ok = allowedFn(remaining, restrictions);

  const next = new Map(pairing);
  next.delete(exitId); // X → S
  next.delete(p); //      P → X

  if (p !== s && ok(p, s)) {
    next.set(p, s);
    return { pairing: next, changedGivers: [p] };
  }

  for (const [a, b] of shuffle([...next], rng)) {
    if (ok(p, b) && ok(a, s)) {
      next.set(p, b);
      next.set(a, s);
      return { pairing: next, changedGivers: [p, a] };
    }
  }
  return null;
}
