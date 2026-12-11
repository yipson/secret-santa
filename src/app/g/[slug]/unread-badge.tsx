"use client";

import { useEffect, useState } from "react";
import { fetchUnreadTotal } from "./chat/actions";

/** Contador de avisos sin leer; se refresca solo mientras la pestaña esté visible. */
export function UnreadBadge({ slug, initial }: { slug: string; initial: number }) {
  const [count, setCount] = useState(initial);

  useEffect(() => {
    const tick = async () => {
      if (document.visibilityState === "visible") setCount(await fetchUnreadTotal(slug));
    };
    const t = setInterval(tick, 10000);
    return () => clearInterval(t);
  }, [slug]);

  if (count <= 0) return null;
  return (
    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-red-700 px-1.5 text-xs font-semibold text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}
