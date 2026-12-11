import { describe, expect, it } from "vitest";
import { computeDraw, isValidPairing, type Forbidden, type Pairing } from "./draw";
import { reassignOnEntry, reassignOnExit } from "./reassign";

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
const diff = (a: Pairing, b: Pairing) => [...a.keys()].filter((k) => b.has(k) && b.get(k) !== a.get(k));

describe("reassignOnEntry", () => {
  it("cambia solo un dador y deja la asignación válida (100 semillas)", () => {
    for (let s = 0; s < 100; s++) {
      const people = ids(3 + (s % 6));
      const base = computeDraw(people, [], seeded(s))!;
      const r = reassignOnEntry(base, "nuevo", [], seeded(s + 1000))!;
      expect(isValidPairing([...people, "nuevo"], [], r.pairing)).toBe(true);
      expect(r.changedGivers).toHaveLength(1);
      expect(diff(base, r.pairing)).toEqual(r.changedGivers);
    }
  });

  it("respeta restricciones: elige una inserción donde ambas sean válidas", () => {
    const base: Pairing = new Map([["a", "b"], ["b", "c"], ["c", "a"]]);
    // a y b no pueden darle al nuevo; solo c → a puede reemplazarse por c → N, N → a.
    const restr: Forbidden[] = [
      { giverId: "a", forbiddenReceiverId: "N" },
      { giverId: "b", forbiddenReceiverId: "N" },
    ];
    for (let s = 0; s < 20; s++) {
      const r = reassignOnEntry(base, "N", restr, seeded(s))!;
      expect(r.changedGivers).toEqual(["c"]);
      expect(r.pairing.get("c")).toBe("N");
      expect(r.pairing.get("N")).toBe("a");
    }
  });

  it("devuelve null si ninguna inserción es posible (caso §16.5)", () => {
    const base: Pairing = new Map([["a", "b"], ["b", "a"]]);
    const restr: Forbidden[] = [
      { giverId: "a", forbiddenReceiverId: "N" },
      { giverId: "b", forbiddenReceiverId: "N" },
    ];
    expect(reassignOnEntry(base, "N", restr)).toBeNull();
  });
});

describe("reassignOnExit", () => {
  it("rama 1: P → S directo, cambia solo a P", () => {
    const base: Pairing = new Map([["a", "b"], ["b", "c"], ["c", "a"]]);
    const r = reassignOnExit(base, "c", [])!; // b → c → a  ⇒ b → a
    expect(r.changedGivers).toEqual(["b"]);
    expect(r.pairing.get("b")).toBe("a");
    expect(isValidPairing(["a", "b"], [], r.pairing)).toBe(true);
  });

  it("rama 2, pareja recíproca (caso §16.4): A → P y P → B", () => {
    // p ↔ x   y   a ↔ b ; sale x.
    const base: Pairing = new Map([["p", "x"], ["x", "p"], ["a", "b"], ["b", "a"]]);
    for (let s = 0; s < 20; s++) {
      const r = reassignOnExit(base, "x", [], seeded(s))!;
      expect(isValidPairing(["p", "a", "b"], [], r.pairing)).toBe(true);
      expect(r.changedGivers).toHaveLength(2);
      expect(r.changedGivers).toContain("p");
    }
  });

  it("rama 2, P → S viola una restricción: reemplaza una asignación ajena", () => {
    // Ciclo p → x → s → q → r → p ; sale x ; restricción p ↛ s.
    // La única reasignación mínima es q → s y p → r.
    const base: Pairing = new Map([["p", "x"], ["x", "s"], ["s", "q"], ["q", "r"], ["r", "p"]]);
    const restr: Forbidden[] = [{ giverId: "p", forbiddenReceiverId: "s" }];
    for (let seed = 0; seed < 20; seed++) {
      const r = reassignOnExit(base, "x", restr, seeded(seed))!;
      expect(isValidPairing(["p", "s", "q", "r"], restr, r.pairing)).toBe(true);
      expect([...r.changedGivers].sort()).toEqual(["p", "q"]);
      expect(r.pairing.get("p")).toBe("r");
      expect(r.pairing.get("q")).toBe("s");
    }
  });

  it("devuelve null si la única solución exigiría cambiar 3 asignaciones", () => {
    // Ciclo p → x → s → q → p ; sale x ; p ↛ s. Solo sirve p→q, q→s, s→p (cambia 3).
    const base: Pairing = new Map([["p", "x"], ["x", "s"], ["s", "q"], ["q", "p"]]);
    const restr: Forbidden[] = [{ giverId: "p", forbiddenReceiverId: "s" }];
    expect(reassignOnExit(base, "x", restr)).toBeNull();
  });

  it("devuelve null si no hay reasignación mínima", () => {
    // Quedan a y b; b ↛ a hace imposible cerrar el ciclo.
    const base: Pairing = new Map([["a", "b"], ["b", "c"], ["c", "a"]]);
    const restr: Forbidden[] = [{ giverId: "b", forbiddenReceiverId: "a" }];
    expect(reassignOnExit(base, "c", restr)).toBeNull();
  });

  it("sin restricciones siempre hay solución con 4+ participantes (100 semillas)", () => {
    for (let s = 0; s < 100; s++) {
      const people = ids(4 + (s % 6));
      const base = computeDraw(people, [], seeded(s))!;
      const exit = people[s % people.length];
      const r = reassignOnExit(base, exit, [], seeded(s + 500))!;
      expect(r).not.toBeNull();
      const rest = people.filter((p) => p !== exit);
      expect(isValidPairing(rest, [], r.pairing)).toBe(true);
      expect(r.changedGivers.length).toBeLessThanOrEqual(2);
    }
  });
});
