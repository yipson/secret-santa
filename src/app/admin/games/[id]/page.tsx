import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-session";
import { canAdmin, STATE_LABEL } from "@/lib/game-rules";
import { deleteGame, openGame, removeParticipant, resetPin } from "../../actions";
import {
  AddParticipantForm,
  btn,
  ConfirmButton,
  CopyLink,
  RenameForm,
} from "../../forms";

export default async function GamePage({ params }: PageProps<"/admin/games/[id]">) {
  await requireAdmin();
  const { id } = await params;

  const game = await db.game.findUnique({
    where: { id },
    include: {
      participants: {
        orderBy: { displayName: "asc" },
        include: { tutoredBy: true },
      },
    },
  });
  if (!game) notFound();

  const canEditPeople = canAdmin(game.state, "manageParticipants") && game.state !== "SORTEADO";

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-6">
      <Link href="/admin" className="text-sm text-zinc-500">← Juegos</Link>

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{game.name}</h1>
        <p className="text-sm text-zinc-500">
          Estado: <strong>{STATE_LABEL[game.state]}</strong>
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyLink slug={game.slug} />
          {canAdmin(game.state, "open") && (
            <form action={openGame.bind(null, game.id)}>
              <button className={btn}>Abrir juego</button>
            </form>
          )}
        </div>
        {game.state === "BORRADOR" && (
          <p className="text-sm text-zinc-500">
            Mientras esté en borrador, el link aún no permite ingresar.
          </p>
        )}
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Participantes ({game.participants.length})</h2>
        {canEditPeople && <AddParticipantForm gameId={game.id} />}

        <ul className="flex flex-col gap-2">
          {game.participants.map((p) => (
            <li
              key={p.id}
              className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
            >
              <div className="flex items-start justify-between gap-2">
                {canEditPeople ? (
                  <RenameForm participantId={p.id} name={p.displayName} />
                ) : (
                  <span className="font-medium">{p.displayName}</span>
                )}
                <span className="shrink-0 text-xs text-zinc-500">
                  {p.tutoredBy.length > 0 ? "Tutelado" : p.pinHash ? "Reclamado" : "Sin reclamar"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.pinHash && (
                  <ConfirmButton
                    action={resetPin.bind(null, p.id)}
                    label="Resetear PIN"
                    message={`¿Liberar el nombre de ${p.displayName}? Tendrá que crear un PIN nuevo.`}
                  />
                )}
                {canEditPeople && (
                  <ConfirmButton
                    action={removeParticipant.bind(null, p.id)}
                    label="Eliminar"
                    message={`¿Eliminar a ${p.displayName}?`}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <ConfirmButton
          action={deleteGame.bind(null, game.id)}
          label="Eliminar juego"
          message={`¿Eliminar "${game.name}" y todos sus datos? No se puede deshacer.`}
          className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 active:bg-red-50"
        />
      </section>
    </main>
  );
}
