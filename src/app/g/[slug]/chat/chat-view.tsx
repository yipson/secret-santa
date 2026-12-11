"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Skeleton } from "@/components/skeleton";
import type { ChatDTO, ChatRole } from "@/lib/chat-dto";
import { fetchChat, sendMessage } from "./actions";

const POLL_MS = 5000;

const time = (iso: string) =>
  new Date(iso).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function ChatView({
  slug,
  targetId,
  role,
  title,
}: {
  slug: string;
  targetId: string;
  role: ChatRole;
  title: string;
}) {
  const [chat, setChat] = useState<ChatDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, startSend] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  // Subir `tick` fuerza una recarga inmediata (p. ej. tras enviar un mensaje).
  const [tick, setTick] = useState(0);

  // Carga inicial y polling mientras la pestaña esté visible.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetchChat(slug, targetId, role);
      if (cancelled) return;
      if (res.ok) {
        setChat(res.data);
        setError(null);
      } else {
        setError(res.error);
      }
    }
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug, targetId, role, tick]);

  const count = chat?.messages.length ?? 0;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [count]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = draft;
    if (!body.trim()) return;
    setSendError(null);
    startSend(async () => {
      const res = await sendMessage(slug, targetId, role, body);
      if (!res.ok) return setSendError(res.error);
      setDraft("");
      setTick((t) => t + 1);
    });
  }

  const subtitle = chat?.counterpart
    ? `Con ${chat.counterpart}`
    : role === "RECEIVER"
      ? "Tu amigo secreto es anónimo para ti"
      : "";

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <header>
        <h2 className="font-semibold">{title}</h2>
        {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
      </header>

      {error && <p className="text-sm text-zinc-500">{error}</p>}

      {/* Mientras llegan los mensajes (y no hay error), esqueleto con la forma del chat. */}
      {!chat && !error && <ChatSkeleton />}

      {chat && (
        <div className="flex max-h-80 min-h-24 flex-col gap-2 overflow-y-auto" aria-live="polite">
          {chat.messages.length === 0 && (
            <p className="m-auto text-sm text-zinc-500">Aún no hay mensajes.</p>
          )}
          {chat.messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
              <div
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                  m.mine
                    ? "bg-red-700 text-white"
                    : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                }`}
              >
                {m.body}
              </div>
              <span className="mt-0.5 text-[11px] text-zinc-500">
                {m.author ? `${m.author} · ` : !m.mine ? "Tu amigo secreto · " : ""}
                {time(m.createdAt)}
              </span>
            </div>
          ))}
          <div ref={bottom} />
        </div>
      )}

      {chat && !chat.readOnly && (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Escribe un mensaje…"
              maxLength={1000}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 outline-none focus:border-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <button
              disabled={sending || !draft.trim()}
              className="rounded-lg bg-red-700 px-4 py-2.5 text-base font-medium text-white active:bg-red-800 disabled:opacity-50"
            >
              Enviar
            </button>
          </div>
          {sendError && <p className="text-sm text-red-600" role="alert">{sendError}</p>}
        </form>
      )}
      {chat?.readOnly && <p className="text-xs text-zinc-500">El juego terminó: el chat es de solo lectura.</p>}
    </section>
  );
}

/** Burbujas grises alternadas + fila de escritura, con las mismas medidas que el chat real. */
function ChatSkeleton() {
  // [lado, ancho de la burbuja, ancho de la hora]
  const bubbles: ["left" | "right", string, string][] = [
    ["left", "w-3/5", "w-16"],
    ["right", "w-2/5", "w-20"],
    ["left", "w-4/5", "w-16"],
    ["right", "w-1/2", "w-20"],
  ];
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Cargando mensajes…</span>
      <div className="flex max-h-80 min-h-24 flex-col gap-3 overflow-hidden">
        {bubbles.map(([side, width, timeWidth], i) => (
          <div key={i} className={`flex flex-col gap-1 ${side === "right" ? "items-end" : "items-start"}`}>
            <Skeleton className={`h-9 rounded-2xl ${width}`} />
            <Skeleton className={`h-2.5 ${timeWidth}`} />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-11 flex-1 rounded-lg" />
        <Skeleton className="h-11 w-20 rounded-lg" />
      </div>
    </div>
  );
}
