"use client";

import { useActionState, useState } from "react";
import {
  addParticipant,
  addParticipantWithRedraw,
  createGame,
  login,
  removeParticipant,
  removeParticipantWithRedraw,
  renameParticipant,
  type FormState,
} from "./actions";
import { addRestriction, addTutorship } from "./tutor-actions";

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
  const redrawName = state?.confirmRedraw?.add;
  return (
    <div className="flex flex-col gap-2">
      <form action={action} className="flex flex-col gap-2">
        <div className="flex gap-2">
          <input key={state?.ok ?? "x"} name="name" placeholder="Nombre del participante" required className={input} />
          <button disabled={pending} className={btn}>Agregar</button>
        </div>
        <Msg state={state} />
      </form>
      {/* Fuera del <form>: los formularios no se pueden anidar. */}
      {redrawName && (
        <RedrawConfirm
          run={() => addParticipantWithRedraw(gameId, redrawName)}
          label={`Agregar a ${redrawName} y re-sortear a todos`}
        />
      )}
    </div>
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

type Option = { id: string; name: string };

const select = input;

/** Dos selects de participantes + botón; sirve para tutorías y restricciones. */
function PairForm({
  action,
  options,
  first,
  second,
  button,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  options: Option[];
  first: { name: string; label: string };
  second: { name: string; label: string };
  button: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">
        {first.label}
        <select name={first.name} required defaultValue="" className={select}>
          <option value="" disabled>Elige…</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {second.label}
        <select name={second.name} required defaultValue="" className={select}>
          <option value="" disabled>Elige…</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <Msg state={state} />
      <button disabled={pending} className={btn}>{button}</button>
    </form>
  );
}

export function AddTutorshipForm({ gameId, options }: { gameId: string; options: Option[] }) {
  return (
    <PairForm
      action={addTutorship.bind(null, gameId)}
      options={options}
      first={{ name: "tutoredId", label: "Tutelado (no inicia sesión)" }}
      second={{ name: "tutorId", label: "Tutor" }}
      button="Asignar tutor"
    />
  );
}

export function AddRestrictionForm({ gameId, options }: { gameId: string; options: Option[] }) {
  return (
    <PairForm
      action={addRestriction.bind(null, gameId)}
      options={options}
      first={{ name: "giverId", label: "Quien NO puede recibir a…" }}
      second={{ name: "forbiddenReceiverId", label: "…esta persona" }}
      button="Agregar restricción"
    />
  );
}

/** Botón de sorteo/re-sorteo con confirmación opcional y mensaje de error/éxito. */
export function DrawButton({
  action,
  label,
  confirmMessage,
  pendingLabel = "Procesando…",
}: {
  action: () => Promise<FormState>;
  label: string;
  confirmMessage?: string;
  pendingLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(() => action(), undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirmMessage && !window.confirm(confirmMessage)) e.preventDefault();
      }}
      className="flex flex-col gap-2"
    >
      <button disabled={pending} className={btn}>{pending ? pendingLabel : label}</button>
      <Msg state={state} />
    </form>
  );
}

/** Segundo paso cuando no hay reasignación mínima: re-sorteo completo con confirmación (§7.3). */
function RedrawConfirm({ run, label }: { run: () => Promise<FormState>; label: string }) {
  const [state, action, pending] = useActionState(() => run(), undefined);
  if (state?.ok) return <Msg state={state} />;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (
          !window.confirm(
            "Se borrarán todas las asignaciones y los chats actuales, y todos recibirán una notificación. ¿Continuar?",
          )
        ) {
          e.preventDefault();
        }
      }}
      className="flex flex-col gap-2"
    >
      <button disabled={pending} className={btn}>{pending ? "Sorteando…" : label}</button>
      <Msg state={state} />
    </form>
  );
}

/** Eliminar participante: en un juego sorteado usa reasignación mínima y puede pedir re-sorteo. */
export function RemoveParticipantButton({
  participantId,
  name,
}: {
  participantId: string;
  name: string;
}) {
  const [state, action, pending] = useActionState(() => removeParticipant(participantId), undefined);
  return (
    <div className="flex flex-col gap-2">
      <form
        action={action}
        onSubmit={(e) => {
          if (!window.confirm(`¿Eliminar a ${name}?`)) e.preventDefault();
        }}
      >
        <button disabled={pending} className={btnGhost}>Eliminar</button>
      </form>
      <Msg state={state} />
      {state?.confirmRedraw?.remove && (
        <RedrawConfirm
          run={() => removeParticipantWithRedraw(participantId)}
          label={`Eliminar a ${name} y re-sortear a todos`}
        />
      )}
    </div>
  );
}
