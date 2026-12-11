"use client";

import { useLinkStatus } from "next/link";

/**
 * Pequeño indicador para poner DENTRO de un <Link>: gira mientras la navegación
 * está pendiente. Ocupa siempre el mismo espacio para no mover el diseño.
 */
export function LinkPending({ className = "ml-2" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={`${className} inline-block size-3.5 shrink-0 rounded-full border-2 border-current border-t-transparent transition-opacity motion-safe:animate-spin ${
        pending ? "opacity-100 delay-150" : "opacity-0"
      }`}
    />
  );
}
