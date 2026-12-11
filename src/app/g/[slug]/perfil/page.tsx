import { requireParticipant } from "@/lib/participant-session";
import { logout } from "../actions";
import { GameInfo } from "../game-info";
import { Nav } from "../nav";
import { RevealButtons } from "../reveal-buttons";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage({ params }: PageProps<"/g/[slug]/perfil">) {
  const { slug } = await params;
  const me = await requireParticipant(slug);

  return (
    <>
      <Nav slug={slug} meId={me.id} active="perfil" />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 pb-28 pt-6">
        <header>
          <p className="text-sm text-zinc-500">{me.game.name}</p>
          <h1 className="text-2xl font-semibold">Hola, {me.displayName}</h1>
        </header>

        <GameInfo game={me.game} />

        {(me.game.state === "SORTEADO" || me.game.state === "REVELADO") && (
          <RevealButtons slug={slug} targetId={me.id} who="" />
        )}

        <ProfileForm
          slug={slug}
          targetId={me.id}
          profile={{
            sweetsPreferred: me.sweetsPreferred,
            giftInfo: me.giftInfo,
            allergies: me.allergies,
            sizes: me.sizes,
            dislikes: me.dislikes,
            wishLinks: me.wishLinks,
          }}
        />

        <form action={logout.bind(null, slug)} className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <button className="rounded-lg border border-zinc-300 px-4 py-2.5 dark:border-zinc-700">
            Cerrar sesión
          </button>
        </form>
      </main>
    </>
  );
}
