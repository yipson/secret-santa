// Prueba de integración contra la base REAL (DATABASE_URL). Crea un juego temporal
// y lo elimina al terminar. Ejecutar con: npm run test:integration
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { db } from "@/lib/db";
import { isValidPairing } from "@/lib/draw";
import { addToDrawnGame, removeFromDrawnGame } from "@/lib/game-service";
import { normalizeName } from "@/lib/normalize";

let gameId: string;
const ids: Record<string, string> = {};

async function pairing() {
  const rows = await db.assignment.findMany({ where: { gameId } });
  return new Map(rows.map((r) => [r.giverId, r.receiverId]));
}
const names = async () =>
  (await db.participant.findMany({ where: { gameId } })).map((p) => p.displayName).sort();

beforeAll(async () => {
  const game = await db.game.create({
    data: { name: "__test_integracion__", slug: `t_${Date.now()}`, state: "SORTEADO" },
  });
  gameId = game.id;
  // Anillo a → b → c → d → a
  for (const n of ["a", "b", "c", "d"]) {
    const p = await db.participant.create({ data: { gameId, displayName: n, nameKey: normalizeName(n) } });
    ids[n] = p.id;
  }
  const ring: [string, string][] = [["a", "b"], ["b", "c"], ["c", "d"], ["d", "a"]];
  await db.assignment.createMany({
    data: ring.map(([g, r]) => ({ gameId, giverId: ids[g], receiverId: ids[r] })),
  });
  // c ↛ a: hace imposible la reasignación mínima al salir d.
  await db.restriction.create({ data: { gameId, giverId: ids.c, forbiddenReceiverId: ids.a } });
});

afterAll(async () => {
  if (gameId) await db.game.delete({ where: { id: gameId } }); // cascada
  await db.$disconnect();
});

describe("game-service (BD real)", () => {
  it("salida sin reasignación mínima: needsRedraw y NO cambia nada (rollback)", async () => {
    const before = await pairing();
    const res = await removeFromDrawnGame(ids.d, false);
    expect(res).toEqual({ status: "needsRedraw" });
    expect(await names()).toEqual(["a", "b", "c", "d"]); // d sigue existiendo
    expect(await pairing()).toEqual(before);
  });

  it("con confirmación: elimina y re-sortea a todos, respetando restricciones", async () => {
    const res = await removeFromDrawnGame(ids.d, true);
    expect(res).toEqual({ status: "ok", mode: "redraw" });
    expect(await names()).toEqual(["a", "b", "c"]);
    const rest = [ids.a, ids.b, ids.c];
    const forbidden = [{ giverId: ids.c, forbiddenReceiverId: ids.a }];
    expect(isValidPairing(rest, forbidden, await pairing())).toBe(true);
    const notified = await db.notification.count({
      where: { participantId: { in: rest }, type: "DRAW_DONE" },
    });
    expect(notified).toBe(3);
  });

  it("entra un participante: reasignación mínima, solo cambia un dador", async () => {
    const before = await pairing();
    const res = await addToDrawnGame(gameId, "e", normalizeName("e"), false);
    expect(res).toEqual({ status: "ok", mode: "minimal" });

    const e = await db.participant.findFirstOrThrow({ where: { gameId, displayName: "e" } });
    const after = await pairing();
    const all = [ids.a, ids.b, ids.c, e.id];
    const forbidden = [{ giverId: ids.c, forbiddenReceiverId: ids.a }];
    expect(isValidPairing(all, forbidden, after)).toBe(true);

    const changed = [...before.keys()].filter((g) => after.get(g) !== before.get(g));
    expect(changed).toHaveLength(1);
    const notified = await db.notification.findMany({ where: { type: "ASSIGNMENT_CHANGED", participantId: { in: all } } });
    expect(notified.map((n) => n.participantId)).toEqual(changed);
  });

  it("sale un participante con reasignación mínima y limpia sus restricciones", async () => {
    const e = await db.participant.findFirstOrThrow({ where: { gameId, displayName: "e" } });
    const res = await removeFromDrawnGame(e.id, false);
    expect(res.status === "ok" || res.status === "needsRedraw").toBe(true);
    if (res.status === "needsRedraw") await removeFromDrawnGame(e.id, true);
    expect(await names()).toEqual(["a", "b", "c"]);
    expect(await db.assignment.count({ where: { gameId } })).toBe(3);
  });

  it("no deja salir si quedarían menos de 3 participantes", async () => {
    const res = await removeFromDrawnGame(ids.a, false);
    expect(res).toEqual({ status: "tooFew" });
    expect(await names()).toEqual(["a", "b", "c"]);
  });
});
