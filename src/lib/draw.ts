export type Rng = () => number;

export type Forbidden = { giverId: string; forbiddenReceiverId: string };

/** Asignaciones dador → receptor. */
export type Pairing = Map<string, string>;

const MAX_STEPS_PER_ATTEMPT = 50_000;
const MAX_ATTEMPTS = 20;

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Mapa giver → set de receptores que NO puede recibir (incluye a sí mismo). */
export function buildForbiddenMap(ids: readonly string[], restrictions: readonly Forbidden[]) {
  const map = new Map<string, Set<string>>(ids.map((id) => [id, new Set([id])]));
  for (const r of restrictions) map.get(r.giverId)?.add(r.forbiddenReceiverId);
  return map;
}

/**
 * Sorteo (§7.1): permutación aleatoria biyectiva sin autoasignaciones que respeta
 * las restricciones. Se permiten parejas recíprocas y no se fuerza ciclo único.
 *
 * Backtracking aleatorizado: los dadores con menos opciones van primero (si no,
 * pocas restricciones pueden dejar un callejón sin salida) y los receptores se
 * prueban en orden aleatorio. Devuelve null si no encuentra solución.
 */
export function computeDraw(
  participantIds: readonly string[],
  restrictions: readonly Forbidden[],
  rng: Rng = Math.random,
): Pairing | null {
  const ids = [...participantIds];
  if (ids.length < 2) return null;
  const forbidden = buildForbiddenMap(ids, restrictions);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const result = tryOnce(ids, forbidden, rng);
    if (result === "exhausted") return null; // espacio explorado por completo: imposible
    if (result) return result;
    // result === "capped": reintentar con otro orden aleatorio
  }
  return null;
}

function tryOnce(
  ids: string[],
  forbidden: Map<string, Set<string>>,
  rng: Rng,
): Pairing | "exhausted" | null {
  const optionCount = (g: string) => ids.filter((r) => !forbidden.get(g)!.has(r)).length;
  // Barajar antes de ordenar da desempates aleatorios (el sort es estable).
  const givers = shuffle(ids, rng).sort((a, b) => optionCount(a) - optionCount(b));

  const used = new Set<string>();
  const pairing: Pairing = new Map();
  let steps = 0;
  let capped = false;

  const solve = (i: number): boolean => {
    if (i === givers.length) return true;
    const giver = givers[i];
    const candidates = shuffle(
      ids.filter((r) => !used.has(r) && !forbidden.get(giver)!.has(r)),
      rng,
    );
    for (const receiver of candidates) {
      if (++steps > MAX_STEPS_PER_ATTEMPT) {
        capped = true;
        return false;
      }
      used.add(receiver);
      pairing.set(giver, receiver);
      if (solve(i + 1)) return true;
      if (capped) return false;
      used.delete(receiver);
      pairing.delete(giver);
    }
    return false;
  };

  if (solve(0)) return pairing;
  return capped ? null : "exhausted";
}

/** Comprobación independiente de que un sorteo es válido (usada en tests y como red de seguridad). */
export function isValidPairing(
  participantIds: readonly string[],
  restrictions: readonly Forbidden[],
  pairing: Pairing,
): boolean {
  const forbidden = buildForbiddenMap(participantIds, restrictions);
  if (pairing.size !== participantIds.length) return false;
  const receivers = new Set<string>();
  for (const id of participantIds) {
    const r = pairing.get(id);
    if (!r || forbidden.get(id)!.has(r) || !forbidden.has(r)) return false;
    receivers.add(r);
  }
  return receivers.size === participantIds.length;
}
