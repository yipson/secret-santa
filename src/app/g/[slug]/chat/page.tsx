import { requireParticipant } from "@/lib/participant-session";
import { Nav } from "../nav";
import { ConversationPanel, parseRole } from "./conversation-panel";

export default async function ChatPage({ params, searchParams }: PageProps<"/g/[slug]/chat">) {
  const { slug } = await params;
  const me = await requireParticipant(slug);
  const selected = parseRole((await searchParams).c);
  const started = me.game.state === "SORTEADO" || me.game.state === "REVELADO";

  return (
    <>
      <Nav slug={slug} meId={me.id} active="chat" />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-28 pt-6">
        <h1 className="text-2xl font-semibold">Chat</h1>
        <ConversationPanel
          slug={slug}
          targetId={me.id}
          basePath={`/g/${slug}/chat`}
          selected={selected}
          gameStarted={started}
        />
      </main>
    </>
  );
}
