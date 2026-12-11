import Link from "next/link";
import { getTutees } from "@/lib/participant-session";

type Active = "perfil" | "participantes" | `tutelado:${string}`;

/** Pestañas fijas + una "Perfil de X" por cada tutelado del participante (§9). */
export async function Nav({ slug, meId, active }: { slug: string; meId: string; active: Active }) {
  const tutees = await getTutees(meId);
  const tabs: { key: Active; href: string; label: string }[] = [
    { key: "perfil", href: `/g/${slug}/perfil`, label: "Mi perfil" },
    ...tutees.map((t) => ({
      key: `tutelado:${t.id}` as Active,
      href: `/g/${slug}/tutelado/${t.id}`,
      label: `Perfil de ${t.displayName}`,
    })),
    { key: "participantes", href: `/g/${slug}/participantes`, label: "Participantes" },
  ];

  return (
    <nav className="sticky top-0 z-10 flex overflow-x-auto border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={`flex-1 whitespace-nowrap px-4 py-3 text-center text-sm font-medium ${
            t.key === active
              ? "border-b-2 border-red-700 text-red-700"
              : "text-zinc-500 active:bg-zinc-100 dark:active:bg-zinc-900"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
