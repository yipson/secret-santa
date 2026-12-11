import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionParticipant } from "@/lib/participant-session";
import { NamePicker } from "./name-picker";

export default async function GameHome({ params }: PageProps<"/g/[slug]">) {
  const { slug } = await params;

  const game = await db.game.findUnique({
    where: { slug },
    include: {
      participants: {
        orderBy: { displayName: "asc" },
        // Los tutelados no inician sesión: no aparecen en el selector (§5.1).
        where: { tutoredBy: { none: {} } },
        select: { id: true, displayName: true, pinHash: true },
      },
    },
  });
  if (!game) notFound();

  if (await getSessionParticipant(slug)) redirect(`/g/${slug}/perfil`);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-zinc-500">Amigo Secreto</p>
        <h1 className="text-2xl font-semibold">{game.name}</h1>
      </header>

      {game.state === "BORRADOR" ? (
        <p className="rounded-lg bg-zinc-100 p-4 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
          El juego aún no está abierto. Vuelve a intentarlo más tarde.
        </p>
      ) : (
        <NamePicker
          slug={slug}
          participants={game.participants.map((p) => ({
            id: p.id,
            name: p.displayName,
            claimed: p.pinHash !== null,
          }))}
        />
      )}
    </main>
  );
}
