"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CONFIG } from "@/lib/game-rules";
import { PROFILE_FIELDS, type ProfileData } from "@/lib/profile";
import { revealFriendName, revealFriendPreferences } from "./reveal-actions";

const btn =
  "w-full rounded-lg bg-red-700 px-4 py-3 text-base font-medium text-white active:bg-red-800 disabled:opacity-50";
const btnGhost =
  "w-full rounded-lg border border-zinc-300 px-4 py-3 text-base text-zinc-700 active:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:active:bg-zinc-800";

const TOTAL_MS = CONFIG.revealSeconds * 1000;

export function RevealButtons({ slug, targetId, who }: { slug: string; targetId: string; who: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-semibold">{who ? `Amigo secreto ${who}` : "Mi amigo secreto"}</h2>
      <RevealName slug={slug} targetId={targetId} />
      <RevealPreferences slug={slug} targetId={targetId} />
    </section>
  );
}

function RevealName({ slug, targetId }: { slug: string; targetId: string }) {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  function reveal() {
    setError(null);
    start(async () => {
      const res = await revealFriendName(slug, targetId);
      if (!res.ok) return setError(res.error);
      stop();
      setName(res.data.name);
      const startedAt = Date.now();
      setLeft(TOTAL_MS);
      timer.current = setInterval(() => {
        const remaining = TOTAL_MS - (Date.now() - startedAt);
        if (remaining <= 0) {
          stop();
          setName(null); // se oculta de la memoria del cliente a los 2 s
          setLeft(0);
        } else {
          setLeft(remaining);
        }
      }, 50);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {name ? (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-red-50 px-4 py-6 dark:bg-red-950/40" aria-live="polite">
          <p className="break-words text-center text-3xl font-bold text-red-800 dark:text-red-200">{name}</p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-red-200 dark:bg-red-900">
            <div className="h-full bg-red-700" style={{ width: `${(left / TOTAL_MS) * 100}%` }} />
          </div>
          <p className="text-xs text-red-800/70 dark:text-red-200/70">{(left / 1000).toFixed(1)} s</p>
        </div>
      ) : (
        <button onClick={reveal} disabled={pending} className={btn}>
          {pending ? "Cargando…" : "Ver mi amigo secreto"}
        </button>
      )}
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}

function RevealPreferences({ slug, targetId }: { slug: string; targetId: string }) {
  const [prefs, setPrefs] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function load() {
    setError(null);
    start(async () => {
      const res = await revealFriendPreferences(slug, targetId);
      if (!res.ok) return setError(res.error);
      setPrefs(res.data);
    });
  }

  if (!prefs) {
    return (
      <div className="flex flex-col gap-2">
        <button onClick={load} disabled={pending} className={btnGhost}>
          {pending ? "Cargando…" : "Ver preferencias de mi amigo secreto"}
        </button>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </div>
    );
  }

  const filled = PROFILE_FIELDS.filter((f) => prefs[f.key]);
  const empty = filled.length === 0 && prefs.wishLinks.length === 0;
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-zinc-100 p-4 text-sm dark:bg-zinc-900">
      {empty && <p className="text-zinc-500">Aún no ha llenado su perfil.</p>}
      {filled.map((f) => (
        <div key={f.key}>
          <span className="text-zinc-500">{f.label}: </span>
          <span className="whitespace-pre-line">{prefs[f.key]}</span>
        </div>
      ))}
      {prefs.wishLinks.length > 0 && (
        <div>
          <span className="text-zinc-500">Links de deseos:</span>
          <ul className="mt-1 flex flex-col gap-1">
            {prefs.wishLinks.map((l) => (
              <li key={l} className="truncate">
                <a href={l} target="_blank" rel="noopener noreferrer nofollow" className="text-red-700 underline">{l}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button onClick={() => setPrefs(null)} className="self-start text-xs text-zinc-500 underline">Ocultar</button>
    </div>
  );
}
