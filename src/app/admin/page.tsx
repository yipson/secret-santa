import Link from "next/link";
import { db } from "@/lib/db";
import { isAdmin } from "@/lib/admin-session";
import { describeDatabaseUrl } from "@/lib/debug-env";
import { STATE_LABEL } from "@/lib/game-rules";
import { logout } from "./actions";
import { btnGhost, LoginForm, NewGameForm } from "./forms";

export const metadata = { title: "Admin · Amigo Secreto" };

export default async function AdminHome() {
  // TEMPORAL: se imprime en cada visita a /admin (ver src/lib/debug-env.ts).
  console.log("[db-debug] /admin visitado", describeDatabaseUrl());

  if (!(await isAdmin())) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4">
        <h1 className="text-2xl font-semibold">Administración</h1>
        <LoginForm />
      </main>
    );
  }

  const games = await db.game.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { participants: true } } },
  });

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Juegos</h1>
        <form action={logout}>
          <button className={btnGhost}>Salir</button>
        </form>
      </header>

      <NewGameForm />

      <ul className="flex flex-col gap-2">
        {games.length === 0 && <li className="text-zinc-500">Aún no hay juegos.</li>}
        {games.map((g) => (
          <li key={g.id}>
            <Link
              href={`/admin/games/${g.id}`}
              className="flex items-center justify-between rounded-xl border border-zinc-200 p-4 active:bg-zinc-50 dark:border-zinc-800 dark:active:bg-zinc-900"
            >
              <span className="font-medium">{g.name}</span>
              <span className="text-sm text-zinc-500">
                {STATE_LABEL[g.state]} · {g._count.participants} part.
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
