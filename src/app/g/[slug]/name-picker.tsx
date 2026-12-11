"use client";

import { useActionState, useMemo, useState } from "react";
import { claimName, loginWithPin } from "./actions";
import { normalizeName } from "@/lib/normalize";

export type PickerParticipant = { id: string; name: string; claimed: boolean };

const input =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-3 text-base text-zinc-900 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
const btn =
  "w-full rounded-lg bg-red-700 px-4 py-3 text-base font-medium text-white active:bg-red-800 disabled:opacity-50";
const btnGhost =
  "w-full rounded-lg border border-zinc-300 px-4 py-3 text-base text-zinc-700 active:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:active:bg-zinc-800";

type Step = { kind: "search" } | { kind: "confirm"; p: PickerParticipant } | { kind: "pin"; p: PickerParticipant };

export function NamePicker({ slug, participants }: { slug: string; participants: PickerParticipant[] }) {
  const [step, setStep] = useState<Step>({ kind: "search" });
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const q = normalizeName(query);
    if (!q) return [];
    return participants.filter((p) => normalizeName(p.name).includes(q)).slice(0, 8);
  }, [query, participants]);

  if (step.kind === "confirm") {
    const { p } = step;
    return (
      <div className="flex flex-col gap-4">
        <p className="text-xl">
          ¿Eres <strong>{p.name}</strong>?
        </p>
        <button className={btn} onClick={() => setStep({ kind: "pin", p })}>Sí, soy yo</button>
        <button className={btnGhost} onClick={() => setStep({ kind: "search" })}>No</button>
      </div>
    );
  }

  if (step.kind === "pin") {
    return step.p.claimed ? (
      <EnterPin slug={slug} p={step.p} onBack={() => setStep({ kind: "search" })} />
    ) : (
      <CreatePin slug={slug} p={step.p} onBack={() => setStep({ kind: "search" })} />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="q" className="text-sm text-zinc-500">Busca tu nombre</label>
      <input
        id="q"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Escribe tu nombre…"
        autoComplete="off"
        className={input}
      />
      {query.trim() !== "" && (
        <ul className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
          {matches.length === 0 && <li className="px-3 py-3 text-zinc-500">Sin resultados.</li>}
          {matches.map((p) => (
            <li key={p.id}>
              <button
                className="w-full px-3 py-3 text-left text-base active:bg-zinc-100 dark:active:bg-zinc-800"
                onClick={() => setStep({ kind: "confirm", p })}
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CreatePin({ slug, p, onBack }: { slug: string; p: PickerParticipant; onBack: () => void }) {
  const [state, action, pending] = useActionState(claimName.bind(null, slug, p.id), undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Crea tu PIN de 4 dígitos</h2>
      <p className="text-sm text-zinc-500">Lo usarás para entrar desde otros dispositivos.</p>
      <input name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4}
        placeholder="PIN" autoComplete="new-password" required className={input} />
      <input name="pinConfirm" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4}
        placeholder="Repite el PIN" autoComplete="new-password" required className={input} />
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button disabled={pending} className={btn}>{pending ? "Guardando…" : "Crear PIN y entrar"}</button>
      <button type="button" className={btnGhost} onClick={onBack}>Volver</button>
    </form>
  );
}

function EnterPin({ slug, p, onBack }: { slug: string; p: PickerParticipant; onBack: () => void }) {
  const [state, action, pending] = useActionState(loginWithPin.bind(null, slug, p.id), undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Ingresa tu PIN</h2>
      <p className="text-sm text-zinc-500">{p.name}</p>
      <input name="pin" type="password" inputMode="numeric" pattern="\d{4}" maxLength={4}
        placeholder="PIN" autoComplete="current-password" autoFocus required className={input} />
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button disabled={pending} className={btn}>{pending ? "Entrando…" : "Entrar"}</button>
      <button type="button" className={btnGhost} onClick={onBack}>Volver</button>
    </form>
  );
}
