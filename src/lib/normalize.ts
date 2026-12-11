/**
 * Normaliza un nombre para compararlo sin distinguir mayúsculas, tildes ni
 * espacios repetidos. Se usa para `Participant.nameKey` y para la búsqueda.
 */
export function normalizeName(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** true si `query` aparece dentro de `name` (ambos normalizados). */
export function nameMatches(name: string, query: string): boolean {
  return normalizeName(name).includes(normalizeName(query));
}
