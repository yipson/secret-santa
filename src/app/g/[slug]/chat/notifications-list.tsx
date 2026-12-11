"use client";

import { useEffect, useState, useTransition } from "react";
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
  const [pending, start] = useTransition();

  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetchNotifications(slug, targetId);
      if (!cancelled && res.ok) setItems(res.data);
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

  function read(id: string) {
    start(async () => {
      await markRead(slug, targetId, id);
      setTick((t) => t + 1);
    });
  }

  const unread = items?.filter((n) => !n.read).length ?? 0;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Avisos {unread > 0 && <span className="text-red-700">({unread})</span>}</h2>
        {unread > 0 && (
          <button
            onClick={() => read("all")}
            disabled={pending}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
          >
            Marcar todas como leídas
          </button>
        )}
      </div>

      {items && items.length === 0 && <p className="text-sm text-zinc-500">No tienes avisos.</p>}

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
              <span className="flex gap-3">
                {n.convo && (
                  <a href={`${chatHref}?c=${n.convo}`} className="text-red-700 underline">Abrir chat</a>
                )}
                {!n.read && (
                  <button onClick={() => read(n.id)} disabled={pending} className="underline">Marcar leída</button>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
