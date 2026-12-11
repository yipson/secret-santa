import { z } from "zod";

export const MAX_LINKS = 10;
const MAX_TEXT = 1000;

/**
 * Convierte el textarea (una URL por línea) en una lista de URLs http(s).
 * Las líneas no válidas (y las que excedan MAX_LINKS) se descartan y se
 * devuelven en `rejected`, para guardar el resto del perfil igualmente.
 */
export function parseWishLinks(raw: string): { links: string[]; rejected: string[] } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const links: string[] = [];
  const rejected: string[] = [];
  for (const line of lines) {
    const url = toHttpUrl(line);
    if (url && links.length < MAX_LINKS) links.push(url);
    else rejected.push(line);
  }
  return { links, rejected };
}

function toHttpUrl(line: string): string | null {
  // Permite pegar "www.tienda.com/x" sin esquema.
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(line) ? line : `https://${line}`;
  try {
    const url = new URL(candidate);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const optionalText = z
  .string()
  .max(MAX_TEXT, `Máximo ${MAX_TEXT} caracteres`)
  .transform((s) => s.trim() || null);

export const profileTextSchema = z.object({
  sweetsPreferred: optionalText,
  giftInfo: optionalText,
  allergies: optionalText,
  sizes: optionalText,
  dislikes: optionalText,
});

export const PROFILE_FIELDS = [
  { key: "sweetsPreferred", label: "Endulzadas preferidas" },
  { key: "giftInfo", label: "Información para regalos" },
  { key: "allergies", label: "Alergias" },
  { key: "sizes", label: "Tallas" },
  { key: "dislikes", label: "Cosas que no me gustan" },
] as const;

export type ProfileData = {
  sweetsPreferred: string | null;
  giftInfo: string | null;
  allergies: string | null;
  sizes: string | null;
  dislikes: string | null;
  wishLinks: string[];
};
