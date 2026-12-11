import type { Game } from "@/generated/prisma/client";

/** Muestra solo los datos del juego que tienen valor (§14). */
export function GameInfo({ game }: { game: Game }) {
  const rows: [string, string][] = [];
  if (game.discoveryDate) {
    rows.push([
      "Descubrimiento",
      game.discoveryDate.toLocaleDateString("es", { dateStyle: "long", timeZone: "UTC" }),
    ]);
  }
  if (game.location) rows.push(["Lugar", game.location]);
  if (game.giftBudget) rows.push(["Presupuesto del regalo", game.giftBudget]);
  if (game.sweetsBudget) rows.push(["Presupuesto de endulzadas", game.sweetsBudget]);
  if (game.sweetsFrequency) rows.push(["Frecuencia de endulzadas", game.sweetsFrequency]);
  if (rows.length === 0 && !game.rules) return null;

  return (
    <section className="flex flex-col gap-2 rounded-xl bg-zinc-100 p-4 text-sm dark:bg-zinc-900">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4">
          <span className="text-zinc-500">{k}</span>
          <span className="text-right font-medium">{v}</span>
        </div>
      ))}
      {game.rules && <p className="whitespace-pre-line pt-1">{game.rules}</p>}
    </section>
  );
}
