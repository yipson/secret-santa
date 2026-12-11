"use client";

import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/skeleton";
import { fetchNotifications, markRead, type NotificationDTO } from "./actions";

const POLL_MS = 10000;

const when = (iso: string) =>
  new Date(iso).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function NotificationsList({
  slug,
  targetId,
  chatHref,
}: {
  slug: string;
  targetId: string;
  /** Base del chat para los avisos de mensaje nuevo (ej. /g/x/chat o /g/x/tutelado/id). */
  chatHref: string;
}) {
  const [items, setItems] = useState<NotificationDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  // Avisos que el usuario acaba de marcar y que el servidor aún no confirmó. Evita que
  // una consulta (sondeo) que salió antes de la confirmación los "reviva" por un instante.
  const locallyRead = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetchNotifications(slug, targetId);
      if (cancelled || !res.ok) return;
      setItems(res.data.map((n) => (locallyRead.current.has(n.id) ? { ...n, read: true } : n)));
    }
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [slug, targetId, tick]);

  /** Marca una (`id`) o todas (`"all"`): se ve leída al instante y el servidor la registra después. */
  function read(id: string) {
    const ids = id === "all" ? (items ?? []).filter((n) => !n.read).map((n) => n.id) : [id];
    if (ids.length === 0) return;

    setError(null);
    ids.forEach((i) => locallyRead.current.add(i));
    setItems((prev) => prev && prev.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));

    void (async () => {
      let ok = false;
      try {
        ok = (await markRead(slug, targetId, id)).ok;
      } catch {
        ok = false;
      }
      ids.forEach((i) => locallyRead.current.delete(i));
      if (!ok) setError("No se pudo marcar como leída. Inténtalo de nuevo.");
      // Recarga con el estado real: confirma el éxito o deshace el cambio si falló
      // (y descarta cualquier consulta anterior que siguiera en vuelo).
      setTick((t) => t + 1);
      // La barra de pestañas actualiza su contador sin esperar a su siguiente sondeo.
      window.dispatchEvent(new Event("ss:refresh-nav"));
    })();
  }

  const unread = items?.filter((n) => !n.read).length ?? 0;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Notificaciones {unread > 0 && <span className="text-red-700">({unread})</span>}</h2>
        {unread > 0 && (
          <button
            onClick={() => read("all")}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
          >
            Marcar todas como leídas
          </button>
        )}
      </div>

      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      {items === null && <NotificationsSkeleton />}

      {items && items.length === 0 && <p className="text-sm text-zinc-500">No tienes notificaciones.</p>}

      <ul className="flex flex-col gap-2">
        {items?.map((n) => (
          <li
            key={n.id}
            className={`flex flex-col gap-1 rounded-xl border p-3 text-sm ${
              n.read
                ? "border-zinc-200 text-zinc-500 dark:border-zinc-800"
                : "border-red-300 bg-red-50 text-zinc-900 dark:border-red-900 dark:bg-red-950/30 dark:text-zinc-100"
            }`}
          >
            <p>{n.text}</p>
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span>{when(n.createdAt)}</span>
              <span className="flex items-center gap-3">
                {n.convo && (
                  <a href={`${chatHref}?c=${n.convo}`} className="text-red-700 underline">Abrir chat</a>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => read(n.id)}
                    aria-label="Marcar como leída"
                    title="Marcar como leída"
                    className="-my-1.5 -mr-1.5 grid size-10 place-items-center rounded-full text-red-700 active:bg-red-100 dark:active:bg-red-950"
                  >
                    <CheckIcon />
                  </button>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Tres tarjetas con la misma forma que las reales, para que la página no "salte" al cargar. */
function NotificationsSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">Cargando notificaciones…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className={`h-4 ${i === 1 ? "w-2/3" : "w-1/2"}`} />
          <div className="flex items-center justify-between pt-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-6"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
