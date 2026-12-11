import { requireParticipant } from "@/lib/participant-session";
import { NotificationsList } from "../chat/notifications-list";
import { Nav } from "../nav";

export default async function NotificationsPage({ params }: PageProps<"/g/[slug]/avisos">) {
  const { slug } = await params;
  const me = await requireParticipant(slug);

  return (
    <>
      <Nav slug={slug} meId={me.id} active="avisos" />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pb-28 pt-6">
        <NotificationsList slug={slug} targetId={me.id} chatHref={`/g/${slug}/chat`} />
      </main>
    </>
  );
}
