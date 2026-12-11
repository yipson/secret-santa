import { notFound } from "next/navigation";
import { requireActor } from "@/lib/participant-session";
import { NotificationsList } from "../../chat/notifications-list";
import { ConversationPanel, parseRole } from "../../chat/conversation-panel";
import { Nav } from "../../nav";
import { ProfileForm } from "../../perfil/profile-form";
import { RevealButtons } from "../../reveal-buttons";

// Pestaña del tutor para gestionar a su tutelado (§9): perfil, botones de revelar,
// chat y avisos del tutelado.
export default async function TuteePage({
  params,
  searchParams,
}: PageProps<"/g/[slug]/tutelado/[id]">) {
  const { slug, id } = await params;
  const { me, target, isTutee } = await requireActor(slug, id);
  if (!isTutee) notFound();
  const started = me.game.state === "SORTEADO" || me.game.state === "REVELADO";
  const selected = parseRole((await searchParams).c);

  return (
    <>
      <Nav slug={slug} meId={me.id} active={`tutelado:${target.id}`} />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 pb-28 pt-6">
        <header>
          <p className="text-sm text-zinc-500">Estás gestionando a</p>
          <h1 className="text-2xl font-semibold">{target.displayName}</h1>
        </header>

        {started && <RevealButtons slug={slug} targetId={target.id} who={`de ${target.displayName}`} />}

        <ConversationPanel
          slug={slug}
          targetId={target.id}
          basePath={`/g/${slug}/tutelado/${target.id}`}
          selected={selected}
          gameStarted={started}
          tuteeName={target.displayName}
        />

        <NotificationsList
          slug={slug}
          targetId={target.id}
          chatHref={`/g/${slug}/tutelado/${target.id}`}
        />

        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Perfil de {target.displayName}</h2>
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
        </section>
      </main>
    </>
  );
}
