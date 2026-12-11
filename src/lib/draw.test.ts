import { describe, expect, it } from "vitest";
import { computeDraw, isValidPairing, type Forbidden } from "./draw";

/** RNG determinista (mulberry32) para tests reproducibles. */
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("computeDraw", () => {
  it("genera sorteos válidos: biyectivo y sin autoasignación (100 semillas)", () => {
    for (let s = 0; s < 100; s++) {
      const people = ids(3 + (s % 8));
      const p = computeDraw(people, [], seeded(s));
      expect(p).not.toBeNull();
      expect(isValidPairing(people, [], p!)).toBe(true);
      for (const [g, r] of p!) expect(g).not.toBe(r);
    }
  });

  it("respeta las restricciones unidireccionales", () => {
    const people = ids(5);
    const restr: Forbidden[] = [
      { giverId: "p0", forbiddenReceiverId: "p1" },
      { giverId: "p1", forbiddenReceiverId: "p2" },
      { giverId: "p2", forbiddenReceiverId: "p3" },
    ];
    for (let s = 0; s < 100; s++) {
      const p = computeDraw(people, restr, seeded(s))!;
      expect(isValidPairing(people, restr, p)).toBe(true);
      expect(p.get("p0")).not.toBe("p1");
      expect(p.get("p1")).not.toBe("p2");
      expect(p.get("p2")).not.toBe("p3");
    }
  });

  it("permite parejas recíprocas (caso §16.3)", () => {
    // Con 2 personas la única solución es A→B y B→A.
    const p = computeDraw(["a", "b"], [], seeded(1))!;
    expect(p.get("a")).toBe("b");
    expect(p.get("b")).toBe("a");
  });

  it("también produce recíprocos con más gente (no fuerza ciclo único)", () => {
    const people = ids(6);
    let sawReciprocal = false;
    for (let s = 0; s < 200 && !sawReciprocal; s++) {
      const p = computeDraw(people, [], seeded(s))!;
      for (const [g, r] of p) if (p.get(r) === g) sawReciprocal = true;
    }
    expect(sawReciprocal).toBe(true);
  });

  it("devuelve null cuando es imposible", () => {
    // a y b solo pueden darle a c → c no puede recibir de ambos.
    const restr: Forbidden[] = [
      { giverId: "a", forbiddenReceiverId: "b" },
      { giverId: "b", forbiddenReceiverId: "a" },
    ];
    expect(computeDraw(["a", "b", "c"], restr, seeded(1))).toBeNull();
  });

  it("devuelve null con menos de 2 participantes", () => {
    expect(computeDraw(["a"], [])).toBeNull();
    expect(computeDraw([], [])).toBeNull();
  });

  it("encuentra la única solución cuando hay muchas restricciones", () => {
    // Ciclo forzado a→b→c→a
    const people = ["a", "b", "c"];
    const restr: Forbidden[] = [
      { giverId: "a", forbiddenReceiverId: "c" },
      { giverId: "b", forbiddenReceiverId: "a" },
      { giverId: "c", forbiddenReceiverId: "b" },
    ];
    for (let s = 0; s < 20; s++) {
      const p = computeDraw(people, restr, seeded(s))!;
      expect([...p.entries()].sort()).toEqual([["a", "b"], ["b", "c"], ["c", "a"]]);
    }
  });

  it("restricción automática de tutoría (tutelado ↛ tutor)", () => {
    const people = ["papa", "mama", "nino", "tio"];
    const restr: Forbidden[] = [
      { giverId: "nino", forbiddenReceiverId: "papa" },
      { giverId: "nino", forbiddenReceiverId: "mama" },
    ];
    for (let s = 0; s < 100; s++) {
      const p = computeDraw(people, restr, seeded(s))!;
      // El niño no puede darle a sus tutores: solo queda el tío.
      expect(p.get("nino")).toBe("tio");
      expect(isValidPairing(people, restr, p)).toBe(true);
    }
  });

  it("es aleatorio: distintas semillas dan distintos resultados", () => {
    const people = ids(6);
    const results = new Set<string>();
    for (let s = 0; s < 30; s++) {
      results.add(JSON.stringify([...computeDraw(people, [], seeded(s))!.entries()].sort()));
    }
    expect(results.size).toBeGreaterThan(5);
  });

  it("escala a un grupo grande sin colgarse", () => {
    const people = ids(60);
    const restr: Forbidden[] = people.slice(0, 20).map((g, i) => ({
      giverId: g,
      forbiddenReceiverId: people[(i + 1) % 60],
    }));
    const p = computeDraw(people, restr, seeded(7));
    expect(p).not.toBeNull();
    expect(isValidPairing(people, restr, p!)).toBe(true);
  });
});

describe("isValidPairing", () => {
  it("detecta receptores repetidos, autoasignación y restricciones violadas", () => {
    const people = ["a", "b", "c"];
    expect(isValidPairing(people, [], new Map([["a", "b"], ["b", "c"], ["c", "a"]]))).toBe(true);
    expect(isValidPairing(people, [], new Map([["a", "b"], ["b", "b"], ["c", "a"]]))).toBe(false);
    expect(isValidPairing(people, [], new Map([["a", "a"], ["b", "c"], ["c", "b"]]))).toBe(false);
    expect(
      isValidPairing(people, [{ giverId: "a", forbiddenReceiverId: "b" }], new Map([["a", "b"], ["b", "c"], ["c", "a"]])),
    ).toBe(false);
  });
});
