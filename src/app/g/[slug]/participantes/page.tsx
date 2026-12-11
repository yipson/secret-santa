import { db } from "@/lib/db";
import { requireParticipant } from "@/lib/participant-session";
import { PROFILE_FIELDS } from "@/lib/profile";
import { Nav } from "../nav";

// §8.4: lista de todos los participantes (incluidos tutelados) con su perfil.
// Nunca incluye asignaciones; la revelación completa llega en la fase 9.
export default async function ParticipantsPage({ params }: PageProps<"/g/[slug]/participantes">) {
  const { slug } = await params;
  const me = await requireParticipant(slug);

  const people = await db.participant.findMany({
    where: { gameId: me.gameId },
    orderBy: { displayName: "asc" },
    select: {
      id: true,
      displayName: true,
      sweetsPreferred: true,
      giftInfo: true,
      allergies: true,
      sizes: true,
      dislikes: true,
      wishLinks: true,
    },
  });

  return (
    <>
      <Nav slug={slug} meId={me.id} active="participantes" />
      <main className="mx-auto flex max-w-md flex-col gap-3 px-4 pb-28 pt-6">
        <h1 className="text-2xl font-semibold">Participantes ({people.length})</h1>
        <ul className="flex flex-col gap-3">
          {people.map((p) => {
            const filled = PROFILE_FIELDS.filter((f) => p[f.key]);
            const empty = filled.length === 0 && p.wishLinks.length === 0;
            return (
              <li key={p.id} className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <h2 className="font-semibold">
                  {p.displayName}
                  {p.id === me.id && <span className="ml-2 text-xs font-normal text-zinc-500">(tú)</span>}
                </h2>
                {empty && <p className="text-sm text-zinc-500">Aún no ha llenado su perfil.</p>}
                {filled.map((f) => (
                  <div key={f.key} className="text-sm">
                    <span className="text-zinc-500">{f.label}: </span>
                    <span className="whitespace-pre-line">{p[f.key]}</span>
                  </div>
                ))}
                {p.wishLinks.length > 0 && (
                  <div className="text-sm">
                    <span className="text-zinc-500">Links de deseos:</span>
                    <ul className="mt-1 flex flex-col gap-1">
                      {p.wishLinks.map((l) => (
                        <li key={l} className="truncate">
                          <a href={l} target="_blank" rel="noopener noreferrer nofollow" className="text-red-700 underline">
                            {l}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
