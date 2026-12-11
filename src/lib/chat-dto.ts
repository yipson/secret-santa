import type { GameState } from "@/generated/prisma/client";

export type ChatRole = "GIVER" | "RECEIVER";

export type MessageRow = {
  id: string;
  authorRole: ChatRole;
  body: string;
  createdAt: Date;
  // Los campos de abajo existen en la BD pero NUNCA deben salir en el DTO
  // (salvo los nombres, y solo cuando §10.2/§10.3 lo permiten).
  sentByParticipantId: string;
  giverId: string;
  receiverId: string;
};

export type ChatMessageDTO = {
  id: string;
  mine: boolean;
  body: string;
  createdAt: string;
  /** Solo en REVELADO: nombre real de quien escribió. */
  author?: string;
};

export type ChatDTO = {
  role: ChatRole;
  readOnly: boolean;
  /** Nombre del otro lado: solo en REVELADO; antes es siempre null (para ambos roles). */
  counterpart: string | null;
  messages: ChatMessageDTO[];
};

/**
 * Único punto donde se construye lo que ve el cliente en el chat.
 * Se arma campo por campo (sin copiar filas de la BD) para que el anonimato
 * (§10.2) no dependa de que alguien recuerde quitar un campo.
 */
export function toChatDTO(input: {
  viewerRole: ChatRole;
  state: GameState;
  rows: MessageRow[];
  giverName: string;
  receiverName: string;
}): ChatDTO {
  const { viewerRole, state, rows, giverName, receiverName } = input;
  const revealed = state === "REVELADO";

  // El chat no muestra el nombre del otro lado mientras el juego sigue en curso
  // (ni siquiera al dador: su amigo secreto lo ve con el botón de revelar, §8.2).
  // Solo al revelar el juego aparecen los nombres de ambos.
  const counterpart = revealed ? (viewerRole === "GIVER" ? receiverName : giverName) : null;

  return {
    role: viewerRole,
    readOnly: revealed,
    counterpart,
    messages: rows.map((m) => {
      const dto: ChatMessageDTO = {
        id: m.id,
        mine: m.authorRole === viewerRole,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      };
      if (revealed) dto.author = m.authorRole === "GIVER" ? giverName : receiverName;
      return dto;
    }),
  };
}
