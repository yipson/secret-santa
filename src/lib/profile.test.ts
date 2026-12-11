import { describe, expect, it } from "vitest";
import { parseWishLinks, profileTextSchema } from "./profile";

describe("parseWishLinks", () => {
  it("acepta URLs http(s) y agrega https si falta el esquema", () => {
    const r = parseWishLinks("https://a.com/x\nwww.tienda.co/zapatos\n\n");
    expect(r).toEqual({ links: ["https://a.com/x", "https://www.tienda.co/zapatos"], rejected: [] });
  });

  it("descarta solo las líneas inválidas y conserva las válidas", () => {
    const r = parseWishLinks("hola\nhttps://a.com/x\nlocalhost\nwww.b.com");
    expect(r.links).toEqual(["https://a.com/x", "https://www.b.com/"]);
    expect(r.rejected).toEqual(["hola", "localhost"]);
  });

  it("descarta esquemas peligrosos", () => {
    const r = parseWishLinks("javascript:alert(1)\nftp://x.com/a");
    expect(r.links).toEqual([]);
    expect(r.rejected).toHaveLength(2);
  });

  it("conserva los primeros 10 y descarta el excedente", () => {
    const many = Array.from({ length: 12 }, (_, i) => `https://a.com/${i}`).join("\n");
    const r = parseWishLinks(many);
    expect(r.links).toHaveLength(10);
    expect(r.rejected).toEqual(["https://a.com/10", "https://a.com/11"]);
  });

  it("vacío es válido", () => {
    expect(parseWishLinks("")).toEqual({ links: [], rejected: [] });
  });
});

describe("profileTextSchema", () => {
  it("convierte vacío en null y recorta espacios", () => {
    const r = profileTextSchema.parse({
      sweetsPreferred: "  chocolate ", giftInfo: "", allergies: "   ", sizes: "M", dislikes: "",
    });
    expect(r).toEqual({ sweetsPreferred: "chocolate", giftInfo: null, allergies: null, sizes: "M", dislikes: null });
  });
});
