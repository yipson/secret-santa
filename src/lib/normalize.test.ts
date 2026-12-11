import { describe, expect, it } from "vitest";
import { nameMatches, normalizeName } from "./normalize";

describe("normalizeName", () => {
  it("ignora mayúsculas y tildes", () => {
    expect(normalizeName("María José")).toBe("maria jose");
    expect(normalizeName("ÁNGEL")).toBe("angel");
  });

  it("colapsa espacios", () => {
    expect(normalizeName("  Ana   Lucía ")).toBe("ana lucia");
  });

  it("conserva la ñ como letra distinta de n solo si se normaliza igual en ambos lados", () => {
    expect(normalizeName("Muñoz")).toBe(normalizeName("MUÑOZ"));
  });
});

describe("nameMatches", () => {
  it("encuentra coincidencias parciales sin tildes", () => {
    expect(nameMatches("Sofía Pérez", "sofia")).toBe(true);
    expect(nameMatches("Sofía Pérez", "perez")).toBe(true);
    expect(nameMatches("Sofía Pérez", "luis")).toBe(false);
  });
});
