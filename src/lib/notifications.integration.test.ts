// Integración contra la BD real: el filtro JSON que usa el chat para agrupar avisos
// y marcarlos como leídos. Ejecutar con: npm run test:integration
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";

let gameId: string;
let pid: string;

beforeAll(async () => {
  const game = await db.game.create({
    data: { name: "__test_avisos__", slug: `n_${Date.now()}`, state: "SORTEADO" },
  });
  gameId = game.id;
  const p = await db.participant.create({ data: { gameId, displayName: "x", nameKey: "x" } });
  pid = p.id;
});

afterAll(async () => {
  if (gameId) await db.game.delete({ where: { id: gameId } });
  await db.$disconnect();
});

describe("avisos de NEW_MESSAGE (filtro JSON)", () => {
  it("distingue la conversación por payload.convo", async () => {
    await db.notification.createMany({
      data: [
        { participantId: pid, type: "NEW_MESSAGE", payload: { convo: "GIVER" } },
        { participantId: pid, type: "NEW_MESSAGE", payload: { convo: "RECEIVER" } },
        { participantId: pid, type: "DRAW_DONE" },
      ],
    });

    const giver = await db.notification.findFirst({
      where: { participantId: pid, type: "NEW_MESSAGE", readAt: null, payload: { equals: { convo: "GIVER" } } },
    });
    expect(giver).not.toBeNull();
    expect((giver!.payload as { convo: string }).convo).toBe("GIVER");
  });

  it("marcar leída una conversación no toca las demás", async () => {
    const { count } = await db.notification.updateMany({
      where: { participantId: pid, type: "NEW_MESSAGE", readAt: null, payload: { equals: { convo: "GIVER" } } },
      data: { readAt: new Date() },
    });
    expect(count).toBe(1);

    const unread = await db.notification.findMany({ where: { participantId: pid, readAt: null } });
    expect(unread.map((n) => n.type).sort()).toEqual(["DRAW_DONE", "NEW_MESSAGE"]);
  });

  it("no hay aviso pendiente de una conversación ya leída (permite crear uno nuevo)", async () => {
    const pending = await db.notification.findFirst({
      where: { participantId: pid, type: "NEW_MESSAGE", readAt: null, payload: { equals: { convo: "GIVER" } } },
    });
    expect(pending).toBeNull();
  });
});
