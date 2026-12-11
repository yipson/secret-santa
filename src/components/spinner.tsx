/** Indicador de carga accesible. Con "reducir movimiento" queda estático (sin girar). */
export function Spinner({ label = "Cargando…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-3 text-zinc-500">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
        className="size-9 text-red-700 motion-safe:animate-spin"
      >
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-20" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="text-sm">{label}</span>
    </div>
  );
}
