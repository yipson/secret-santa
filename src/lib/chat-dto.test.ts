import { describe, expect, it } from "vitest";
import { toChatDTO, type MessageRow } from "./chat-dto";

const GIVER_ID = "id-del-dador-secreto";
const TUTOR_ID = "id-del-tutor-que-escribio";
const GIVER_NAME = "Nombre Del Dador";

const rows: MessageRow[] = [
  {
    id: "m1",
    authorRole: "GIVER",
    body: "Hola, soy tu amigo secreto",
    createdAt: new Date("2026-12-20T10:00:00Z"),
    // Lo escribió un tutor en nombre del dador (tutelado).
    sentByParticipantId: TUTOR_ID,
    giverId: GIVER_ID,
    receiverId: "id-receptor",
  },
  {
    id: "m2",
    authorRole: "RECEIVER",
    body: "¡Gracias!",
    createdAt: new Date("2026-12-20T11:00:00Z"),
    sentByParticipantId: "id-receptor",
    giverId: GIVER_ID,
    receiverId: "id-receptor",
  },
];

const base = { rows, giverName: GIVER_NAME, receiverName: "Nombre Del Receptor" };

describe("toChatDTO — anonimato del dador (§10.2, caso §16.9)", () => {
  it("el receptor, antes de revelar, NO recibe nada que identifique al dador", () => {
    const dto = toChatDTO({ ...base, viewerRole: "RECEIVER", state: "SORTEADO" });
    const json = JSON.stringify(dto);

    expect(json).not.toContain(GIVER_ID);
    expect(json).not.toContain(TUTOR_ID);
    expect(json).not.toContain(GIVER_NAME);
    expect(json).not.toContain("sentBy");
    expect(json).not.toContain("giverId");
    expect(dto.counterpart).toBeNull();
    expect(dto.messages.every((m) => m.author === undefined)).toBe(true);
  });

  it("solo expone los campos esperados por mensaje", () => {
    const dto = toChatDTO({ ...base, viewerRole: "RECEIVER", state: "SORTEADO" });
    for (const m of dto.messages) {
      expect(Object.keys(m).sort()).toEqual(["body", "createdAt", "id", "mine"]);
    }
  });

  it("marca como 'mine' solo los mensajes de su rol", () => {
    const asReceiver = toChatDTO({ ...base, viewerRole: "RECEIVER", state: "SORTEADO" });
    expect(asReceiver.messages.map((m) => m.mine)).toEqual([false, true]);
    const asGiver = toChatDTO({ ...base, viewerRole: "GIVER", state: "SORTEADO" });
    expect(asGiver.messages.map((m) => m.mine)).toEqual([true, false]);
  });

  it("el dador tampoco recibe el nombre de su amigo en el chat, ni ids ni quién tecleó", () => {
    const dto = toChatDTO({ ...base, viewerRole: "GIVER", state: "SORTEADO" });
    expect(dto.counterpart).toBeNull();
    const json = JSON.stringify(dto);
    expect(json).not.toContain("Nombre Del Receptor");
    expect(json).not.toContain(TUTOR_ID);
    expect(json).not.toContain("sentBy");
  });

  it("en REVELADO es solo lectura y muestra los nombres reales (§10.3)", () => {
    const dto = toChatDTO({ ...base, viewerRole: "RECEIVER", state: "REVELADO" });
    expect(dto.readOnly).toBe(true);
    expect(dto.counterpart).toBe(GIVER_NAME);
    expect(toChatDTO({ ...base, viewerRole: "GIVER", state: "REVELADO" }).counterpart).toBe("Nombre Del Receptor");
    expect(dto.messages.map((m) => m.author)).toEqual([GIVER_NAME, "Nombre Del Receptor"]);
    // Ni siquiera revelado se exponen ids internos.
    expect(JSON.stringify(dto)).not.toContain(GIVER_ID);
    expect(JSON.stringify(dto)).not.toContain(TUTOR_ID);
  });

  it("en SORTEADO se puede escribir", () => {
    expect(toChatDTO({ ...base, viewerRole: "GIVER", state: "SORTEADO" }).readOnly).toBe(false);
  });
});
