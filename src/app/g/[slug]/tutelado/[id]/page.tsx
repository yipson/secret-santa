import { notFound } from "next/navigation";
import { requireActor } from "@/lib/participant-session";
import { Nav } from "../../nav";
import { ProfileForm } from "../../perfil/profile-form";
import { RevealButtons } from "../../reveal-buttons";

// Pestaña del tutor para gestionar a su tutelado (§9). Los botones de revelar, el
// chat y las notificaciones del tutelado se agregan en las fases 6 y 8.
export default async function TuteePage({ params }: PageProps<"/g/[slug]/tutelado/[id]">) {
  const { slug, id } = await params;
  const { me, target, isTutee } = await requireActor(slug, id);
  if (!isTutee) notFound();

  return (
    <>
      <Nav slug={slug} meId={me.id} active={`tutelado:${target.id}`} />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <header>
          <p className="text-sm text-zinc-500">Estás gestionando a</p>
          <h1 className="text-2xl font-semibold">{target.displayName}</h1>
        </header>
        {(me.game.state === "SORTEADO" || me.game.state === "REVELADO") && (
          <RevealButtons slug={slug} targetId={target.id} who={`de ${target.displayName}`} />
        )}
        <ProfileForm
          slug={slug}
          targetId={target.id}
          profile={{
            sweetsPreferred: target.sweetsPreferred,
            giftInfo: target.giftInfo,
            allergies: target.allergies,
            sizes: target.sizes,
            dislikes: target.dislikes,
            wishLinks: target.wishLinks,
          }}
        />
      </main>
    </>
  );
}
