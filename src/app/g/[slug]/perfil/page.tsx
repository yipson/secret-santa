import { notFound, redirect } from "next/navigation";
import { getSessionParticipant } from "@/lib/participant-session";
import { logout } from "../actions";

// Marcador de posición: el formulario de perfil y los botones llegan en la fase 4.
export default async function ProfilePage({ params }: PageProps<"/g/[slug]/perfil">) {
  const { slug } = await params;
  const me = await getSessionParticipant(slug);
  if (!me) redirect(`/g/${slug}`);
  if (!me.game) notFound();

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 px-4 py-8">
      <p className="text-sm text-zinc-500">{me.game.name}</p>
      <h1 className="text-2xl font-semibold">Hola, {me.displayName}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">Tu sesión está activa. Pronto aquí verás tu perfil.</p>
      <form action={logout.bind(null, slug)}>
        <button className="rounded-lg border border-zinc-300 px-4 py-2.5 dark:border-zinc-700">
          Cerrar sesión
        </button>
      </form>
    </main>
  );
}
