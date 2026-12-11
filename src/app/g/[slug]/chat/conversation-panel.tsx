import Link from "next/link";
import type { ChatRole } from "@/lib/chat-dto";
import { LinkPending } from "@/components/link-pending";
import { ChatView } from "./chat-view";

const TITLES: Record<ChatRole, string> = {
  GIVER: "Mi amigo secreto",
  RECEIVER: "Quien me tiene",
};

/** Títulos cuando el tutor mira las conversaciones de su tutelado (sin "mi"/"me"). */
const titleFor = (role: ChatRole, tuteeName?: string) =>
  tuteeName
    ? role === "GIVER"
      ? `Amigo secreto de ${tuteeName}`
      : `Quien tiene a ${tuteeName}`
    : TITLES[role];

export function parseRole(c: string | string[] | undefined): ChatRole {
  return c === "RECEIVER" ? "RECEIVER" : "GIVER";
}

/**
 * Las dos conversaciones de un participante (§10.1): "Mi amigo secreto" (soy el
 * dador) y "Quien me tiene" (soy el receptor, sin saber quién es).
 */
export function ConversationPanel({
  slug,
  targetId,
  basePath,
  selected,
  gameStarted,
  tuteeName,
}: {
  slug: string;
  targetId: string;
  basePath: string;
  selected: ChatRole;
  gameStarted: boolean;
  /** Solo en la pestaña de un tutelado: su nombre (ej. "Sofía"). */
  tuteeName?: string;
}) {
  if (!gameStarted) {
    return (
      <p className="rounded-xl bg-zinc-100 p-4 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
        El chat se habilita cuando se realiza el sorteo.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
        {(["GIVER", "RECEIVER"] as const).map((r) => (
          <Link
            key={r}
            href={`${basePath}?c=${r}`}
            role="tab"
            aria-selected={r === selected}
            scroll={false}
            className={`flex items-center justify-center rounded-md py-2 text-center text-sm font-medium ${
              r === selected ? "bg-white shadow-sm dark:bg-zinc-800" : "text-zinc-500"
            }`}
          >
            {titleFor(r, tuteeName)}
            <LinkPending />
          </Link>
        ))}
      </div>
      <ChatView
        key={`${targetId}:${selected}`}
        slug={slug}
        targetId={targetId}
        role={selected}
        title={titleFor(selected, tuteeName)}
      />
    </div>
  );
}
