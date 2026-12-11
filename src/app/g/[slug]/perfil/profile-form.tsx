"use client";

import { useActionState } from "react";
import { PROFILE_FIELDS, type ProfileData } from "@/lib/profile";
import { saveProfile } from "./actions";

const area =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function ProfileForm({
  slug,
  targetId,
  profile,
}: {
  slug: string;
  targetId: string;
  profile: ProfileData;
}) {
  const [state, action, pending] = useActionState(saveProfile.bind(null, slug, targetId), undefined);
  return (
    // La key vuelve a montar el formulario con lo guardado en el servidor: React 19
    // vacía los campos tras una action, y así quedan con los valores persistidos
    // (sin los links inválidos que se omitieron).
    <form key={JSON.stringify(profile)} action={action} className="flex flex-col gap-4">
      {PROFILE_FIELDS.map((f) => (
        <label key={f.key} className="flex flex-col gap-1">
          <span className="text-sm font-medium">{f.label}</span>
          <textarea name={f.key} rows={2} defaultValue={profile[f.key] ?? ""} maxLength={1000} className={area} />
        </label>
      ))}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Links de deseos</span>
        <span className="text-xs text-zinc-500">Uno por línea.</span>
        <textarea
          name="wishLinks"
          rows={3}
          inputMode="url"
          defaultValue={profile.wishLinks.join("\n")}
          className={area}
        />
      </label>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      {state?.warning && <p className="text-sm text-amber-700 dark:text-amber-400">{state.warning}</p>}
      <button
        disabled={pending}
        className="rounded-lg bg-red-700 px-4 py-3 text-base font-medium text-white active:bg-red-800 disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar perfil"}
      </button>
    </form>
  );
}
