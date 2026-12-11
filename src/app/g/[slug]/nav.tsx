import Link from "next/link";
import { db } from "@/lib/db";
import { getTutees } from "@/lib/participant-session";
import { UnreadBadge } from "./unread-badge";

type Active = "perfil" | "chat" | "participantes" | "revelacion" | "avisos" | `tutelado:${string}`;

/** Pestañas fijas + una "Perfil de X" por cada tutelado del participante (§9). */
export async function Nav({ slug, meId, active }: { slug: string; meId: string; active: Active }) {
  const tutees = await getTutees(meId);
  const me = await db.participant.findUnique({
    where: { id: meId },
    select: { game: { select: { state: true } } },
  });
  const revealed = me?.game.state === "REVELADO";
  const unread = await db.notification.count({
    where: { participantId: { in: [meId, ...tutees.map((t) => t.id)] }, readAt: null },
  });

  const tabs: { key: Active; href: string; label: string; badge?: boolean }[] = [
    { key: "perfil", href: `/g/${slug}/perfil`, label: "Mi perfil" },
    ...tutees.map((t) => ({
      key: `tutelado:${t.id}` as Active,
      href: `/g/${slug}/tutelado/${t.id}`,
      label: `Perfil de ${t.displayName}`,
    })),
    { key: "chat", href: `/g/${slug}/chat`, label: "Chat" },
    { key: "participantes", href: `/g/${slug}/participantes`, label: "Participantes" },
    ...(revealed
      ? [{ key: "revelacion" as Active, href: `/g/${slug}/revelacion`, label: "Revelación" }]
      : []),
    { key: "avisos", href: `/g/${slug}/avisos`, label: "Avisos", badge: true },
  ];

  return (
    <nav
      aria-label="Secciones del juego"
      className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95"
    >
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={`flex min-h-14 flex-1 items-center justify-center whitespace-nowrap px-4 text-sm font-medium ${
            t.key === active
              ? "border-t-2 border-red-700 text-red-700"
              : "text-zinc-500 active:bg-zinc-100 dark:active:bg-zinc-900"
          }`}
        >
          {t.label}
          {t.badge && <UnreadBadge slug={slug} initial={unread} />}
        </Link>
      ))}
    </nav>
  );
}
