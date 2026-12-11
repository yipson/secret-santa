import { redirect } from "next/navigation";
import { listRevealedAssignments } from "@/lib/game-service";
import { getTutees, requireParticipant } from "@/lib/participant-session";
import { Nav } from "../nav";

// §8.5: en estado REVELADO todos ven la lista completa de asignaciones.
// listRevealedAssignments devuelve null en cualquier otro estado, así que aunque
// alguien abra esta URL antes de tiempo no recibe ningún dato.
export default async function RevealedPage({ params }: PageProps<"/g/[slug]/revelacion">) {
  const { slug } = await params;
  const me = await requireParticipant(slug);

  const assignments = await listRevealedAssignments(me.gameId);
  if (!assignments) redirect(`/g/${slug}/perfil`);

  const tutees = await getTutees(me.id);
  const mine = new Set([me.id, ...tutees.map((t) => t.id)]);

  return (
    <>
      <Nav slug={slug} meId={me.id} active="revelacion" />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-28 pt-6">
        <header>
          <p className="text-sm text-zinc-500">{me.game.name}</p>
          <h1 className="text-2xl font-semibold">¡Se reveló el juego! 🎁</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Cada persona le dio a quien aparece a su derecha.
          </p>
        </header>

        <ul className="flex flex-col gap-2">
          {assignments.map((a) => {
            const involved = mine.has(a.giverId) || mine.has(a.receiverId);
            return (
              <li
                key={a.giverId}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                  involved
                    ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
                    : "border-zinc-200 dark:border-zinc-800"
                }`}
              >
                <span className="min-w-0 break-words font-medium">
                  {a.giverName}
                  {a.giverId === me.id && <small className="ml-1 font-normal text-zinc-500">(tú)</small>}
                </span>
                <span aria-hidden className="shrink-0 text-red-700">→</span>
                <span className="min-w-0 break-words text-right font-medium">
                  {a.receiverName}
                  {a.receiverId === me.id && <small className="ml-1 font-normal text-zinc-500">(tú)</small>}
                </span>
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
