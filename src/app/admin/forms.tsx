"use client";

import { useActionState, useState } from "react";
import { addParticipant, createGame, login, renameParticipant, type FormState } from "./actions";

const input =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
export const btn =
  "rounded-lg bg-red-700 px-4 py-2.5 text-base font-medium text-white active:bg-red-800 disabled:opacity-50";
export const btnGhost =
  "rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-700 active:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:active:bg-zinc-800";

function Msg({ state }: { state: FormState }) {
  if (state?.error) return <p className="text-sm text-red-600" role="alert">{state.error}</p>;
  if (state?.ok) return <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>;
  return null;
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="user" placeholder="Usuario" autoComplete="username" required className={input} />
      <input
        name="password"
        type="password"
        placeholder="Contraseña"
        autoComplete="current-password"
        required
        className={input}
      />
      <Msg state={state} />
      <button disabled={pending} className={btn}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

export function NewGameForm() {
  const [state, action, pending] = useActionState(createGame, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input name="name" placeholder="Nombre del juego (ej. Navidad 2026)" required className={input} />
        <button disabled={pending} className={btn}>Crear</button>
      </div>
      <Msg state={state} />
    </form>
  );
}

export function AddParticipantForm({ gameId }: { gameId: string }) {
  const [state, action, pending] = useActionState(addParticipant.bind(null, gameId), undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input key={state?.ok ?? "x"} name="name" placeholder="Nombre del participante" required className={input} />
        <button disabled={pending} className={btn}>Agregar</button>
      </div>
      <Msg state={state} />
    </form>
  );
}

export function RenameForm({ participantId, name }: { participantId: string; name: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(
    async (prev: FormState, fd: FormData) => {
      const res = await renameParticipant(participantId, prev, fd);
      if (res?.ok) setEditing(false);
      return res;
    },
    undefined,
  );

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="text-left font-medium">
        {name}
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input name="name" defaultValue={name} autoFocus required className={input} />
        <button disabled={pending} className={btn}>OK</button>
        <button type="button" onClick={() => setEditing(false)} className={btnGhost}>✕</button>
      </div>
      <Msg state={state} />
    </form>
  );
}

/** Copia el link público del juego usando el origen actual. */
export function CopyLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={btnGhost}
      onClick={async () => {
        const url = `${window.location.origin}/g/${slug}`;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copia el link:", url);
        }
      }}
    >
      {copied ? "¡Copiado!" : "Copiar link"}
    </button>
  );
}

/** Botón que pide confirmación antes de ejecutar una server action. */
export function ConfirmButton({
  action,
  label,
  message,
  className = btnGhost,
}: {
  action: () => Promise<void>;
  label: string;
  message: string;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      <button className={className}>{label}</button>
    </form>
  );
}
