// Integración contra la BD real. Ejecutar con: npm run test:integration
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { db } from "@/lib/db";
import { addToDrawnGame, listRevealedAssignments, removeFromDrawnGame, revealGame } from "@/lib/game-service";

let gameId: string;
const ids: Record<string, string> = {};

beforeAll(async () => {
  const game = await db.game.create({
    data: { name: "__test_revelacion__", slug: `r_${Date.now()}`, state: "SORTEADO" },
  });
  gameId = game.id;
  for (const n of ["Carla", "Ana", "Beto"]) {
    ids[n] = (await db.participant.create({ data: { gameId, displayName: n, nameKey: n.toLowerCase() } })).id;
  }
  // Ana → Beto → Carla → Ana
  await db.assignment.createMany({
    data: [
      { gameId, giverId: ids.Ana, receiverId: ids.Beto },
      { gameId, giverId: ids.Beto, receiverId: ids.Carla },
      { gameId, giverId: ids.Carla, receiverId: ids.Ana },
    ],
  });
});

afterAll(async () => {
  if (gameId) await db.game.delete({ where: { id: gameId } });
  await db.$disconnect();
});

describe("revelación (§4, §8.5)", () => {
  it("antes de revelar, el listado completo NO sale del servidor", async () => {
    expect(await listRevealedAssignments(gameId)).toBeNull();
  });

  it("revelar pasa a REVELADO y avisa a todos", async () => {
    expect(await revealGame(gameId)).toEqual({ status: "ok" });
    const game = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    expect(game.state).toBe("REVELADO");
    const n = await db.notification.count({ where: { type: "GAME_REVEALED", participantId: { in: Object.values(ids) } } });
    expect(n).toBe(3);
  });

  it("no se puede revelar dos veces (no duplica avisos)", async () => {
    expect(await revealGame(gameId)).toEqual({ status: "badState" });
    const n = await db.notification.count({ where: { type: "GAME_REVEALED", participantId: { in: Object.values(ids) } } });
    expect(n).toBe(3);
  });

  it("revelado: devuelve todas las asignaciones con nombres, ordenadas", async () => {
    const list = await listRevealedAssignments(gameId);
    expect(list?.map((a) => `${a.giverName}→${a.receiverName}`)).toEqual(["Ana→Beto", "Beto→Carla", "Carla→Ana"]);
  });

  it("revelado: ya no se puede agregar ni sacar participantes", async () => {
    expect(await addToDrawnGame(gameId, "Dani", "dani", true)).toEqual({ status: "badState" });
    expect(await removeFromDrawnGame(ids.Ana, true)).toEqual({ status: "badState" });
    expect(await db.participant.count({ where: { gameId } })).toBe(3);
  });

  it("no se puede revelar un juego que no está sorteado", async () => {
    const g = await db.game.create({ data: { name: "__test_abierto__", slug: `a_${Date.now()}`, state: "ABIERTO" } });
    try {
      expect(await revealGame(g.id)).toEqual({ status: "badState" });
    } finally {
      await db.game.delete({ where: { id: g.id } });
    }
  });
});
