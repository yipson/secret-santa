/** Bloque gris que "respira" mientras llega el contenido. Quieto con "reducir movimiento". */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`rounded-md bg-zinc-200 motion-safe:animate-pulse dark:bg-zinc-800 ${className}`}
    />
  );
}
