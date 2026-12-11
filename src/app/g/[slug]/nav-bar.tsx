"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LinkPending } from "@/components/link-pending";
import { BellIcon, ChatIcon, GiftIcon, InitialIcon, PeopleIcon, ProfileIcon } from "./nav-icons";
import { fetchNavState, type NavState } from "./nav-state";

const POLL_MS = 10000;

/**
 * Barra de pestañas inferior, compartida por todas las pantallas del juego (vive en
 * el layout, así que NO se redibuja al cambiar de página). Como un layout no se
 * vuelve a ejecutar al navegar, se refresca sola: al cambiar de ruta y cada 10 s.
 */
export function NavBar({ slug, initial }: { slug: string; initial: NavState | null }) {
  const pathname = usePathname();
  const [state, setState] = useState<NavState | null>(initial);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const next = await fetchNavState(slug);
      if (!cancelled) setState(next);
    }
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    // Otras partes de la app piden refrescar ya (p. ej. al marcar un aviso como leído).
    const onRefresh = () => void load();
    window.addEventListener("ss:refresh-nav", onRefresh);
    return () => {
      cancelled = true;
      clearInterval(t);
      window.removeEventListener("ss:refresh-nav", onRefresh);
    };
  }, [slug, pathname]);

  const base = `/g/${slug}`;
  // En la pantalla de ingreso no hay barra.
  if (!state || pathname === base) return null;

  const segment = pathname.split("/")[3] ?? "";
  const active = segment === "tutelado" ? `tutelado:${pathname.split("/")[4]}` : segment;

  const tabs: { key: string; href: string; label: string; icon: ReactNode; badge?: number }[] = [
    { key: "perfil", href: `${base}/perfil`, label: "Mi perfil", icon: <ProfileIcon /> },
    ...state.tutees.map((t) => ({
      key: `tutelado:${t.id}`,
      href: `${base}/tutelado/${t.id}`,
      label: `Perfil de ${t.name}`,
      icon: <InitialIcon name={t.name} />,
    })),
    { key: "chat", href: `${base}/chat`, label: "Chat", icon: <ChatIcon /> },
    { key: "participantes", href: `${base}/participantes`, label: "Participantes", icon: <PeopleIcon /> },
    ...(state.revealed
      ? [{ key: "revelacion", href: `${base}/revelacion`, label: "Revelación", icon: <GiftIcon /> }]
      : []),
    { key: "avisos", href: `${base}/avisos`, label: "Notificaciones", icon: <BellIcon />, badge: state.unread },
  ];

  return (
    <>
      {/* Espacio para que la barra fija no tape el final del contenido. */}
      <div aria-hidden className="h-28 shrink-0" />
      <nav
        aria-label="Secciones del juego"
        className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95"
      >
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={t.key === active ? "page" : undefined}
            aria-label={t.badge ? `${t.label} (${t.badge} sin leer)` : t.label}
            title={t.label}
            className={`relative flex min-h-14 min-w-16 flex-1 items-center justify-center px-3 ${
              t.key === active
                ? "border-t-2 border-red-700 text-red-700"
                : "text-zinc-500 active:bg-zinc-100 dark:active:bg-zinc-900"
            }`}
          >
            <span className="relative">
              {t.icon}
              {t.badge ? (
                <span
                  aria-hidden
                  className="absolute -right-2.5 -top-2 inline-flex min-w-4 items-center justify-center rounded-full bg-red-700 px-1 text-[10px] font-semibold leading-4 text-white"
                >
                  {t.badge > 99 ? "99+" : t.badge}
                </span>
              ) : null}
            </span>
            {/* Superpuesto, para que el icono no se mueva mientras carga. */}
            <LinkPending className="absolute right-1.5 top-1.5" />
          </Link>
        ))}
      </nav>
    </>
  );
}
